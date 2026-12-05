# Journey 3 · Access

Part of [Guided journeys](README.md). Chapter data goes in `js/tour/journeys.js` ([engine.md](engine.md#data-shape)).

| # | Chapter | Persona · signed in as | App | Ends when | Source |
|---|---|---|---|---|---|
| 3.1 | Give a role scanner access | Admin · Admin | Web | Role saved with stock-in permission | J9, INV-06, SYNC-09 |
| 3.2 | Open the scanner as that role | Admin · new role | Web → Mobile | Mobile Home shown | J9 (role switcher hand-off) |

- Source: J9, INV-06, SYNC-09. 3.2 uses the login role switcher hand-off (`/mobile/#/login?role=<id>`).

## Tasks

- [ ] 3-1 Write the steps of 3.1–3.2; add `data-tour` attributes.
- [ ] 3-2 3.2 signs in as the role made in 3.1: within one journey run the role must survive the page change, so
  journey mode keeps chapter 3.1's role until 3.2 ends.
