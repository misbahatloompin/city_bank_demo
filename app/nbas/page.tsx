import { prisma } from "@/lib/storage";

export default async function NbasPage() {
  const nbas = await prisma.nba.findMany({ orderBy: { id: "desc" }, take: 10 });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Next Best Actions</h2>
      <div className="space-y-4">
        {nbas.map((entry) => (
          <div key={entry.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h3 className="text-lg font-semibold">{(entry.nba as { title?: string }).title ?? "NBA"}</h3>
            <pre className="mt-2 whitespace-pre-wrap text-xs text-slate-300">
              {JSON.stringify(entry.nba, null, 2)}
            </pre>
          </div>
        ))}
        {!nbas.length && <p className="text-sm text-slate-400">No NBAs generated yet.</p>}
      </div>
    </div>
  );
}
