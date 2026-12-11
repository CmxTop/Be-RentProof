# RentProof Architecture

## Overview

RentProof is a tenant-first rental payment record system built on Stellar. The product turns rent payments into portable, verifiable proof that tenants can reuse across future apartment applications. The MVP centers on one core asset: a public rent history profile backed by on-chain payment receipts.

This repository is structured as a small monorepo with:

- `frontend/` for the React landing page and future application dashboards
- `backend/` for API routes, Stellar integrations, and profile reconstruction
- root-level docs for product and system design

## Product Goals

- Let landlords register properties and generate shareable property codes
- Let tenants link themselves to a property and pay rent in USDC or XLM
- Tag each payment with a property identifier using the Stellar memo field
- Reconstruct payment history from Horizon-indexed transaction data
- Publish a clean public rent history profile that future landlords can verify

## MVP Architecture

### Frontend

The frontend is a Vite + React + TypeScript app. For this setup phase, it includes:

- a deployable landing page that explains the RentProof value proposition
- page shells for the main product surfaces described in the README
- reusable UI components and content data to keep the presentation modular

Application routes (all built):

- `/` landing page
- `/tenant` tenant dashboard
- `/landlord` landlord dashboard
- `/profile/:propertyCode` public rent history profile (one property)
- `/profile/tenant/:tenantCode` public aggregated rent history profile (every property a tenant has linked)
- `/property/setup` landlord property registration flow

### Backend

The backend is organized for a small Node.js service with clear separation between:

- `routes/` HTTP endpoints
- `stellar/` blockchain interaction and history reconstruction
- `lib/` shared infrastructure such as database access

Key responsibilities:

- store off-chain metadata for properties, tenants, and shareable property codes
- create and verify Stellar payment instructions
- index Horizon transaction data by wallet, memo, and property
- assemble tenant payment summaries for public profile pages

### Data Model

Core entities for the MVP:

- `Landlord`: profile, Stellar wallet address, managed properties
- `Property`: address, rent amount, currency, due day, property code
- `Tenant`: display identity, shareable tenant code, wallet address, linked properties (many, via `TenantPropertyLink`)
- `TenantPropertyLink`: join between a tenant and a property, timestamped by when the link was made
- `RentPayment`: transaction hash, amount, asset, timestamp, memo, status
- `RentHistoryProfile`: derived, not a stored table — reconstructed from `RentPayment` rows on each request. Comes in two forms: a per-property profile (`/profile/:propertyCode`, anyone can verify a single property's payments from the chain alone) and a per-tenant aggregate (`/profile/tenant/:tenantCode`, every property that tenant has linked, each with its own payment history) for sharing a complete rental record across more than one past rental.

Off-chain storage keeps metadata and presentation details. On-chain data remains the source of truth for payment verification.

## Payment Flow

1. A landlord registers a property and receives a unique property code.
2. A tenant links to that property inside RentProof.
3. The frontend initiates a Stellar payment flow for USDC or XLM.
4. The transaction memo includes a property-specific identifier.
5. The landlord receives funds directly in their Stellar wallet.
6. The backend reads Horizon transaction data and maps the payment back to the tenant and property.
7. The tenant's public rent history profile updates with the new verified receipt.

## Folder Guide

```text
RentProof/
|-- architecture.md
|-- package.json
|-- frontend/
|   |-- public/
|   |-- src/
|   |   |-- components/
|   |   |-- data/
|   |   |-- hooks/
|   |   |-- lib/
|   |   |-- pages/
|   |   `-- styles/
`-- backend/
    `-- src/
        |-- db/
        |-- lib/
        |-- middleware/
        |-- routes/
        |-- stellar/
        `-- types/
```

## Implementation Notes

- The MVP flow described above is implemented end-to-end against the Stellar Testnet: property registration, tenant linking by code, Stellar payment with memo tagging (via Freighter, or a labeled demo-mode Testnet account for trying the flow without the extension), live Horizon-stream indexing, and real data on both dashboards and the public Rent History Profile page.
- The off-chain store is SQLite rather than PostgreSQL for MVP simplicity. The schema (`backend/src/db/schema.ts`) is plain relational SQL with no SQLite-specific features, so moving to PostgreSQL is a localized change to the DB client, not a data-model rewrite.
- Landlord actions (registering a property, viewing the landlord dashboard) require proof of wallet ownership: a challenge/response signed per SEP-0053 ("Stellar Signed Message"), verified server-side against the claimed wallet's public key, exchanged for a short-lived session token. `landlordId` is never trusted from a request body — it's always derived from the verified session. Tenant linking-by-code and paying stay unauthenticated by design; the property code itself is the intended access control there, and a wallet-connect step would add friction with no real security benefit.
- Sessions are stateless HMAC-signed tokens, not a DB-backed session table — simple for an MVP, at the cost of every session invalidating on a backend restart (reconnecting is a two-click action, so this is an accepted tradeoff, not a bug).
- Horizon indexing uses a live SSE stream per landlord wallet (`backend/src/stellar/liveIndexer.ts`), not interval polling — a payment typically shows up on the Rent History Profile within a second or two of confirmation. A new landlord gets a one-time REST backfill before its stream opens, so payments made before the backend ever saw that wallet still get caught. A lightweight periodic pass (every 15s) opens streams for any landlord first seen since startup, rather than hooking directly into landlord creation.
- A tenant can link to any number of properties over time (`tenant_property_links`, a join table — relinking the same property twice is a no-op, not an error) and gets one shareable `tenant_code` whose aggregate profile (`backend/src/lib/tenantProfile.ts`) covers all of them, alongside each property's own standalone profile. There is still no per-payment tenant attribution — the aggregate is the union of payments across whichever properties a tenant has linked, which is sufficient for the "share my whole rental history" use case without needing to track which tenant made which individual payment.

## Next Build Steps

- move off-chain storage from SQLite to PostgreSQL for concurrent/production use
- late payment detection/flagging and reminder notifications
- mainnet support once the Testnet flow has been exercised further
