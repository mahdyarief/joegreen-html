# fe-html

Plain HTML/JS + Basecoat UI replica of `../fe-feat-166`, running on mock data.

Live demo: https://mahdyarief.github.io/joegreen-html/ (deployed by GitHub Pages on every push to `main`).

```sh
python -m http.server 5599   # then open http://localhost:5599/#/auth/login
# mobile scanner mock (inventory-scanner app): http://localhost:5599/mobile/ , or "Open mobile scanner" on the login role switcher
#
# Or containerised (nginx + Docker Compose):
docker compose up -d --build   # serves http://localhost:5599/ (override the host port with PORT=8080)
docker compose logs -f web     # follow logs; `docker compose down` stops it
```

Login: `admin@joegreen.test` or `customer@joegreen.test`, password `password` (prefilled with the admin account).

See [Progress & acceptance](docs/plan/progress.md) for verified outcomes and next priorities, and the
[plan index](docs/plan/README.md) for implementation tasks.

PM review: [Production Planning updates and pending confirmations](docs/confirmations/production-planning.md).

Requirements: raw inputs (notes, feedback, transcripts) live in `workflow/` and are synced into [workflow/requirement.md](workflow/requirement.md). Detailed per-menu plans for building the mock app live in `docs/plan/`.
