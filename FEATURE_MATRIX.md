# Feature matrix

| Feature | Reference observed | Local implementation | Tested | Visual match | Remaining work |
|---|---|---|---|---|---|
| Desktop home and header | Yes | Present | COMPLETE | UNVERIFIED | Compare current reference screenshots |
| Department mega menus | Yes | 12 menus, 407 local destinations | COMPLETE | PARTIAL | Audit product relevance; 236 empty entries |
| Men's Clothing collection | Yes | Explicit catalog-category group, 124 products | COMPLETE | UNVERIFIED | Broader taxonomy audit |
| Men's Footwear collection | Yes | Explicit catalog-category group, 64 products | COMPLETE | UNVERIFIED | Add more genuine subcategory products |
| Product listing and filters | Yes | Search/listing, filters, sorting | PARTIAL | UNVERIFIED | Search relevance, URL persistence, dynamic counts |
| Product detail and gallery | Yes | Product details, selected galleries, reviews | PARTIAL | UNVERIFIED | Fill missing approved data and category-specific variants |
| Cart and shortlist | Yes | Local guest state | COMPLETE | UNVERIFIED | More error and empty-state coverage |
| Checkout and orders | Yes | Simulated local order flow | SIMULATED | UNVERIFIED | Address/coupon/payment simulation refinements |
| Price history | No equivalent verified | Simulated 30/90-day chart | SIMULATED | UNVERIFIED | 180-day range, alerts and clearer summary stats |
| REA route and bundle evidence | N/A | Static and Chromium reports | COMPLETE | N/A | Keep regenerating after source edits |
| Cross-platform line endings | N/A | `.gitattributes` LF normalization | COMPLETE | N/A | Keep fresh-clone check in release workflow |
