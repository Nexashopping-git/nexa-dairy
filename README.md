# NexaShopping Diary portal

React + Vite portal for existing active customers and distributors. It uses the diary-only, existing-account OTP API. Customers can complete their profile and verify their email; diary entries remain view-only here. There is no signup, entry creation, approval, or payment flow here.

## Local development

1. Copy `.env.example` to `.env.local` and set `VITE_API_URL` to the API origin.
2. Run `npm install` and `npm run dev`.
3. The API must allow the local Vite origin in CORS.

Run `npm test` and `npm run build` before deploying.

## Hosting

Deploy the `dist/` output for `dairy.nexashopping.in`. Set `VITE_API_URL=https://api.nexashopping.in` at **build time**. Add `https://dairy.nexashopping.in` to the API CORS origins.

For Cloudflare Workers Builds, connect the repository's `main` branch, set the build command to `npm run build` and the deploy command to `npx wrangler deploy`. Set `VITE_API_URL=https://api.nexashopping.in` as a **build variable**. `wrangler.jsonc` publishes `dist/` as static assets with an SPA fallback. Test the `workers.dev` URL and attach `dairy.nexashopping.in` as a Worker Custom Domain. The API, database, and OTP service continue to run on the existing backend.

The portal stores the bearer token in tab-scoped `sessionStorage` and validates it through `/api/v1/auth/me` on reload. API authorization remains authoritative. Never put tokens or OTP values in analytics or logs.
