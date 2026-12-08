# Tutto3D Admin (`admin`)

Next.js 15 + TypeScript + Tailwind CSS admin dashboard to create, edit, and delete Tutto3D products via `api-tutto` (Go + Supabase PostgreSQL).

## Setup

1. Copy `.env.example` to `.env.local`:
   ```bash
   NEXT_PUBLIC_API_URL=http://localhost:8080
   NEXT_PUBLIC_STOREFRONT_URL=http://localhost:3000
   ```
2. Install dependencies and run locally on port `3001`:
   ```bash
   npm install
   npm run dev
   ```
3. Open `http://localhost:3001` and log in using the `ADMIN_API_KEY` configured in `api-tutto`.

## Production Deploy

Deploy to Vercel or Render as a Next.js web service, setting:
- `NEXT_PUBLIC_API_URL` = your Render `api-tutto` URL (e.g. `https://api-tutto.onrender.com`)
- `NEXT_PUBLIC_STOREFRONT_URL` = your `lumina3D` URL (so relative `/images/...` product images preview in the admin table/editor)

Make sure the Admin domain is listed in `ALLOWED_ORIGINS` on `api-tutto`.
