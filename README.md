# Bank Experience Lens

Offline CX analytics copilot for banking apps and Facebook channels. Upload app-store reviews and Facebook owned/earned posts, tag them with a taxonomy, compute PXS/BXS scores, visualize insights, and generate Next Best Actions.

## Tech Stack
- Next.js 14 (App Router) + TypeScript
- Server Actions
- SQLite + Prisma
- Tailwind CSS + Recharts
- Zod

## Setup
```bash
npm install
npx prisma migrate dev
npm run dev
```

## Sample Data
```bash
npm run sample:data
```
This creates:
- `sample-tag-dictionary.json`
- `sample-target-reviews.json`
- `sample-target-facebook-owned.json`
- `sample-facebook-earned.json`

Upload them on the **Upload & Configure** page to run a quick demo.

## Notes
- Offline only (no external APIs).
- Upload JSON arrays or CSV files; extra CSV columns are stored in `raw_metadata`.
