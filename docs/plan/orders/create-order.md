# Create Order (admin)

| | |
|---|---|
| Menu path | `/orders/create-order` (sidebar group: Orders) |
| Visible to | INTERNAL |
| Permission | `order.order.create_any` (route guard) |
| Work package | WP-3 |
| Depends on | **WP-4 order wizard** (`docs/plan/projects/create-order.md`: the 4-step form from `_dashboard.projects.create-order/*`). WP-0 `steps.js`, `modal.js`, `lib/format.js`. `api.orders` (this group, `order-list-and-tracking.md`). `api.customers.dropdown` (master-data customer-management). `api.projects.dropdown` + `api.projects.get` (master-data project-management). `api.trucks` (master-data truck, used inside the wizard) |
| Size | 399 own LOC (route 158 + customer-project-section 241) on top of about 3,500 LOC of reused wizard. Own part Low, wizard High (owned by WP-4) |
| Status | Implemented with the shared WP-4 wizard; API/logic checks PASS; browser NOT RUN |

Implementation evidence (2026-11-30): customer/project search, ACTIVE/IN_PROGRESS dropdowns, project-error Retry, shipping defaults, project-change reset, permission route and shared wizard submit are implemented. `node scripts/orders-check.mjs` covers SPLIT create semantics and initial order status; browser acceptance below remains NOT RUN because the environment blocks Chrome launching. The customer/project picker is a separate form validated by the Information NEXT action.

Parity follow-up: Customer and Project now use single Basecoat popover combobox triggers with internal debounced search, selected option retention, clear/disabled/loading/error/retry states and cascading project reset. `scripts/orders-combobox-check.mjs` exercises the actual shared orders controller events, async response races and listener cleanup through an EventTarget adapter; browser layout/visual verification remains NOT RUN.

The admin page is a thin wrapper. It adds a **Customer / Project picker card** in front of the wizard's Information step, feeds the selected project into the wizard, and submits with an explicit `ProjectId`. Everything else (steps, products, accessories, review, truck tolerance, self collection) is the customer wizard, unchanged.

## Routes

| Hash path | Page file to create (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/orders/create-order` | `orders/create-order.js` (+ `orders/customer-project-section.js`) | `_dashboard.orders.create-order/{route,customer-project-section}.tsx` | `order.order.create_any` |

## What is reused from `_dashboard.projects.create-order` (WP-4 builds it, this page only mounts it)

| Source file | Role | Reused how |
|---|---|---|
| `order-form.tsx` (`OrderForm`, `SelfCollectionMode`, `SubmittedFormData`) | wizard shell: step state, self-collection switch card, 50-row limit, reset | mounted with the options below |
| `1-information-step.tsx` | Information step. It renders `beforeFields` (our customer card) above its own fields and merges `informationContext` (`CustomerId`, `ProjectId`) into its values (`:335-386, 487`) | via the `informationBefore` + `informationContext` options |
| `2-product-step.tsx`, `3-accessories-step.tsx` | product/accessory pickers with `api.orders.availableProducts({ projectId })` (`2-product-step.tsx:131-140`) | via `availableProductsProjectId` |
| `4-review-step.tsx` (`ShippingAddressFields`), `popup-underload-confirmation.tsx`, `create-order-steps.tsx` | review + shipping address + underload popup + stepper | unchanged |
| `app/lib/order-create-payload.ts` `buildCreateOrderPayload(values, projectId)` | payload builder. Passing `projectId` adds `ProjectId` (`:17`) | from `orders/order-logic.js` |
| `app/lib/order-create-error.ts` `getCreateOrderErrorMessage(err)` | joins `errors[].message`, else `message`, else "Failed to create order" | from `orders/order-logic.js` |

The wizard options this page needs. Their names follow the React props in `order-form.tsx:247-285`. Ask WP-4 to expose them on the wizard mount function (for example `mountOrderForm(el, opts)` → `{ setSubmitting(bool), update(opts), reset() }`):

| Option | Value from this page | Effect in wizard |
|---|---|---|
| `onSubmit(values)` | see Submit below | called from the Review step |
| `isSubmitting` | true while `api.orders.create` is pending | Review submit button loading |
| `availableProductsProjectId` | `selection.projectId` | product/accessory lists load for this project (and stay empty until one is picked) |
| `informationBefore` | the Customer card element (below) | rendered above the self-collection card in step 1 (`order-form.tsx:617-622`) |
| `informationContext` | `{ CustomerId, ProjectId }` | written into the Information values |
| `informationNextDisabled` | `projectDetailError` | blocks NEXT in step 1 |
| `informationNextLoading` | project detail loading (selected and not loaded yet) | NEXT button loading |
| `shippingDefaults` | from project detail (below), or `undefined` | prefills the Review shipping address (`order-form.tsx:540-545`) |
| `selfCollectionMode` | `project.selfCollectionMode ?? "NONE"` | `NONE \| ACCESSORY_ONLY \| PANEL_ONLY \| BOTH`, sets which steps and the switch show |
| `resetKey` | counter, incremented when customer or project changes | wizard returns to step 1 and clears all steps (`order-form.tsx:525-538`) |
| `useProfileShippingDefaults` | `false` | do **not** prefill from the logged-in user's profile/active project (the customer behaviour) |

## Screens

### `/orders/create-order`

- `document.title = "Create Order | JOE Green"`. `pageTitle({ title: "Create Order", description: "Follow the steps below to create your order. You can navigate between completed steps at any time." })` (`route.tsx:86-93`). No back link and no header action.
- Body: the wizard, with this card at the top of step 1.

**Customer card** (`customer-project-section.tsx:143-237`). `.card` with header "Customer" and a people icon, separator, grid 1 col, `md:` 2 cols.

| Field label | name | Input | Required | Validation message | Options / source |
|---|---|---|---|---|---|
| Customer | `CustomerId` | searchable select (Basecoat `.select` combobox), large, clearable | yes | **"Please select customer"** | `api.customers.dropdown({ search })`, search debounced 500 ms, server-side filter. Label `formatCodeName({ code: registrationNumber, name: company ?? name })` = `"C-00001 - PT Bangun Hijau"` (code only or name only when the other is missing). Placeholder "Select Customer". Loading spinner while fetching, empty state when no match |
| Project | `ProjectId` | searchable select, large, clearable, **disabled until a customer is chosen** | yes, but only when a customer is set | **"Please select project"** | `api.projects.dropdown({ customerId, search, bsoStatus: "IN_PROGRESS" })`, search debounced 500 ms. Label `"PRJ-0001 - Green Residence Tower A"`. Placeholder "Select Project" (or "Select Customer First" while disabled) |

Behaviour:
- Changing the customer clears the project and the project search, and emits `{ customerId, customerLabel }`.
- Changing the project emits `{ customerId, customerLabel, projectId, projectLabel, projectCode }`.
- `ensureSelectedOption` (`:48-61`): when the current selection is not in the latest search results, prepend it so the select still shows its label.
- Any change of `customerId` or `projectId` increments `resetKey`, so the wizard resets (`route.tsx:70-82`).
- On a project change: `api.projects.get(projectId)`.
  - Loading → `informationNextLoading = true`.
  - Error → under the Project field, in destructive text, **"Failed to load project detail. Please retry or select another project."**, plus a link button **"Retry"** (with a loading state) that re-fetches. `informationNextDisabled = true` (`route.tsx:104-117`, section `:191-208`).
  - Success → `shippingDefaults = { shippingName: project.shipToContact ?? "", shippingCompany: project.Customer.company ?? "", shippingProjectName: project.name ?? "", shippingPhone: project.Customer.phone ?? "", shippingAddress: project.siteAddress ?? "", postalCode: project.postalCode ?? "", shippingOtherDetails: "" }` (`route.tsx:32-48`), and `selfCollectionMode = project.selfCollectionMode ?? "NONE"`.
- Validation of these two fields must run with the Information step's NEXT. Expose the card's `validate()` to the wizard, or put the two `<select>`s inside the step-1 `<form>` so `validate(form)` (lib/form.js) covers them.

**Submit** (`route.tsx:119-149`):
- No project selected: `toast("error", "Project Required", "Please select a customer and project to continue.")` and stop.
- Otherwise `api.orders.create(buildCreateOrderPayload(values, selection.projectId))`.
  - Success: `count = res.orders.length`. `toast("success", count === 1 ? "Order Created" : "Orders Created", count === 1 ? "Your order has been created successfully" : \`${count} orders have been created successfully\`)`, then `navigate("/orders/order-list-and-tracking", { replace: true })`.
  - Error: `toast("error", "Failed to create order", getCreateOrderErrorMessage(err))`.
- `SPLIT` mode creates `truckCount` orders. Admin-created orders start as `order_sent` ("Incoming Order") (see the contract in `order-list-and-tracking.md`).

Loading/empty states belong to the wizard (WP-4). This page only adds the select loading and empty states above.

## Data (mock API)

- Source calls on this page: `queries.customers.dropdown({ search })`, `queries.projects.dropdown({ customerId, search, bsoStatus: "IN_PROGRESS" })`, `queries.projects.detail(projectId)`, `apiClient.order.v1OrdersPost`. Inside the wizard: `queries.orders.config`, `queries.orders.availableProducts`, `queries.trucks.dropdown`, `queries.users.profile` (ignored here because `useProfileShippingDefaults=false`, but still fetched).
- **Reuse `api.orders` from `order-list-and-tracking.md`**: `create(payload)`, `availableProducts(...)`, `config()`. No extra order functions are needed.
- From master-data (other group). Request these if their docs do not already cover them:

| Function | Owner doc | Needed shape |
|---|---|---|
| `api.customers.dropdown({ search })` | `master-data/customer-management.md` (defines `[{ id, company }]`) | **also needs `registrationNumber` and `name`** for the `code - name` label |
| `api.projects.dropdown({ customerId, search, bsoStatus })` | `master-data/project-management.md` (**not defined there yet**) | `[{ id, code, name }]`, ACTIVE projects of the customer, filtered by `bsoStatus`, search on code/name |
| `api.projects.get(id)` | `master-data/project-management.md` | must include `shipToContact, siteAddress, postalCode, selfCollectionMode, name, Customer: { company, phone }` (their record already has these, and `Customer` is resolved from `mock/customers.js`) |

Seed: customer 1 needs at least 2 IN_PROGRESS projects with different `selfCollectionMode` (`NONE`, `BOTH`), and a second customer needs 1 project. Make one project id fail in `api.projects.get` (or add a knob) to exercise the Retry path. This is optional, and NOT RUN is acceptable if it is not seeded.

## Business logic to port

- `formatCodeName({ code, name })` and `ensureSelectedOption(options, selected)` (`customer-project-section.tsx:28-61`): local to `orders/customer-project-section.js`.
- The `buildCreateOrderPayload`, `getCreateOrderErrorMessage` and the wizard libs (`order-creation`, `order-delivery-period`, `order-review`, `order-panel-length`, `truck-tolerance`) are ported once in `js/pages/orders/order-logic.js` (see `order-list-and-tracking.md` "Business logic"). Do not duplicate them.

## Basecoat mapping notes

- AntD `Select showSearch filterOption={false}` with server search → Basecoat `.select` combobox. Its input fires a debounced `api.*.dropdown`, and the listbox is re-rendered with the results. Keep the selected option in the list (`ensureSelectedOption`).
- `Form.Item extra` error + Retry → a `<div class="text-destructive text-sm flex gap-3">` under the field, with `.btn[data-variant=link][data-size=sm]`.
- Wizard Steps and the 4 steps: see `projects/create-order.md`.

## Acceptance checklist

- [ ] The sidebar Orders → Create Order opens the page (admin). A user without `order.order.create_any` gets `/403`. The list page "Create Order" button lands here.
- [ ] Project select is disabled with "Select Customer First" until a customer is picked. Picking a different customer clears the project.
- [ ] Customer and project labels read `C-xxxxx - Company` / `PRJ-xxxx - Name`. Typing filters through the API after 500 ms.
- [ ] NEXT on step 1 without a customer shows "Please select customer", and with a customer but no project shows "Please select project".
- [ ] While the project detail loads, NEXT shows loading. On failure, the red message with Retry appears and NEXT is disabled.
- [ ] After a project is picked, the product/accessory steps list that project's products. The Review shipping address is prefilled from the project (contact, company, address, postal code). The profile data of the admin is **not** used.
- [ ] Switching the project mid-wizard resets the wizard to step 1 with empty products.
- [ ] Project with `selfCollectionMode: "NONE"` hides the Self Collection card. With `BOTH` the switch is shown.
- [ ] Submitting one truck in COMBINE mode gives the toast "Order Created" / "Your order has been created successfully", then the redirect to the list (replace). The new order is on the last page (the default sort is `createdAt ASC`) and has status "Incoming Order".
- [ ] SPLIT with 3 trucks gives the toast "Orders Created" / "3 orders have been created successfully", and 3 rows appear.
- [ ] A mock create error shows "Failed to create order" with the joined message.

## Out of scope / deviations / open questions

- Depends entirely on the WP-4 wizard module. Agree on its mount API and the option names listed above before building. If WP-4 has not landed, this page cannot be finished. Do not fork the wizard.
- The project dropdown filters `bsoStatus: "IN_PROGRESS"`. This needs the mock project `bsoStatus` fix from `master-data/project-management.md` (`OPEN/CLOSED` → `IN_PROGRESS/COMPLETED`), otherwise the list is empty.
- `queries.users.profile()` is still fetched by the wizard in the source. In fe-html the profile is `auth.user`, so nothing needs to be fetched.
- The Meta description in the source ("Create a new order for an active customer project.", `route.tsx:86-89`) is only an HTML meta tag. It is not needed.


## Requirement changes — 2026-12-05

The admin page mounts the shared wizard, so ORD-01 … ORD-07 tasks live in [projects/create-order.md](../projects/create-order.md#requirement-changes--2026-12-05). Admin-only extra: pass the selected project's `maxLoadsPerOrder` to the wizard (ORD-03.2) from `js/pages/orders/create-order.js`.
