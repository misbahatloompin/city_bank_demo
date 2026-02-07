import { prisma } from '../../lib/storage';

export default async function ComparePage() {
  const run = await prisma.analysisRun.findFirst({ orderBy: { createdAt: 'desc' } });
  const snapshots = run
    ? await prisma.scoreSnapshot.findMany({ where: { runId: run.id } })
    : [];
  const grouped = snapshots.reduce<Record<string, typeof snapshots>>((acc, snap) => {
    acc[snap.bank] = acc[snap.bank] ?? [];
    acc[snap.bank].push(snap);
    return acc;
  }, {});
  const targetBank = run?.targetBank;
  const targetSnapshot = targetBank ? grouped[targetBank]?.[0] : undefined;
  const targetDiagnostics = targetSnapshot?.diagnostics as any;

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="card-header">Competitor Compare</div>
        <div className="card-body space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {Object.entries(grouped).map(([bank, bankSnaps]) => (
              <div key={bank} className="rounded border border-slate-200 p-4">
                <h3 className="text-lg font-semibold">{bank}</h3>
                {bankSnaps.map((snap) => (
                  <div key={snap.id} className="mt-2 text-sm text-slate-600">
                    {snap.channel}: PXS {snap.pxs.toFixed(1)} / BXS {snap.bxs.toFixed(1)}
                  </div>
                ))}
              </div>
            ))}
          </div>
          {targetDiagnostics && (
            <div className="rounded border border-slate-200 p-4">
              <h4 className="text-sm font-semibold">Gap Drivers (Target)</h4>
              <div className="text-xs text-slate-500">Top negative product tags impacting the target bank.</div>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {(targetDiagnostics.top_negative_product_tags ?? []).map((item: any) => (
                  <li key={item.tagId}>
                    {item.tagId} (impact {item.impact?.toFixed?.(2) ?? item.impact})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
