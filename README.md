# Haven Library Management (Neon PostgreSQL + Netlify)

## Requirements
- Node.js 20+ (22 LTS recommended), npm
- A Neon PostgreSQL project

## Local setup
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`) from the Neon console, plus a new `LIBRARY_ADMIN_KEY`.
3. `npm run db:setup` creates the tables and imports the sample data once (tracked in `_HavenSetup`). It never drops tables or deletes rows.
4. `npm run dev` and open http://localhost:8888. Enter the admin key in the app's admin area.

`netlify dev` reads `.env`/`.env.local`; make sure `LIBRARY_ADMIN_KEY` is set in one of them.

## Deploy to Netlify
1. `npx netlify login`
2. `npx netlify init` (or `npx netlify link` if the site already exists)
3. Set environment variables (use the **pooled** Neon URL for the site):
   - `npx netlify env:set DATABASE_URL "<pooled connection string>"`
   - `npx netlify env:set LIBRARY_ADMIN_KEY "<long random secret>"`
4. `npm run deploy` (runs `netlify deploy --prod`; publish dir is `public`, functions in `netlify/functions`).

## Security
- Never commit or share `.env`, `.env.local` or `.netlify/`. If a connection string, password or key was ever shared, rotate it in the Neon console.
