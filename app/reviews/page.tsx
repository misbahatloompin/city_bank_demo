import { prisma } from '../../lib/storage';
import { overrideTag } from '../actions';

const buildFilters = (searchParams: Record<string, string | string[] | undefined>) => {
  const filters: Record<string, unknown> = { sourceSet: { in: ['target_reviews', 'competitor_reviews'] } };
  if (searchParams.bank) filters.bank = searchParams.bank;
  if (searchParams.rating) {
    const rating = Number(searchParams.rating);
    if (!Number.isNaN(rating)) {
      filters.rating = { gte: rating };
    }
  }
  return filters;
};

export default async function ReviewsPage({
  searchParams
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const filters = buildFilters(searchParams);
  const items = await prisma.item.findMany({
    where: filters,
    include: { tags: true },
    orderBy: { createdAt: 'desc' },
    take: 50
  });

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="card-header">Reviews Browser</div>
        <div className="card-body space-y-4">
          <form className="grid gap-3 md:grid-cols-4">
            <input name="bank" placeholder="Bank" className="rounded border px-3 py-2" />
            <input name="rating" placeholder="Rating" className="rounded border px-3 py-2" />
            <button className="rounded bg-slate-900 px-3 py-2 text-white">Filter</button>
          </form>
          <div className="space-y-4">
            {items.map((item) => (
              <div key={item.id} className="rounded border border-slate-200 p-4">
                {(() => {
                  const metadata = item.rawMetadata as Record<string, any> | null;
                  return metadata ? (
                    <div className="mb-2 flex flex-wrap gap-2 text-xs text-slate-500">
                      <span className="badge bg-emerald-50 text-emerald-700">Sentiment: {metadata.sentiment}</span>
                      <span className="badge bg-amber-50 text-amber-700">Severity: {metadata.severity}</span>
                      <span className="badge bg-sky-50 text-sky-700">Journey: {metadata.journey_stage}</span>
                      <span className="badge bg-violet-50 text-violet-700">Intent: {metadata.intent}</span>
                    </div>
                  ) : null;
                })()}
                <div className="flex items-center justify-between text-sm text-slate-500">
                  <span>{item.bank}</span>
                  <span>{item.timestampUtc?.toISOString().slice(0, 10) ?? 'unknown'}</span>
                </div>
                <p className="mt-2 text-sm">{item.text}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {item.tags.map((tag) => (
                    <span key={tag.id} className="badge bg-slate-100 text-slate-700">
                      {tag.tagId} ({tag.role})
                    </span>
                  ))}
                </div>
                <form action={overrideTag} className="mt-3 flex gap-2">
                  <input type="hidden" name="itemId" value={item.id} />
                  <input name="primaryTag" placeholder="Override primary tag" className="rounded border px-3 py-2 text-sm" />
                  <button className="rounded bg-brand-600 px-3 py-2 text-sm text-white">Override</button>
                </form>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
