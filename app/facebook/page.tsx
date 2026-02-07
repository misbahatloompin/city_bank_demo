import { prisma } from '../../lib/storage';

const needsResponse = (tags: string[], sentiment?: string) =>
  (tags.includes('SB4.1') || tags.includes('SB4.2')) && sentiment === 'negative';

export default async function FacebookPage({
  searchParams
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const activeTab = (searchParams.tab as string) ?? 'owned';
  const sourceSet = activeTab === 'earned' ? 'facebook_earned' : 'target_facebook_owned';
  const items = await prisma.item.findMany({
    where: { sourceSet },
    include: { tags: true },
    orderBy: { createdAt: 'desc' },
    take: 50
  });

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="card-header">Facebook Browser</div>
        <div className="card-body space-y-4">
          <div className="flex gap-3">
            <a
              href="/facebook?tab=owned"
              className={`rounded px-3 py-1 text-sm ${activeTab === 'owned' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Owned
            </a>
            <a
              href="/facebook?tab=earned"
              className={`rounded px-3 py-1 text-sm ${activeTab === 'earned' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              Earned
            </a>
          </div>

          <div className="space-y-4">
            {items.map((item) => {
              const tagIds = item.tags.map((tag) => tag.tagId);
              const sentiment = (item.rawMetadata as Record<string, any> | null)?.sentiment as string | undefined;
              const responseNeeded = needsResponse(tagIds, sentiment);
              return (
                <div key={item.id} className="rounded border border-slate-200 p-4">
                  <div className="flex items-center justify-between text-sm text-slate-500">
                    <span>{item.bank}</span>
                    <span>{item.timestampUtc?.toISOString().slice(0, 10) ?? 'unknown'}</span>
                  </div>
                  <p className="mt-2 text-sm">{item.text}</p>
                  {item.permalink && (
                    <a className="mt-1 inline-block text-xs text-brand-600" href={item.permalink}>
                      View permalink
                    </a>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {item.tags.map((tag) => (
                      <span key={tag.id} className="badge bg-slate-100 text-slate-700">
                        {tag.tagId}
                      </span>
                    ))}
                    {responseNeeded && <span className="badge bg-rose-100 text-rose-700">Needs response</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
