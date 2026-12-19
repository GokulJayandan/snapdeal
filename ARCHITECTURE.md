# Architecture

A Snapdeal-style storefront rebuilt as one lightweight Python server, with **Smart Price History** as the new feature. Live on Render: https://snapdeal-backend-yuwl.onrender.com

PNG versions of the diagrams for slides are in [`docs/`](docs/).

## System overview

```mermaid
flowchart TB
    user["Shopper<br/>desktop · tablet · phone"]

    subgraph browser["Browser"]
        ui["index.html + app.js<br/>vanilla JS single-page app<br/>client-side router (History API)"]
        chart["Smart Price History<br/>SVG chart · Buy-or-Wait verdict"]
        ls[("localStorage<br/>price alerts · reviews · questions<br/>recent searches · recently viewed")]
        ui --- chart
        ui --- ls
    end

    subgraph render["Render web service (free plan)"]
        server["server.py<br/>Python 3.12 standard library<br/>ThreadingHTTPServer"]
        catalog[("catalog.json<br/>1,066 products · 74 categories")]
        routes[("routes.json<br/>1,154 page paths")]
        assets[("assets/<br/>product photos · banners · logo")]
        db[("SQLite · store.sqlite3<br/>guest sessions · cart<br/>shortlist · orders")]
        server -->|"loaded at startup"| catalog
        server -->|"loaded at startup"| routes
        server --> assets
        server <-->|"atomic, version-checked writes"| db
    end

    user --> ui
    ui -->|"GET pages, app.js, images"| server
    ui <-->|"JSON REST /api/*<br/>cookie: demo_sid"| server
```

One process serves the pages, the images and the API. Product data ships with the app; only guest sessions and demo orders are written to SQLite.

## Request flow: add to cart

```mermaid
sequenceDiagram
    participant B as Browser (app.js)
    participant S as server.py
    participant D as SQLite

    B->>S: GET /api/state (cookie demo_sid)
    S->>D: find session (create one if new)
    D-->>S: cart, shortlist, version
    S-->>B: 200 {cart, saved, version}

    B->>S: PUT /api/state {cart, saved, version}
    S->>S: validate product, size, quantity
    S->>D: BEGIN IMMEDIATE, check version, write
    alt version matches
        S-->>B: 200 {version + 1}
    else another tab changed it
        S-->>B: 409 "Your cart changed"
    else session lost (free-tier restart)
        S->>D: start a fresh guest session with this cart
        S-->>B: 200 + new cookie
    end

    B->>S: POST /api/orders {version}
    S->>S: totals computed on the server
    S->>D: insert order, clear cart (one transaction)
    S-->>B: 200 {order id, total}
```

## Smart Price History

```mermaid
flowchart LR
    listing["Real listing price<br/>(from Snapdeal snapshot)"] --> sim["90-day history<br/>today = real price<br/>earlier days = simulated,<br/>per-product level"]
    sim --> chart["30 / 90-day<br/>SVG chart"]
    sim --> stats["low · high · average"]
    stats --> verdict{"Verdict"}
    verdict -->|"within 3% of 90-day low"| great["Great time to buy"]
    verdict -->|"≥3% below 90-day average"| good["Good time to buy"]
    verdict -->|"otherwise"| wait["Consider waiting<br/>+ lowest price and when"]
    wait --> alert["Price-drop alert<br/>target saved in localStorage"]
```

Everything except today's price is simulated demo data and is labelled as such on screen. Across the catalogue the verdicts come out at about 10% great, 41% good and 48% wait.

**In production:** a daily job writes each listing's price to a `price_history` table, and alerts are sent by push or WhatsApp. The chart, verdict rules and API stay the same.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript (no framework, no build step) |
| Charts | Hand-drawn SVG |
| Responsive | CSS media queries at 1000 / 900 / 740 / 700px |
| Backend | Python 3.12 standard library only (`http.server`), no pip packages |
| Database | SQLite (sessions, cart, shortlist, orders); products in `catalog.json` |
| Sessions | HttpOnly cookie `demo_sid`, SameSite=Lax, 7 days, guest only |
| Hosting | Render free web service (`render.yaml`, health check `/api/products/0`) |
| Reverse engineering | REA 7.2.0: `analysis.json` (static), `web-bundle.json` (browser capture) |
| Tests | Python API, catalog and route checks; Playwright browser suites over all 1,154 routes |

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/products?q=` | Catalogue and search |
| GET | `/api/products/:id` | One product |
| GET | `/api/categories` | Department to category map |
| GET, PUT | `/api/state` | Cart and shortlist, version-checked |
| GET, POST | `/api/orders` | Demo order history, place a demo order |

## Deployment and data

| Data | Stored in | Lifetime on Render free plan |
|---|---|---|
| Products, routes, images | Repository files | Permanent (ship with each deploy) |
| Sessions, cart, shortlist, orders | SQLite on the instance disk | Reset when the service sleeps, restarts or redeploys |
| Price alerts, reviews, recent searches | Visitor's browser | Until the browser storage is cleared |

To keep orders across restarts, add a Render persistent disk and set `STORE_DB=/var/data/store.sqlite3`; the server already reads it. To scale beyond one instance, move sessions and orders to PostgreSQL.

The Vercel deployment runs the same code as serverless functions with SQLite in per-instance `/tmp`, so carts do not persist across instances. Present from Render.

## What Snapdeal itself runs (observed)

From live response headers: AWS CloudFront in front of every host (with bot protection that blocks datacenter traffic), and Gumlet image processing on `*.sdlcdn.com`. Deeper analysis of the live site was blocked by that protection.
