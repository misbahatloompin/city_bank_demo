import { prisma } from '../../lib/storage';
import { TrendChart, ScoreBarChart } from '../components/ScoreCharts';

export default async function DashboardPage() {
  const run = await prisma.analysisRun.findFirst({ orderBy: { createdAt: 'desc' } });
  const snapshots = run
    ? await prisma.scoreSnapshot.findMany({ where: { runId: run.id } })
    : [];

  const insights = (run?.params as { insights?: { reviews?: { weeklyTrend?: { week: string; count: number }[] } } })
    ?.insights;
  const weeklyTrend = insights?.reviews?.weeklyTrend ?? [];
  const totalVolume = weeklyTrend.reduce((sum, item) => sum + item.count, 0);
  const lastWeekVolume = weeklyTrend[weeklyTrend.length - 1]?.count ?? 0;
  const confidenceScore = Math.min(100, Math.round((totalVolume / 50) * 60 + (lastWeekVolume / 10) * 40));

  const scoreData = snapshots.map((snap) => ({
    name: `${snap.bank}-${snap.channel}`,
    pxs: snap.pxs,
    bxs: snap.bxs
  }));

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="card-header">Score Dashboard</div>
        <div className="card-body grid gap-6 md:grid-cols-3">
          {snapshots.slice(0, 3).map((snap) => (
            <div key={snap.id} className="rounded border border-slate-200 p-4">
              <div className="text-sm text-slate-500">{snap.bank}</div>
              <div className="text-2xl font-semibold">PXS {snap.pxs.toFixed(1)}</div>
              <div className="text-sm text-slate-500">BXS {snap.bxs.toFixed(1)}</div>
              <div className="text-xs text-slate-400">Churn Risk {snap.churnIndex.toFixed(1)}%</div>
            </div>
          ))}
          <div className="rounded border border-slate-200 p-4">
            <div className="text-sm text-slate-500">Confidence Indicator</div>
            <div className="text-2xl font-semibold">{confidenceScore}%</div>
            <div className="text-xs text-slate-400">Based on volume and recency</div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">PXS/BXS by Channel</div>
        <div className="card-body">
          <ScoreBarChart data={scoreData} />
        </div>
      </section>

      <section className="card">
        <div className="card-header">Weekly Volume Trend</div>
        <div className="card-body">
          <TrendChart data={weeklyTrend} />
        </div>
      </section>
    </div>
  );
}
