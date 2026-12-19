# Snapdeal Reverse Build: Analysis, Architecture & Plan

> Status: planning (10-minute round). Analysis of snapdeal.com below comes from
> public knowledge and case studies. The live site could not be fetched from the
> build container (host blocked), so **verify every tech claim with REA**
> (`capture_browser_scenario` / passive capture) before building against it.

## 1. What Snapdeal actually does (business analysis)

| Aspect | Snapdeal |
|---|---|
| Model | Pure **marketplace** (third-party sellers, no own inventory) |
| Positioning | **Value e-commerce**: affordable, mostly unbranded goods (fashion, home, kitchen, accessories) |
| Target user | Price-sensitive shoppers in **Tier-2/3/4 India**; most orders sit in a low price band |
| Key levers | Low prices, deals/offers, COD, wide pincode coverage, mobile app first |
| History | Founded 2010 as a deals site, then a marketplace. #3 behind Flipkart/Amazon by 2016. The Flipkart merger fell through in 2017, then came "Snapdeal 2.0" (asset-light, value-only) and FreeCharge was sold |

### Why they lost sales to competitors
- **Meesho**: zero seller commission, **social/reseller commerce** (WhatsApp sharing), and a vernacular UI. It took Snapdeal's exact value/Tier-2 segment.
- **Flipkart / Amazon**: faster delivery, trust (assured/Prime), **vernacular + voice search**, and big sale events (BBD, GIF).
- **Snapdeal's gaps**: weak trust signals and quality perception, slower delivery, no social or community loop.

## 2. Snapdeal page anatomy (what we must clone)

1. **Top bar**: app download, help, "Sell on Snapdeal"
2. **Header**: logo, big **search bar with autosuggest**, Cart, Sign In (OTP login)
3. **Left category menu** (mega-menu: Men's Fashion, Women's Fashion, Home & Kitchen, Toys, Beauty, Electronics…)
4. **Hero banner carousel** + offer tiles
5. **Product rails**: "Trending Products", "Recently Viewed", category rails (card = image, title, MRP strike-through, price, % off, rating)
6. **Listing page (PLP)**: filters (price slider, brand, rating, discount, size/colour), sort, infinite scroll / pagination
7. **Product page (PDP)**: image gallery and zoom, price block, **pincode delivery check**, COD availability, size picker, Add to Cart / Buy Now, seller info, highlights, reviews
8. **Cart & Checkout**: address, payment (COD, UPI, cards), order summary
9. **Account**: orders, wishlist, addresses
10. **Footer**: policies, payment icons, top searches (an SEO link farm)

## 3. Snapdeal's likely stack (to verify with REA)

| Layer | Public signals |
|---|---|
| Frontend | Mostly **server-rendered pages** (Java/JSP-style templates) with **jQuery** + custom JS; separate mobile web |
| Static/CDN | `*.sdlcdn.com` image/static CDN (e.g. `g.sdlcdn.com`, `n*.sdlcdn.com`), Akamai edge |
| Backend | **Java / Spring** microservices |
| Data | MySQL, **Aerospike** (public case study: cart/session/user data), Kafka for events |
| Search | Solr/Elasticsearch-based in-house search + autosuggest |
| Analytics | GTM / GA, internal tracking pixels |

**REA verification tasks** (skill installed at `.claude/skills/reverse-engineer-anything`):
- [ ] Passive capture of the homepage, search, PLP, PDP and cart → list API endpoints and JSON shapes (pass the API origins in `allowed_origins`)
- [ ] `analyze_javascript_application` on the downloaded JS bundles → libraries, autosuggest and pincode logic
- [ ] Record the search → PDP → add-to-cart flow with `capture_browser_scenario`

## 4. Our reverse-build stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | SSR/ISR like Snapdeal's SEO-heavy pages, fast to build |
| UI | **Tailwind CSS** + shadcn/ui, Embla carousel | Pixel-close clone quickly |
| State | Zustand (cart, UI) + TanStack Query | Simple client state + cached fetching |
| API | Next.js Route Handlers (REST, `/api/*`) | Mirrors the captured Snapdeal endpoints, one deployable |
| DB | **PostgreSQL + Prisma** (SQLite for local dev) | Products, categories, users, orders, group deals |
| Search | **Meilisearch** (fallback: Postgres full-text) | Typo-tolerant autosuggest + faceted filters |
| Cache/session | Redis (optional) | Cart/session, like Aerospike's role |
| Auth | OTP-style login (mock OTP) via NextAuth credentials | Matches Snapdeal sign-in |
| Payments | Razorpay **test mode** + COD | Indian payment flow |
| Images | Placeholder/seeded images, `next/image` | Don't hotlink or copy Snapdeal assets |
| Deploy | Vercel + Neon/Supabase Postgres | Free tier, quick demo |

### Folder structure
```
app/
  (shop)/page.tsx              # Home
  (shop)/search/page.tsx       # PLP + filters
  (shop)/product/[slug]/page.tsx
  (shop)/cart/page.tsx
  (shop)/checkout/page.tsx
  (shop)/deal/[id]/page.tsx    # NEW: group deal page
  api/{products,search,suggest,cart,pincode,orders,deals}/route.ts
components/ header/ home/ product/ plp/ cart/ deal/
lib/ db.ts search.ts cart-store.ts
prisma/ schema.prisma seed.ts
```

### Data model (core)
`User, Address, Category(tree), Product, ProductVariant, Seller, Review, Cart, CartItem, Order, OrderItem, Pincode, GroupDeal, GroupDealMember`

## 5. New feature: **"Team Deal" (group buy, share & save)**

**Why this one:** Snapdeal's buyers are price-driven Tier-2/3 shoppers. That segment was won by **social commerce**: Meesho's WhatsApp reselling, DealShare's group buying, and Pinduoduo's team purchase in China. Snapdeal never built a viral/social loop. Team Deal turns every buyer into a marketer at zero ad cost.

**How it works**
1. On the PDP, the user chooses **"Buy with Team: ₹X less"** next to normal Buy Now.
2. That creates a GroupDeal (needs N = 2–3 members within 24 h) and gives the user a **shareable WhatsApp link**.
3. Friends join through the link and pay the team price.
4. If the team fills, every order is confirmed at the discounted price. If the timer expires, buyers get a refund or pay the normal price.
5. Live countdown + "2 of 3 joined" progress bar. Open public teams let strangers join.

**Business impact:** cheaper customer acquisition (organic shares), higher conversion (urgency + social proof), bigger orders. It directly counters Meesho in Snapdeal's core segment.

**Backup ideas (if judges want another):** vernacular + voice search (Hindi/regional), "Quality Assured" verified-seller badge with easy returns, price-drop alerts on the wishlist.

## 6. Build order (next rounds)
1. Scaffold Next.js + Tailwind + Prisma, seed ~200 products in 8 categories
2. Header + search autosuggest + category mega-menu
3. Home: carousel + product rails
4. PLP with filters/sort → PDP with pincode check
5. Cart → checkout (COD + Razorpay test)
6. **Team Deal** feature (API + PDP button + deal page + share link + countdown)
7. Polish: responsive/mobile web, loading skeletons, SEO metadata
