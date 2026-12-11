# RentProof 🏠

[![CI](https://github.com/CmxTop/Be-RentProof/actions/workflows/ci.yml/badge.svg)](https://github.com/CmxTop/Be-RentProof/actions/workflows/ci.yml)

**Your rent history, on-chain. Pay rent on Stellar, own your payment record, carry it anywhere.**

---

## The Problem

In most rental markets, finding a new apartment doesn't start with a viewing. It starts with a negotiation about trust.

Landlords in many countries demand several months — sometimes a full year or two — of rent upfront, not because they're greedy, but because they have no way to know if you'll pay. There's no tenant credit system. No rental history database. No way for a prospective landlord to verify that the person sitting across from them has paid rent reliably for years running. So they ask for everything at once, as insurance against a stranger they can't verify. This is especially acute in markets like Nigeria, where upfront demands of one or two years' rent are common — but the underlying problem, a missing rental credit history, shows up anywhere formal credit systems don't reach renters.

For the tenant, the math is brutal. A year's rent suddenly requires two years' worth on the table before you get a key. Most people don't have that. They borrow from family, take predatory loans, or take whatever apartment they can afford upfront — not the one they actually want.

And even tenants who do pay on time, every month, for years — have nothing to show for it. No document. No record. Just memories and a landlord's word, which means nothing to the next landlord they'll ever meet.

**Good tenants are invisible. There is no system that rewards reliability.**

### Why Existing Solutions Don't Work

Bank statements show transfers, but they don't say what the transfer was for — a landlord reviewing them has to trust the tenant's annotation. Paper receipts get lost, and many landlords don't issue them at all. Tenancy agreements exist but don't track payment history. WhatsApp payment screenshots can be faked.

None of these records belong to the tenant. None of them are portable. None of them are verifiable by a third party without trusting the tenant's word.

What's needed is a payment record that is created at the moment of payment, permanently attached to the tenant's identity, impossible to alter, and verifiable by anyone — without asking the previous landlord to cooperate.

---

## The Solution

RentProof is a simple web app where every rent payment goes through Stellar — creating a permanent, on-chain record that the tenant owns and can share with any future landlord as proof of reliability.

1. A landlord registers a property and sets the monthly rent amount
2. A tenant links to the property using a unique property code
3. The tenant pays rent monthly through RentProof via USDC or XLM on Stellar
4. Every payment is recorded on-chain — timestamped, immutable, tied to the property
5. After a few months, the tenant has a **Rent History Profile**: a shareable public link showing their complete, verified payment record — and if they've rented through RentProof before, one combined link covering every property, not just the current one

When applying for a new apartment, the tenant shares that link. The new landlord clicks through, sees the full history across every past rental, and can verify every single transaction directly on the Stellar blockchain. No middleman. No document forgery possible. No need to call the previous landlord.

---

## The Rent History Profile

**This is the product. Everything else exists to generate it.**

```
Tenant: J. Rivera
──────────────────────────────────────────────────
Unit 3, Harbor View Close
 Date        Amount   Asset   Status      Tx
 2025-02-05  500      USDC    confirmed   View →
 2025-03-05  500      USDC    confirmed   View →
 ...

14B Riverside Apartments
 Date        Amount   Asset   Status      Tx
 2024-01-05  500      USDC    confirmed   View →
 ...
──────────────────────────────────────────────────
Every row links straight to the Stellar transaction.
```

Every property a tenant pays rent on through RentProof gets its own verifiable profile link, and once they've rented through RentProof more than once, one combined link aggregates all of it — every property, every payment, each one checkable against the Stellar ledger itself. A tenant who has paid reliably for two years can walk into any rental negotiation with that link and immediately change the dynamic. Instead of begging a landlord to trust them, they have proof. The landlord can reduce the upfront requirement. The tenant gets a fair shot.

**This is what a rental credit system looks like when it's built on a public blockchain instead of a private database.**

---

## Why This Only Works on Stellar

The Rent History Profile only works if the underlying records are trustworthy. That requires a ledger no single party controls.

- **Immutability** — once a payment is recorded on Stellar, neither the tenant, landlord, nor RentProof can alter it. The record is neutral.
- **Permanence** — the history lives on-chain regardless of what happens to RentProof. If the app shuts down tomorrow, every tenant's payment history still exists on the Stellar ledger forever.
- **Verifiability** — any landlord can click a Stellar Explorer link and see the raw transaction. No trust in RentProof required.
- **Low cost** — at ~$0.0007 per transaction, recording every monthly payment adds essentially zero overhead
- **USDC on Stellar** — stable payments eliminate local-currency volatility for landlords collecting rent, anywhere in the world

A tenant's Rent History Profile is only worth sharing if it can't be faked. Stellar is what makes it unfakeable.

---

## Core Features

| Feature | Description |
|---|---|
| Property Registration | Landlords register properties with rent amount and due date. |
| Tenant Linking | Tenants connect to a property via a shareable property code. |
| Monthly Rent Payment | Tenants pay via USDC/XLM. Payment goes directly to landlord's wallet. |
| On-chain Receipt | Every payment logged on Stellar with timestamp, amount, and property reference. |
| Rent History Profile | Public, shareable page listing verified on-chain payments, each linking to its Stellar transaction — per property, or aggregated across every property a tenant has linked. |
| Landlord Dashboard | Payment status per property at a glance. |
| Tenant Dashboard | Link to any number of properties by code, pay rent on Stellar from there, and share one combined profile link. |

---

## How It Works

```
Tenant → RentProof App → Stellar Payment (USDC/XLM) → Landlord Wallet
                                  ↓
                    Transaction tagged with property memo
                                  ↓
                    Horizon API indexes the transaction
                                  ↓
                    RentProof updates Rent History Profile
                                  ↓
                    Tenant shares profile link with next landlord
```

RentProof uses Stellar's **memo field** to tag each payment with a property identifier. The payment record on-chain is self-describing — even without RentProof's database, anyone can reconstruct a property's full payment history directly from the Stellar ledger.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Blockchain | Stellar (Horizon API, Stellar SDK) |
| Payments | USDC on Stellar, XLM |
| Frontend | TypeScript + React + Vite, react-router |
| Backend | Node.js + Express + Stellar SDK |
| Database | SQLite for MVP simplicity (off-chain metadata only; schema is plain relational SQL, portable to PostgreSQL for production) |
| Signing | Freighter wallet extension; a Testnet demo-account fallback is available for the tenant payment step only (not for landlord auth) |
| Landlord auth | Wallet-signature challenge (SEP-0053 message signing) — no passwords, no freely-typed wallet addresses for anything that writes data |
| History Profile | Public client-rendered page — no login required to view |

---

## Running Locally

Everything currently runs against the **Stellar Testnet**.

```bash
# install workspace dependencies
npm install

# terminal 1 — backend (Express + SQLite, http://localhost:4000)
npm run dev --workspace backend

# terminal 2 — frontend (Vite, http://localhost:5173)
npm run dev --workspace frontend
```

Try the flow:

1. Go to `/property/setup` and click **Connect Wallet** — this requires the [Freighter](https://www.freighter.app/) browser extension set to Testnet. You'll sign a plain text message (no transaction, no funds moved) proving you control that wallet; the backend verifies the signature before letting you register anything under it. There's no demo-mode shortcut for this step by design — faking wallet ownership would defeat the point. Once connected, register a property. **The landlord's wallet address must already exist on Testnet** (e.g. funded via [Friendbot](https://friendbot.stellar.org/)) — Stellar payment operations require the destination account to exist.
   - If you register the property with **USDC**, both the landlord and tenant accounts also need a **trustline** to the [Testnet USDC issuer](https://developers.circle.com/stablecoins/usdc-contract-addresses) (`GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`) before either side can hold or receive it — add the asset in Freighter, or see Circle's [trustline quickstart](https://developers.circle.com/stablecoins/quickstarts/setup-usdc-trustline-stellar). Pick **XLM** to skip this step entirely.
2. Copy the generated property code. Repeat step 1 to register a second property too, if you want to try linking more than one.
3. Go to `/tenant`, link to the property with that code. You can keep linking more properties from the same dashboard afterward — nothing here needs Freighter or wallet signing, a tenant is just a name plus whichever property codes they've been given.
4. Pay with Freighter (Testnet), or use the "pay with a demo Testnet account" fallback if you don't have the extension installed — the demo fallback always pays a small fixed amount in XLM (Friendbot doesn't grant a USDC trustline), regardless of the property's configured currency.
5. Open `/profile/:propertyCode` — the payment appears within a second or two, once the backend's live Horizon stream picks it up. The Tenant Dashboard also shows `/profile/tenant/:tenantCode`, one link aggregating every property that tenant has linked.

Run backend tests with `npm run test --workspace backend`.

---

## Project Structure

```
rentproof/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── PaymentsTable.tsx        # Shared by both profile pages
│   │   ├── pages/
│   │   │   ├── TenantDashboard.tsx          # Link to properties, pay rent
│   │   │   ├── LandlordDashboard.tsx        # View properties + payments received
│   │   │   ├── RentHistoryProfile.tsx       # Shareable profile, one property
│   │   │   ├── TenantRentHistoryProfile.tsx # Shareable profile, aggregated across all
│   │   │   └── PropertySetup.tsx            # Register a property, get a code
│   │   ├── lib/
│   │   │   ├── api.ts                   # Backend fetch wrapper
│   │   │   ├── stellar.ts               # Freighter connect/sign helpers
│   │   │   ├── session.ts               # Landlord wallet session (localStorage)
│   │   │   └── tenantIdentity.ts        # Tenant identity (localStorage)
│   │   └── router.tsx
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── schema.ts                # SQLite table definitions
│   │   │   └── client.ts
│   │   ├── lib/
│   │   │   ├── stellarMessage.ts        # SEP-53 signature verification
│   │   │   └── tenantProfile.ts         # Aggregate a tenant's linked properties
│   │   ├── middleware/
│   │   │   └── requireAuth.ts           # Bearer session token -> req.landlord
│   │   ├── stellar/
│   │   │   ├── horizon.ts               # Shared Testnet Horizon client
│   │   │   ├── payments.ts              # Build/submit payment transactions
│   │   │   ├── history.ts               # Reconstruct history from Horizon
│   │   │   ├── liveIndexer.ts           # Live Horizon stream per landlord wallet
│   │   │   └── accounts.ts              # Demo-mode Testnet account helper
│   │   └── routes/
│   │       ├── auth.ts                  # Wallet-signature challenge/verify
│   │       ├── properties.ts
│   │       ├── tenants.ts
│   │       ├── payments.ts
│   │       └── profile.ts               # Public profile endpoint
└── README.md
```

---

## Roadmap

- [x] Project concept and architecture
- [x] Landing page deployed
- [x] Property registration (landlord flow)
- [x] Tenant-to-property linking via property code
- [x] Stellar payment with memo tagging (Testnet, Freighter + demo-mode fallback)
- [x] Horizon payment listener and indexer
- [x] Tenant dashboard
- [x] Public Rent History Profile page
- [x] Landlord dashboard
- [x] Multi-property tenant linking with an aggregated, cross-property Rent History Profile
- [ ] Mainnet support
- [ ] Late payment detection and flagging
- [ ] WhatsApp/SMS rent reminders
- [ ] Local-currency on-ramp integrations

---

## Contributing

Contributions are welcome — check the Issues tab on this repo for open tasks, or open a PR.

---

## License

MIT License — see [LICENSE](./LICENSE) for details.

---

*Built on [Stellar](https://stellar.org)*
