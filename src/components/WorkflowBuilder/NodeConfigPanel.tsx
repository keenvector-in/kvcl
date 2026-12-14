import { useId } from 'react';
import { Trash2 } from 'lucide-react';
import { isTemplatedField, templateStepTypes, workflowNodeCatalog, type WorkflowField, type WorkflowFieldOption } from './catalog';
import type { WorkflowNode } from './types';

export interface NodeConfigPanelProps {
  node: WorkflowNode;
  onChange: (patch: Partial<Pick<WorkflowNode, 'label' | 'config'>>) => void;
  onDelete: () => void;
  readOnly?: boolean;
  /** Message templates a send step can use (value = template id). Omit to hide the picker. */
  templates?: WorkflowFieldOption[];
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

/** Settings for the selected node, driven entirely by its catalog spec. */
export function NodeConfigPanel({ node, onChange, onDelete, readOnly = false, templates }: NodeConfigPanelProps) {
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
        {fields.filter((f) => !f.showWhen || (config[f.showWhen.key] ?? '') === f.showWhen.equals).map((field, i) => (
          <ConfigControl
            key={`${node.id}-${field.key}`}
            autoFocus={i === 0 && !readOnly}
            field={field}
            value={config[field.key] ?? ''}
            onChange={(v) => onChange({ config: { ...config, [field.key]: v } })}
          />
        ))}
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
