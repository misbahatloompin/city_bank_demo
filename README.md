# Bank Experience Lens

A runnable Next.js 14 app for ingesting app-store reviews and Facebook owned/earned posts, tagging them with a taxonomy, and computing product/brand experience scores with next-best-action recommendations.

## Tech Stack
- Next.js 14 (App Router) + TypeScript
- Server Actions
- SQLite + Prisma
- Tailwind CSS
- Recharts
- Zod

## Local Setup

```bash
npm install
npx prisma migrate dev
npm run dev
```

Open http://localhost:3000.

## Sample Data

Generate sample datasets:

```bash
npm run sample-data
```

Or use the prebuilt files in `sample-data/`:
- `tag_dictionary.json`
- `target_reviews.json`
- `competitor_reviews.json`
- `target_facebook_owned.json`
- `facebook_earned.json`

## Workflow

1. Upload a tag dictionary and datasets on the **Upload & Configure** page.
2. Run analysis to normalize and store data, tag items, compute scores, and generate Next Best Actions.
3. Explore:
   - **Reviews Browser** for ratings/reviews with manual tag overrides
   - **Facebook Browser** for owned/earned posts
   - **Score Dashboard** for PXS/BXS and trends
   - **Competitor Compare** for side-by-side scores
   - **Next Best Actions** for prioritized recommendations

## Notes
- All processing runs locally (offline mode). Connector integrations are stubs only.
- Upload supports JSON arrays or CSV with columns mapped to the canonical schema.
