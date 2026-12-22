# Global B2B marketplace — implementation notes

## Included in this branch

- Multi-tenant internal marketplace search for product and service listings.
- Listing trade metadata: country, minimum order quantity (MOQ), unit, lead time and Incoterms.
- Buyer request-for-quotation (RFQ) workflow.
- Seller quotation submission and buyer-only quote comparison/decision endpoints.
- Supplier-source directory for Alibaba, Made-in-China, Global Sources and Uzbekistan Commodity Exchange (UZEX).
- Mobile-friendly marketplace search, seller listing fields, RFQ form, open RFQ inbox and quote submission.

## API

All endpoints below require an authenticated BIZNES AI session:

- `GET /api/v1/marketplace/sources` — external source directory and truthful API connection status.
- `GET /api/v1/marketplace/search?q=&kind=&country=&category=&currency=&limit=` — internal product/service search.
- `POST /api/v1/marketplace/requests` — create a buyer RFQ (owner/manager only).
- `GET /api/v1/marketplace/requests/open` — open RFQs from other businesses.
- `GET /api/v1/marketplace/requests/my` — buyer RFQs and seller quotations.
- `GET /api/v1/marketplace/requests/:id/quotes` — buyer-only quote comparison.
- `POST /api/v1/marketplace/quotes` — submit or update a seller quotation (owner/manager only).
- `POST /api/v1/marketplace/quotes/decision` — buyer accepts/rejects a quote.

## External exchange status

The four external sites are directory entries with official links only. No external API, account authorization, scraping, RFQ forwarding, order placement or payment connection is claimed. A real connector requires a platform-approved API/partner credential and a successful test sync.

## Deployment prerequisites and safety

- Render PostgreSQL must be connected to the `biznes-ai` web service as `DATABASE_URL`.
- `SESSION_SECRET` and `APP_ENCRYPTION_KEY` must be configured securely in Render; never commit secrets.
- The database is a temporary Free plan resource and currently has an expiry date; use a durable database plan before production launch.
- No payment is collected and no purchase order, contract or external RFQ is automatically sent. Human approval remains mandatory.
- Run `npm run check` before deployment. Then verify registration, login, tenant isolation, listing search, RFQ, quote comparison and mobile layout against the connected database.
