import { useId } from 'react';
import { Trash2 } from 'lucide-react';
import { isTemplatedField, templateStepTypes, workflowNodeCatalog, type WorkflowField, type WorkflowFieldOption } from './catalog';
import type { WorkflowNode, WorkflowPost } from './types';

export interface NodeConfigPanelProps {
  node: WorkflowNode;
  onChange: (patch: Partial<Pick<WorkflowNode, 'label' | 'config'>>) => void;
  onDelete: () => void;
  readOnly?: boolean;
  /** Message templates a send step can use (value = template id). Omit to hide the picker. */
  templates?: WorkflowFieldOption[];
  /** The connected Instagram account's posts, for Comment Received. Omit to type an ID instead. */
  posts?: WorkflowPost[];
}

// No height here: a textarea sets its own. `h-9 h-auto` together let h-9 win and squashed it to one line.
const baseControl =
  'w-full rounded-md border border-line bg-surface px-3 text-sm text-fg shadow-sm placeholder:text-fg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:bg-sunken disabled:text-fg-muted';
const controlClass = `h-9 ${baseControl}`;

function Field({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-fg">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

function ConfigControl({ field, value, onChange, autoFocus }: { field: WorkflowField; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <Field label={field.label}>
      {(id) =>
        field.options ? (
          <select id={id} className={controlClass} value={value} onChange={(e) => onChange(e.target.value)}>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ) : field.multiline ? (
          <textarea
            id={id}
            rows={4}
            autoFocus={autoFocus}
            className={`${baseControl} min-h-28 resize-y py-2 leading-relaxed`}
            value={value}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
          />
        ) : (
          <input id={id} autoFocus={autoFocus} className={controlClass} value={value} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />
        )
      }
    </Field>
  );
}

/** Picks the one post a Comment Received trigger is set to; '' is every post. */
function PostPicker({ label, posts, value, onChange }: { label: string; posts: WorkflowPost[]; value: string; onChange: (v: string) => void }) {
  const name = useId();
  const options: WorkflowPost[] = [
    { id: '', label: 'Every post and reel', detail: 'Except posts that have their own workflow' },
    // A post missing from the list (older, or deleted) stays selected so the trigger doesn't silently change.
    ...(value && !posts.some((p) => p.id === value) ? [{ id: value, label: 'Post not in the recent list', detail: `ID ${value}` }] : []),
    ...posts,
  ];
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 p-0 text-xs font-medium text-fg">{label}</legend>
      <div className="flex max-h-80 flex-col gap-1 overflow-y-auto rounded-md border border-line p-1">
        {options.map((p) => (
          <label
            key={p.id}
            className="flex cursor-pointer items-center gap-2 rounded-md border border-transparent p-1.5 hover:bg-fg/5 has-checked:border-brand-500 has-checked:bg-brand-500/10 has-focus-visible:ring-2 has-focus-visible:ring-brand-500"
          >
            <input type="radio" name={name} className="sr-only" checked={p.id === value} onChange={() => onChange(p.id)} />
            {p.image ? (
              <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded object-cover" />
            ) : (
              <span aria-hidden className="h-12 w-12 shrink-0 rounded bg-sunken" />
            )}
            <span className="min-w-0">
              <span className="line-clamp-2 text-xs font-medium text-fg">{p.label}</span>
              {p.detail && <span className="block text-[11px] text-fg-muted">{p.detail}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Settings for the selected node, driven entirely by its catalog spec. */
export function NodeConfigPanel({ node, onChange, onDelete, readOnly = false, templates, posts }: NodeConfigPanelProps) {
  const spec = workflowNodeCatalog[node.type];
  const config = node.config ?? {};
  const canTemplate = !!templates && templateStepTypes.has(node.type);
  const templated = canTemplate && !!config.template_id;
  const templateField: WorkflowField = {
    key: 'template_id',
    label: 'Message',
    options: [
      { value: '', label: 'Write it here' },
      ...(templates ?? []),
      // A deleted template stays selectable so the step doesn't silently change.
      ...(config.template_id && !templates?.some((t) => t.value === config.template_id) ? [{ value: config.template_id, label: 'Deleted template' }] : []),
    ],
  };
  // Free text on WhatsApp reaches a customer only within 24 hours of their
  // last message; later updates (orders, account) need an approved template.
  const freeTextWhatsApp = !config.template_id && (node.type === 'send_whatsapp' || node.type === 'reply');
  const fields = [
    ...(canTemplate ? [templateField] : []),
    ...(spec?.fields ?? []).filter((f) => !(templated && isTemplatedField(f.key))),
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-subtle">{readOnly ? 'Step' : 'Edit step'}</p>
        <p className="text-sm font-semibold text-fg">{spec?.label ?? node.type}</p>
        {!readOnly && <p className="mt-1 text-xs text-fg-muted">Changes apply to the draft as you type. Save draft, then Publish.</p>}
        {spec?.preview && (
          <p className="mt-2 rounded-md bg-warning-soft px-2 py-1.5 text-xs text-warning-fg">
            Preview — you can design and test with this step, but it can't be published yet.
          </p>
        )}
      </div>

      <fieldset disabled={readOnly} className="m-0 flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto border-0 p-4">
        <Field label="Label">
          {(id) => <input id={id} className={controlClass} value={node.label} onChange={(e) => onChange({ label: e.target.value })} />}
        </Field>
        {fields.filter((f) => !f.showWhen || (config[f.showWhen.key] ?? '') === f.showWhen.equals).map((field, i) => {
          const control = {
            value: config[field.key] ?? '',
            onChange: (v: string) => onChange({ config: { ...config, [field.key]: v } }),
          };
          return posts && node.type === 'comment_received' && field.key === 'media_id' ? (
            <PostPicker key={`${node.id}-${field.key}`} label="Which post or reel" posts={posts} {...control} />
          ) : (
            <ConfigControl key={`${node.id}-${field.key}`} autoFocus={i === 0 && !readOnly} field={field} {...control} />
          );
        })}
        {templated && <p className="text-xs text-fg-muted">Sends the template's text for this step's channel. Edit it under Templates.</p>}
        {freeTextWhatsApp && (
          <p role="note" className="rounded-md bg-warning-soft px-2 py-1.5 text-xs text-warning-fg">
            {node.type === 'reply' ? 'On WhatsApp, your own text' : 'Your own text'} reaches the customer only within 24 hours of their last message — fine while
            they are talking to this workflow. For updates sent later, such as order or account updates, pick a template Meta approved.
          </p>
        )}
        {spec?.variables && !readOnly && !templated && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-fg">Insert a variable</span>
            <div className="flex flex-wrap gap-1">
              {spec.variables.names.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => onChange({ config: { ...config, [spec.variables!.field]: `${config[spec.variables!.field] ?? ''}{{${name}}}` } })}
                  className="rounded-full border border-line bg-sunken px-2 py-0.5 font-mono text-[11px] text-fg hover:border-brand-400 hover:text-brand-500"
                >
                  {`{{${name}}}`}
                </button>
              ))}
            </div>
          </div>
        )}
        {spec?.help && <p className="text-xs text-fg-muted">{spec.help}</p>}
      </fieldset>

      {!readOnly && (
        <div className="border-t border-line p-4">
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-line text-xs font-medium text-danger hover:bg-danger-soft"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete step
          </button>
        </div>
      )}
    </div>
  );
}
