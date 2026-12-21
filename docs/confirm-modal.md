# Custom confirmation modal

A reusable confirmation dialog is mounted globally in
`frontend/src/layouts/Layout.astro` via
`frontend/src/components/ConfirmModal.astro`. Every page that uses `Layout`
gets it automatically, so do **not** import the component in individual
pages and do **not** use native `window.confirm()` / `onsubmit="return confirm(...)"`
for new confirmations.

## Usage

Add `data-confirm` to the `<form>` that should wait for confirmation. The
form submits only after the user presses the confirm button.

```astro
<form
  method="post"
  action="/api/example/action"
  data-confirm-title="Delete item"
  data-confirm={`Delete ${item.name}? This action cannot be undone.`}
  data-confirm-label="Delete"
  data-confirm-tone="danger"
>
  <input type="hidden" name="id" value={item.id} />
  <button type="submit">Delete</button>
</form>
```

For a non-destructive confirmation, omit `data-confirm-tone` or set it to
`"default"`:

```astro
<form
  method="post"
  action="/api/example/publish"
  data-confirm-title="Publish menu?"
  data-confirm="Customers will be able to see this menu immediately."
  data-confirm-label="Publish"
>
  <button type="submit">Publish</button>
</form>
```

## Supported attributes

Add these to the `<form>` element:

| Attribute | Required | Description |
| --- | --- | --- |
| `data-confirm` | Yes | Message displayed in the dialog. The modal only intercepts forms that have this attribute. |
| `data-confirm-title` | No | Dialog heading. Defaults to `Are you sure?`. |
| `data-confirm-label` | No | Confirm button label. Defaults to `Confirm`. |
| `data-confirm-tone` | No | `danger` (default) renders a red destructive button; `default` renders the primary dark button. |

## Behavior and accessibility

- Escape or clicking the backdrop closes the dialog without submitting.
- Focus moves to the Cancel button when the dialog opens and returns to the
  trigger when it closes.
- Tab focus is trapped inside the dialog while it is open.
- The original submitter button is preserved when the confirmed form is
  submitted.
- `data-confirm` can be a dynamic Astro expression, e.g.
  ``data-confirm={`Suspend ${restaurant.name}?`}``.

## Important

- This modal is client-side UX only. Server-side authorization, validation,
  and status-transition checks must still be enforced by the API/BFF action.
- Existing platform admin examples live in
  `frontend/src/pages/platform-admin/restaurants.astro` (Reject and Suspend).
- If a page does not use `Layout.astro`, render `<ConfirmModal />` once on
  that page so the listener and dialog are present.
