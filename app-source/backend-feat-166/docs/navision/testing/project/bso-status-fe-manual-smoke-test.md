# BSO Status FE Manual Smoke Test

Last updated: 2026-08-24

Simple checklist for FE manual testing after BSO status changes.

## Test Data

- Admin account:
- Customer account with In Progress and Completed Projects:
- Customer: Woh Hup (Pte) Ltd / C-00224
- In Progress Project: W004/34 / J'DEN CONDO AT 2 JURONG EAST CENTRAL 1
- Completed Project: W004/25 / SCIENCE PARK PLOT 3
- Confirmed order in Completed Project, if available:

## Preconditions

- [ ] Backend migration has run.
- [ ] Backend API docs and FE SDK have been regenerated.
- [ ] Backend, worker, and FE checks are passing.
- [ ] Project/BSO sync all has finished.
- [ ] Test customer user is assigned to one In Progress Project and one Completed Project.
- [ ] Use only UAT/dummy data.

## TC-01 Project Management List

Steps:
- [ ] Login as admin/internal user.
- [ ] Open menu `Master Data > Project Management` (`/master-data/project-management`).
- [ ] Clear URL/query params if needed.
- [ ] Change BSO Status filter to `Completed`.
- [ ] Change BSO Status filter back to `In Progress`.

Expected:
- [ ] BSO Status filter defaults to `In Progress`.
- [ ] Table shows `BSO STATUS` column.
- [ ] Default list shows In Progress Projects.
- [ ] Completed filter shows Completed Projects.
- [ ] In Progress filter shows In Progress Projects.

Notes:
-

## TC-02 Project Management Detail

Steps:
- [ ] From menu `Master Data > Project Management`, open an In Progress Project detail.
- [ ] From menu `Master Data > Project Management`, open a Completed Project detail.

Expected:
- [ ] In Progress detail shows `BSO NO`.
- [ ] In Progress detail shows `BSO STATUS = In Progress`.
- [ ] Completed detail shows `BSO NO`.
- [ ] Completed detail shows `BSO STATUS = Completed`.
- [ ] Completed Project detail remains accessible.

Notes:
-

## TC-03 Import Projects From BC

Steps:
- [ ] Open menu `Master Data > Project Management` (`/master-data/project-management`).
- [ ] Click `Import From BC`.
- [ ] Search a known In Progress BSO.
- [ ] Search a known Completed BSO.
- [ ] Check an already imported BSO row.

Expected:
- [ ] Import table shows `BSO STATUS` column.
- [ ] `BSO STATUS` column appears before `STATUS`.
- [ ] In Progress BSO shows `In Progress`.
- [ ] In Progress BSO can be selected when not already imported.
- [ ] Completed BSO shows `Completed`.
- [ ] Completed BSO cannot be selected.
- [ ] Already imported BSO cannot be selected.
- [ ] Unknown/blank BSO Status cannot be selected if such data is available.

Notes:
-

## TC-04 Customer Detail Projects Tab

Steps:
- [ ] Login as admin/internal user.
- [ ] Open menu `Master Data > Customer Management`, then open customer detail tab `Projects` (`/master-data/customer-management/:id?tab=Projects`).
- [ ] Use Woh Hup / C-00224 if available.

Expected:
- [ ] Projects tab shows `BSO STATUS` column.
- [ ] Projects tab shows both In Progress and Completed Projects.
- [ ] Woh Hup shows 32 Projects if data is unchanged: 17 In Progress and 15 Completed.
- [ ] Completed Project rows remain visible.

Notes:
-

## TC-05 Admin Create Order Project Dropdown

Steps:
- [ ] Login as admin/internal user.
- [ ] Open menu `Orders > Create Order` (`/orders/create-order`).
- [ ] Select a customer that has In Progress and Completed Projects.
- [ ] Open Project dropdown.

Expected:
- [ ] Project dropdown only shows In Progress/orderable Projects.
- [ ] Completed Project does not appear as a create-order option.
- [ ] Admin can continue selecting an In Progress Project.

Notes:
-

## TC-06 Customer Active Project Selector

Steps:
- [ ] Login as customer user assigned to In Progress and Completed Projects.
- [ ] Use the header `Project` selector to choose the In Progress Project.
- [ ] Use the header `Project` selector to choose the Completed Project.

Expected:
- [ ] In Progress Project can be selected as active context.
- [ ] Completed Project can be selected as active context.
- [ ] Completed Project remains available for history/audit context.

Notes:
-

## TC-07 Customer Sidebar

Steps:
- [ ] Set active Project to In Progress.
- [ ] Check sidebar menu group `Projects`.
- [ ] Set active Project to Completed.
- [ ] Check sidebar menu group `Projects` again.

Expected:
- [ ] In Progress active Project shows `Create Order` menu when permission allows it.
- [ ] Completed active Project hides `Create Order` menu.
- [ ] Other history/replacement menus remain accessible as permission allows.

Notes:
-

## TC-08 Customer Order History

Steps:
- [ ] Set active Project to In Progress.
- [ ] Open menu `Projects > Order History` (`/projects/order-history`).
- [ ] Set active Project to Completed.
- [ ] Open menu `Projects > Order History` (`/projects/order-history`).

Expected:
- [ ] In Progress active Project shows `Create Order` button when permission allows it.
- [ ] Completed active Project hides `Create Order` button.
- [ ] Order History remains accessible for Completed Project.

Notes:
-

## TC-09 Customer Create Order Page

Steps:
- [ ] Set active Project to In Progress.
- [ ] Open menu `Projects > Create Order` (`/projects/create-order`).
- [ ] Set active Project to Completed.
- [ ] Open `/projects/create-order` directly if the menu is hidden.

Expected:
- [ ] In Progress active Project opens Create Order normally.
- [ ] Completed active Project shows blocked/unavailable page.
- [ ] Completed active Project cannot submit a new order.

Notes:
-

## TC-10 Customer Order Replacement List

Steps:
- [ ] Set active Project to In Progress.
- [ ] Open menu `Projects > Order Replacement` (`/projects/order-replacement`).
- [ ] Set active Project to Completed.
- [ ] Open menu `Projects > Order Replacement` (`/projects/order-replacement`).

Expected:
- [ ] In Progress active Project shows create replacement action when permission allows it.
- [ ] Completed active Project hides create replacement action.
- [ ] Replacement list remains accessible for Completed Project.

Notes:
-

## TC-11 Customer Replacement Create Page

Steps:
- [ ] Set active Project to In Progress.
- [ ] Open menu `Projects > Order Replacement`, then click create replacement action (`/projects/order-replacement/create`).
- [ ] Set active Project to Completed.
- [ ] Open `/projects/order-replacement/create` directly if the create action is hidden.

Expected:
- [ ] In Progress active Project opens replacement create page normally.
- [ ] Completed active Project shows blocked/unavailable page.
- [ ] Completed active Project cannot submit a replacement claim.

Notes:
-

## TC-12 Customer Order Detail

Steps:
- [ ] Set active Project to Completed.
- [ ] Open menu `Projects > Order History`, then open an existing order detail (`/projects/order-history/:id`).
- [ ] If available, compare with an eligible order under In Progress Project.

Expected:
- [ ] Existing order detail remains accessible for Completed Project.
- [ ] `Submit Replacement Claim` is hidden for Completed Project.
- [ ] In Progress Project keeps normal replacement behavior when permission and order eligibility allow it.

Notes:
-

## TC-13 Backend Guard Error Handling

Use only with safe UAT/dummy data.

Steps:
- [ ] Trigger an action that backend rejects because Project BSO status is Completed or unknown.

Expected:
- [ ] FE shows a user-facing error message.
- [ ] FE does not show success notification.
- [ ] FE does not continue BC SO staging polling after a blocked action.

Notes:
-

## Backend/DB Verification After FE Test

- [ ] Completed Project sample has `status = ACTIVE`.
- [ ] Completed Project sample has `bsoStatus = COMPLETED`.
- [ ] In Progress Project sample has `bsoStatus = IN_PROGRESS`.
- [ ] Local `Project.bsoStatus` matches normalized BC raw status.
- [ ] No unexpected Project was created from Completed/unknown BSO import.
