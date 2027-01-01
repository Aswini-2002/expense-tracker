# Daily Expenses

Log what you spend each day, see the month at a glance, and keep the full history.
Next.js (App Router) · Postgres on Neon · Drizzle ORM · Tailwind.

## Run locally
1. Create a free Neon project and copy its connection string.
2. `copy .env.example .env.local` and fill in `DATABASE_URL`, `APP_PASSCODE`, `AUTH_SECRET`.
3. `npm install`
4. `npm run db:push`   # creates the tables in Neon
5. `npm run dev`       # http://localhost:3000

## Deploy to Vercel
1. Push this folder to a GitHub repo and import it in Vercel.
2. Add the same env vars (`DATABASE_URL`, `APP_PASSCODE`, `AUTH_SECRET`, optionally `APP_TIMEZONE`, `APP_CURRENCY`, `APP_LOCALE`).
3. Deploy. Run `npm run db:push` once against the Neon DB (from your machine) before first use.

## Features
- Quick add: amount, category chip, note, date (defaults to today in `APP_TIMEZONE`)
- Month calendar heat-map; tap a day to see/add its expenses
- Monthly budget with "safe to spend per day"
- Category breakdown, month-by-month history, CSV export
- Passcode lock (single user)
