# Snapdeal competition prototype

Run `python3 server.py` with Python 3.10+ and open http://localhost:3000/ . No external packages are required for the app. SQLite creates store.sqlite3 at first launch. Start with an empty database for judging. This development server binds port 3000 on all interfaces. Use a trusted environment.

## Desktop walkthrough

Browse any of the 12 department menus or use search. The right arrow scrolls to the remaining departments. Try Headphones, Sarees, Wall Clock, or Casual Shoes for Men. Filter by size, price, brand, discount, colour or rating. Sort results by price. Shortlist a shoe, compare two or three shoes, then open Quick View or click a photo. Switch between the 30-day and 90-day price charts. Select a size, add to cart, change quantities and review the order. Confirm the demo order, reload and open Guest and check My Orders. The anonymous browser session persists for seven days unless its cookie is cleared.

## API
All requests and responses use JSON. Start with GET /api/state and retain the session cookie.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/products | Catalog with local image paths. Optional q matches a substring in product name, category or department. |
| GET | /api/categories | Department to category mapping |
| GET | /api/products/0 | Sample detail by zero-based product ID |
| GET | /api/state | Cart, saved product IDs and version |
| PUT | /api/state | Replace cart and saved IDs using the current version |
| POST | /api/orders | Submit current cart with current version. Server calculates totals and clears the cart atomically. |
| GET | /api/orders | Current session's order history |

Example state update `{"cart":{"0-7":2},"saved":[1],"version":0}` means two pairs of product 0, size 7. Quantities run from 1 to 99. Use the new version for subsequent updates. An order request looks like `{"version":1}`. Reload after a 409 conflict. Filtering and comparison run in the browser.

## Verification
Run `npm install` to install the browser test dependency. Run `python3 catalog_integrity_test.py` and `python3 fresh_clone_test.py`. With the server running, run `python3 api_test.py`, then `node desktop.cjs`, `node home_test.cjs`, `node multi.cjs`, `node experience.cjs`, `node routes_test.cjs`, `node menu_test.cjs` and `node menu_relevance_test.cjs`. Browser scripts use an installed Chrome or Edge; set `CHROMIUM_PATH` to select another Chromium executable, and `BASE_URL` to select the local server URL. Tests create demo orders and local screenshots. REA's static findings are separate from the functional browser and API tests.

## Scope and handoff
Public references include https://www.snapdeal.com/ and https://www.snapdeal.com/products/mens-footwear-casual-shoes . The listing snapshot supplies photos, prices, ratings and sizes. The local demo samples 1,066 products in 74 categories. Homepage campaign images, logos, photos and product information come from public Snapdeal pages and remain subject to their owners’ rights. The local layout, routes and backend are independently implemented. The Guest menu supports anonymous browser sessions. External support and download links lead to Snapdeal. Offer images and prices are snapshots and may differ. Amazon-style price history was absent from the sampled public listing. Prior values are simulated. There is no live inventory, identity, payment, shipping or production connection. Pixel parity and the complete site catalog have not been verified. Compare against competition-provided references when available. Mobile refinement is deferred.


## Local navigation and REA
Open directory.html in a browser to search the local page paths. The directory assumes the Python server is running on localhost port 3000. The frontend and backend use the same set of 1154 paths. This includes home, search, 12 departments, 74 categories and 1,066 products. Product paths come from public listing links. The count excludes external links, API operations, assets, query variations and modal states. The anonymous cart and order history open as dialogs.

Run `python3 verify_routes.py` to compare REA's report against routes.json and confirm the analyzed source matches app.js. The route test requests each local page, checks the rendered product or listing, and separately exercises reload, browser history, gallery selection and Buy Now. Buy Now submits a direct selection with the current version to POST /api/orders and preserves the cart.

Text files are normalized to LF by `.gitattributes`; this keeps the source digest stable across Windows and Linux checkouts, including when Git's global `core.autocrlf` setting differs.

There are 52 products with multiple gallery images. Remaining pages use the available photo. The sample has 110 public reviews across 24 products, detailed specifications on 58 products and descriptions on 43. Guest reviews, questions, recently viewed products and recent searches stay in local browser storage. No live answers are supplied. Pincode entry checks format locally only. The captured offers and campaign ordering can differ from the live site. Account, support, and external content are outside local route coverage.


## Evidence and test scope

REA 7.2.0 analyzed the local source in analysis.json and the running local storefront in web-bundle.json. Both include 1154 distinct page paths. The served app.js digest matches the local source. REA marked the web bundle analysis partial because its static analysis widened some JavaScript reference candidates. Neither analysis establishes parity with Snapdeal's production services.

The browser bundle referenced three API paths through fetch calls. These are /api/products, /api/state and /api/orders. The separate category and single product API endpoints are available to callers. The browser builds their views from the catalog.

For judging, start with the homepage, select a department, filter products and choose Quick View. Try the first Campus FLYNN shoe for the five-photo gallery and review controls. Enter a test review or question, then remove it. Add a product to the cart and try Move to shortlist. Try Buy Now on another item and confirm the existing basket is preserved. A demo order appears under Guest → My Orders and supports Buy again.

Anonymous orders and saved items are session-specific. The packaged archive includes no browsing session or database. External destinations such as Help Center are linked to their respective services. No real checkout, shipping, account access or notifications are implemented.

## Department menus

Hover over a department on the homepage or focus it and press Down. Use Left and Right to move between departments and Escape to close. The desktop navigation includes 407 entries across 12 menus. All 407 entries now open local product listings; entries without a matching category use a local keyword search based on the menu label. Support and download destinations outside the shopping menu can still lead to Snapdeal services. The Guest menu is local to this browser. Age-restricted shopping categories are excluded.

Run `node menu_test.cjs` to check the department menus, the Wallets route, keyboard interaction, and the local and external link counts. Use `python3 package_demo.py` after editing to rebuild the downloadable archive. The server creates it on the first download if missing. No local database is included.
