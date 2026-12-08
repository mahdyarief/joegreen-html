# Journey 3 · Access

Part of [Guided journeys](README.md). Chapter data goes in `js/tour/journeys.js` ([engine.md](engine.md#data-shape)).

| # | Chapter | Persona · signed in as | App | Ends when | Source |
|---|---|---|---|---|---|
| 3.1 | Give a role scanner access | Admin · Admin | Web | Role `Stock In Scanner` saved with `inventory.stock_movement.stock_in` permission | J9, INV-06, SYNC-09 |
| 3.2 | Open the scanner as that role | Admin · `Stock In Scanner` | Mobile | Mobile Home opens with only Stock In enabled; scanner & Profile verified | J9 (role switcher hand-off) |

- Source: J9, INV-06, SYNC-09. Implemented in `js/tour/access.js`.
- Workflow Mermaid terpisah: [`journey-3-workflow.mmd`](journey-3-workflow.mmd).

```mermaid
flowchart TD
    J0(["Input dari Journey 0: Master Data / Local Settings\n(Roles & Permissions)"]) --> R_LIST["3.1 Role Management (Admin · Web)\n(/master-data/role-management)"]

    subgraph S31["3.1 Give a Role Scanner Access (Web)"]
        R_LIST --> R_ADD["Click + Add New Role"]
        R_ADD --> R_NAME["Isi Role Name\n(e.g. Stock In Scanner)"]
        R_NAME --> R_TYPE{"Pilih Role Type"}
        R_TYPE -->|"EXTERNAL"| R_EXT["Hanya Web Customer Menu\n(Tanpa akses Mobile Scanner)"]
        R_TYPE -->|"INTERNAL"| R_TREE["Load Internal Permission Tree"]
        R_TREE --> R_PERM["Centang inventory.stock_movement.stock_in\n(Implies inventory.item.read)"]
        R_PERM --> R_SAVE["Save Role -> Tersimpan di Role Management"]
    end

    R_SAVE -->|"Handoff Role ke Mobile Scanner\n(atau via Login Role Switcher)"| M_HOME

    subgraph S32["3.2 Open the Scanner as That Role (Mobile)"]
        M_HOME["Sign in sebagai Stock In Scanner\n(Mobile Home: /home)"] --> M_CHK{"Menu yang tampil\nsesuai permission?"}
        M_CHK -->|"Ada stock_in"| M_IN["Stock In Card aktif\n(Tap -> /stock-in Scanner)"]
        M_CHK -->|"Tanpa stock_out / qr_batch / repacking"| M_HIDE["Stock Out, Planning tab,\ndan Adjustment tab disembunyikan"]
        M_IN --> M_BACK["Back ke Home -> Tap Tab Profile\n(Verifikasi akun & role aktif)"]
    end

    M_BACK --> READY(["Role siap digunakan di\nJourney 1 (Stock In) / Operasional Gudang"])
```

## Tasks

- [x] **3-1** (2026-12-08) Write the steps of 3.1–3.2 (`js/tour/access.js`); add `data-tour` attributes and `role:permissions-loaded` event on `js/pages/master-data/role-page.js`.
- [x] **3-2** (2026-12-08) `bootScenario` passes `signIn` to `chapter.setup`; `3.1` hands off `roleName` + mock snapshot to `3.2`, and `3.2` also self-provisions `Stock In Scanner` when started standalone.
