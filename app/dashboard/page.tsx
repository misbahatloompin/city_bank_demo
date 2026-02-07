import ScoreChart from "@/components/ScoreChart";
import { prisma } from "@/lib/storage";

export default async function DashboardPage() {
  const scores = await prisma.scoreSnapshot.findMany({
    where: { channel: "overall" },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  const chartData = scores.map((score, idx) => ({
    label: `Run ${idx + 1}`,
    pxs: score.pxs,
    bxs: score.bxs,
  }));

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Score Dashboard</h2>
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
        <h3 className="text-sm uppercase text-slate-400">PXS/BXS Trend</h3>
        <ScoreChart data={chartData} />
      </div>
    </div>
  );
}
