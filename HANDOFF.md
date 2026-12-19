# Handoff

- Objective: continue the Snapdeal desktop storefront reconstruction in the existing repository.
- Repository: https://github.com/GokulJayandan/snapdeal.git
- Branch: `main`.
- Current working commit: see `git rev-parse HEAD`; push verified milestones only.
- Stack: Python 3.12 standard-library server, SQLite, JavaScript, Playwright Core, REA 7.2.0.
- Setup: `npm install`, then `py -3.12 server.py`; open `http://localhost:3000/`.
- Existing catalog: 1,066 products, 74 categories, 12 departments, 1,154 local paths.
- Recent work: localize every department-menu entry; split Men's Clothing (124) from Men's Footwear (64); add `.gitattributes` and fresh-clone digest test; download REA source to `%TEMP%\morluto-rea`; regenerate REA reports; add browser menu audit files under `reports/`.
- Verified suites: see `TEST_REPORT.md`.
- Next priority: use the 236 empty menu entries and 93 relevance review candidates in `reports/menu-audit.json` to plan truthful catalog taxonomy coverage. Do not map unsupported categories to unrelated department results or fabricate products.
- Other remaining work: search ranking and URL persistence, filters, product variants/data completeness, checkout/order details, reference screenshot comparison, and OpenAPI documentation.
- Current server for the recent audit was port 3005; tests support `BASE_URL` for selecting it.
