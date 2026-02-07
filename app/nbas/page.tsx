import { prisma } from '../../lib/storage';

export default async function NbasPage({
  searchParams
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const run = await prisma.analysisRun.findFirst({ orderBy: { createdAt: 'desc' } });
  const actions = run ? await prisma.nba.findMany({ where: { runId: run.id } }) : [];
  const objective = searchParams.objective as string | undefined;
  const filtered = objective
    ? actions.filter((action) => (action.nba as any).objective?.includes(objective))
    : actions;

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="card-header">Next Best Actions</div>
        <div className="card-body space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <a href="/api/nbas" className="inline-flex w-fit rounded bg-slate-900 px-3 py-2 text-sm text-white">
              Export to CSV
            </a>
            <form className="flex gap-2">
              <select name="objective" className="rounded border px-3 py-2 text-sm">
                <option value="">All objectives</option>
                <option value="reduce churn">Reduce churn</option>
                <option value="acquire customers">Acquire customers</option>
                <option value="improve brand">Improve brand</option>
                <option value="improve onboarding">Improve onboarding</option>
              </select>
              <button className="rounded bg-brand-600 px-3 py-2 text-sm text-white">Filter</button>
            </form>
          </div>
          <div className="space-y-4">
            {filtered.map((action) => {
              const data = action.nba as Record<string, any>;
              return (
                <div key={action.id} className="rounded border border-slate-200 p-4">
                  <h3 className="text-lg font-semibold">{data.title}</h3>
                  <div className="text-sm text-slate-600">Objective: {data.objective?.join(', ')}</div>
                  <div className="mt-2 text-sm">Primary tags: {data.primary_tags?.join(', ')}</div>
                  <ul className="mt-2 list-disc pl-5 text-sm">
                    {(data.recommended_actions ?? []).map((item: string) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <div className="mt-2 text-xs text-slate-500">Score: {data.score?.toFixed?.(1) ?? data.score}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
