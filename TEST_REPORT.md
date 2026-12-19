# Test report

Last run: 2026-12-19. Local browser target: `http://127.0.0.1:3005/`.

| Check | Result |
|---|---|
| `api_test.py` | PASS: catalog, session isolation, cart validation, version conflicts, totals, order history |
| `catalog_integrity_test.py` | PASS: 1,066 unique products; routes, images, prices, size lists |
| `menu_test.cjs` | PASS: 12 department menus, 407 local destinations, 0 external menu destinations |
| `menu_relevance_test.cjs` | PASS: Men's Clothing 124 products; Men's Footwear 64 products; distinct routes and headings |
| `desktop.cjs` | PASS: 1366px and 1920px desktop checkout flows |
| `home_test.cjs` | PASS: homepage, banners, suggestions, shortlist, compare, Quick View, price chart |
| `multi.cjs` | PASS: 12 department listings, multi-department cart and saved order |
| `experience.cjs` | PASS: search history, filters, reviews, questions, saved edits, related/recent products |
| `routes_test.cjs` | PASS: 1,154 HTTP and browser routes; history, refresh, gallery, ratings, checkout |
| `verify_routes.py` | PASS: 1,154 REA routes, static and served source digest, API endpoint references |
| `fresh_clone_test.py` | PASS: clean clone with `core.autocrlf=true` retains LF and passes REA checks |

The full menu audit is in `reports/menu-audit.json` and `.csv`. It reports 236 verified empty menu entries; those remain a known limitation rather than being counted as passed relevance coverage.
