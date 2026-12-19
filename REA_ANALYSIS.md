# REA analysis

REA 7.2.0 static analysis was regenerated from `local-app/frontend.js`, a copy of the final `app.js`. The storefront was also captured in a dedicated Chromium session from `http://localhost:3000/` using the documented CDP workflow.

## Evidence summary

- Static application route inventory: 1,154 paths.
- Captured web bundle route inventory: 1,154 paths.
- Source SHA-256 in both reports: `88fd5234aba35c4f0ecf4aff77f6c1e380cebfbd86b55be758ac735dfe3baa98`.
- Observed frontend API candidates: `/api/products`, `/api/state`, `/api/orders`.
- `verify_routes.py`: passed route set, source digest, served bundle, and endpoint checks.

## Interpretation

REA's routes are static candidates and do not prove that a page renders. Runtime coverage comes from the API and Playwright tests, including a browser traversal of all 1,154 local routes. REA reports do not establish parity with Snapdeal's live services or prove that every dynamic interaction is covered.

The JavaScript analysis was performed as inert source inspection. Web bundle analysis captured source from the locally served app in Chromium. Reports are `analysis.json` and `web-bundle.json`; page paths are listed in `routes.json` and `directory.html`.
