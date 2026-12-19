# Known limitations

## Catalog and navigation

- Browser audit: 407 menu entries, 345 unique destinations, and 62 repeated entries.
- 236 menu entries across 222 unique destinations render zero products. These are documented in `reports/empty-categories.json` and still need relevant catalog coverage.
- 93 nonempty menu entries are flagged for manual relevance review. The report uses a title-token heuristic and broad-route checks; these are candidates, not confirmed errors.
- The current catalog has 1,066 products in 74 categories. It does not contain enough supplied product data to fill every menu leaf without inventing merchandise.
- Men's Clothing and Men's Footwear now have separate explicit collections (124 and 64 products) assembled from existing catalog categories.

## Scope

- No production identity, live inventory, shipping, payment, or account connection exists. Checkout and order events are simulated locally.
- Price history is simulated and should remain labeled as such.
- Product descriptions, reviews, and galleries are incomplete for some products.
- Desktop visual similarity has not been measured against current reference screenshots at every requested viewport. Mobile refinement is pending.
- Local API compatibility remains oriented around the existing catalog and guest shopping flow; complete server-side search/filter pagination and OpenAPI coverage remain future work.
