# WorkflowBuilder changelog

## 1.19.1 — 2027-01-01

- Spacing and text sizes follow the shared grid (steps of 4 px, 8 px for layout).

## 1.19.0 — 2026-12-31

- New `posts` prop (`{ id, label, detail?, image? }[]`). **Comment Received** then shows the account's recent posts and reels with their pictures instead of asking for a post ID. A chosen post missing from the list stays selected. `WorkflowPost` is exported.

## 1.18.0 — 2026-12-14

- **Send WhatsApp** may use its own text again: the picker is **Message** with *Write it here*, like other send steps. Send WhatsApp, and Reply, without a template show a warning: own text reaches the customer only within 24 hours of their last message (fine while they talk to the workflow); later updates need a Meta-approved template. workflow-engine publishes either. `templateOnlyStepTypes` is removed.

## 1.17.0 — 2026-12-13

- **Send WhatsApp** sends a template only. With `templates` passed, its picker is labelled **Template** and has no *Write it here*; the step's own message is hidden. workflow-engine refuses to publish the step without a template, so a Meta-approved template reaches the contact after the 24-hour window. `templateOnlyStepTypes` is exported.

## 1.16.0 — 2026-12-06

- **Webhook** is now **Send webhook** and can be published. It takes one field, **Event name**, and posts a signed `workflow.webhook` event to the endpoint on Developer → Webhooks, carrying the run's order, products and contact. The URL and method fields are gone: the endpoint is set once per workspace.

## 1.15.0 — 2026-12-06

- New **Look up KeenPlaza order** step (Integrations, YES/NO). On a WhatsApp message it asks the linked KeenPlaza store for the sender's order — the one numbered in the message, else the newest open one — and gives later steps `{{order.*}}`, now including `{{order.last_scan}}` and `{{order.last_scan_at}}`. NO when the sender has no such order.

## 1.14.0 — 2026-12-06

- The **Webhook** trigger from a KeenPlaza store has a **Runs for** field: *Every order* (the order journey, as before) or *Products that choose this journey* (scope `product`): starts once when the order is delivered, for the products whose page picked the workflow. Messages offer `{{products}}`, `{{product.title}}`, `{{product.return_policy}}`, `{{product.return_days}}`, `{{product.warranty_months}}` and `{{order.store_url}}`.

## 1.13.0 — 2026-12-06

- New `templates` prop (`{ value: id, label: name }[]`). Send SMS, Send WhatsApp, Send Email, Send Slack and Reply then show a **Message** picker: *Write it here* or a template. A picked template hides the step's own subject and message; workflow-engine sends the template's text for the step's channel. A template no longer in the list shows as *Deleted template*. `templateStepTypes` is exported.

## 1.12.0 — 2026-12-06

- **Send Email** is no longer a "Soon" preview step. It sends a new email (To, Subject, message) from the tenant's verified sending domain; To defaults to `{{contact.email}}`, and the message offers the same insert chips as other messages. The old *Template* field is now the message.
- The **Webhook** trigger has a second source, *KeenVector signups (platform only)*, with the event *New workspace signed up*. Only KeenVector's own tenant receives it; it drives the welcome email. *Event* now shows the options of the chosen source.

## 1.11.0 — 2026-11-09

- New **Comment Received** trigger: starts on a comment on your Instagram posts, optionally only on one post or for comments containing a keyword.
- New **Reply to Comment** (public) and **Private Reply** (one DM per comment) steps.

## 1.10.0 — 2026-10-27

- Messages offer `{{contact.instagram}}` (the id a DM goes to, once the person has messaged your Instagram) and `{{contact.instagram_handle}}` (their @username). A workflow started on WhatsApp can reach the same person with Send Instagram, `To: {{contact.instagram}}`.
- **Send Instagram** is no longer a "Soon" preview step. Left empty, *Send to* is the sender of an Instagram DM, or the contact's linked Instagram account when the workflow started on another channel.
- Conditions can check the contact's Instagram @username.

## 1.9.0 — 2026-10-10

- **Webhook** trigger is runnable: it starts on a linked KeenPlaza store's order events, with settings *From* (KeenPlaza store) and *Event* (any, order confirmed, order status changed).
- Conditions can check `order.status`, `order.previous_status`, `order.event`, `order.courier` and `order.payment_method`; message fields offer `{{order.*}}` insert chips.

## 1.8.0 — 2026-10-04

- New action **Campaign details**: finds the campaign named in the message (or in "Campaign to look up") and gives later steps `{{campaign.summary}}`, `{{campaign.name}}`, `{{campaign.status}}`, `{{campaign.total}}`, `{{campaign.sent}}`, `{{campaign.failed}}`, `{{campaign.waiting}}` and `{{campaign.started}}`.
- Reply, Send WhatsApp and Send Slack offer the `{{campaign.*}}` variables as insert chips; Reply now offers the message/contact variables too.

## 1.7.1 — 2026-10-04

- Send Slack is no longer a "Soon" preview step — core-engine runs it — and its message offers the same {{variables}} as Send WhatsApp.
- Incoming Message help says who it starts on: "a customer on WhatsApp, Instagram or chat, or a teammate on Slack."

## 1.7.0 — 2026-10-04

- Incoming Message shows Slack settings when the channel is Slack: "Listen to" (@mentions and DMs, every message, both) and "Slack channel". Fields can now declare `showWhen` to appear only for a given value of another field.

## 1.6.0 — 2026-09-30

- Each step on the canvas shows a summary of its settings ("Message text · Contains · plaza", "917574031586 · New message…"), so a workflow reads without opening every step.
- Preview ("Soon") steps are folded under a "+ N coming soon" toggle in each palette group; ready steps come first.
- An empty canvas shows where to start. The minimap appears only past 8 steps and is smaller, so it no longer covers steps on small workflows.
- Multiline fields (Reply, Send WhatsApp message) open at a readable height instead of one squashed line.
- Colours come from the theme tokens (`bg-surface`, `text-fg`, `border-line`, …), so the builder follows dark mode.
- Contact Created, Form Submitted and Chatbot Message triggers are runnable (core-engine now starts them) and each explains what it provides.
- Every step type has its own icon (chat bubble, branch, hourglass, sparkles…) in the palette and on the canvas, from one shared map. Palette items, canvas steps and the settings panel are larger.

## 1.5.0 — 2026-09-28

- Undo now covers edge deletions and node moves (a checkpoint is taken on edge removal and at drag start).
- Deleting a step from its toolbar after other edits no longer undoes back to a stale graph.
- Clicking "+" in the step list with a step selected places the new step below it and connects the two; with nothing selected it no longer lands on top of an existing step.

## 1.4.0 — 2026-09-18

- Step editor offers click-to-insert variable chips (`{{contact.name}}`, `{{contact.verify_code}}`, …) on Reply, Send WhatsApp and Update Contact.
- New "Capture Contact" logic node (finds an email, phone or Instagram @handle in the message, YES/NO). "Update Contact" is executable. Conditions and message templates can use `contact.name`, `contact.email`, `contact.phone`, and `contact.verify_code` / `contact.claim_address` when a captured number needs proof.

## 1.3.0 — 2026-09-17

- "Ask AI" and "AI Intent" are executable (backed by ai-agent); their settings are one optional instruction / one yes-no question.

## 1.2.0 — 2026-09-17

- New "Reply" action: answers on the channel the message came from. Exports `workflowChannels` for the channel picker.

## 1.1.0 — 2026-09-17

- Selected node shows an edit (pencil) / delete (trash) toolbar; palette items show a + icon.
- Fix: step settings sidebar was hidden in consuming portals (their own `.hidden` utility overrode `md:block`); now uses `max-md:hidden`.

## 1.0.0 — 2026-09-15

- Initial release.
