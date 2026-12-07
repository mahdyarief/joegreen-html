# Location Contract

## Status

- GET endpoint: confirmed
- Key: confirmed from metadata
- E-Ordering usage: deferred for MVP

PM confirmation:

- Location is not used for current MVP implementation.
- Keep this contract as confirmed API reference only.

## Endpoint

```http
GET /api/appCentric/actJGP/v2.0/companies({companyId})/actJGPLocations
```

## Entity

- Entity type: `actJGPLocation`
- Key: `code`

## Important Fields

| Field | Type | Nullable | Key | Notes |
|---|---|---:|---:|---|
| `code` | `Edm.String` | false | yes | BC Location Code. Max length 10. |
| `name` | `Edm.String` | true | no | Display name. Max length 100. |

## E-Ordering Mapping Candidate

| BC Field | E-Ordering Target | Status | Notes |
|---|---|---|---|
| `code` | new local BC location reference | confirmed | Needed for BSO/prod order context and possibly SO line if exposed. |
| `name` | new local BC location reference | confirmed | Display/reference only. |

## Open Questions

- Is inventory balance by item only or by item + location?
- Should location be visible to users or internal-only for integration?
- If Location becomes required later, should it be synced as a reference table or only read from BSO/Prod Order payload?
