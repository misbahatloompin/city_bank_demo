import { prisma } from "@/lib/storage";

export default async function ComparePage() {
  const scores = await prisma.scoreSnapshot.findMany({
    where: { channel: "overall" },
    orderBy: { createdAt: "desc" },
  });
  const byBank = new Map<string, { pxs: number; bxs: number }>();
  scores.forEach((score) => {
    if (!byBank.has(score.bank)) {
      byBank.set(score.bank, { pxs: score.pxs, bxs: score.bxs });
    }
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Competitor Compare</h2>
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="grid grid-cols-3 gap-2 text-xs uppercase text-slate-400">
          <span>Bank</span>
          <span>PXS</span>
          <span>BXS</span>
        </div>
        <div className="mt-4 space-y-3 text-sm text-slate-200">
          {Array.from(byBank.entries()).map(([bank, score]) => (
            <div key={bank} className="grid grid-cols-3 gap-2 border-b border-slate-800 pb-2">
              <span>{bank}</span>
              <span>{score.pxs.toFixed(1)}</span>
              <span>{score.bxs.toFixed(1)}</span>
            </div>
          ))}
          {!byBank.size && <p className="text-sm text-slate-400">No score snapshots yet.</p>}
        </div>
      </div>
    </div>
  );
}
