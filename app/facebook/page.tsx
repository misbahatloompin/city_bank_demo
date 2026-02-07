import { prisma } from "@/lib/storage";

export default async function FacebookPage() {
  const items = await prisma.item.findMany({
    where: { sourceSet: { in: ["target_facebook_owned", "facebook_earned"] } },
    orderBy: { timestampUtc: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold">Facebook Browser</h2>
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="grid grid-cols-6 gap-2 text-xs uppercase text-slate-400">
          <span>Bank</span>
          <span>Source</span>
          <span>Engagement</span>
          <span>Author</span>
          <span>Timestamp</span>
          <span>Text</span>
        </div>
        <div className="mt-4 space-y-3 text-sm text-slate-200">
          {items.map((item) => (
            <div key={item.id} className="grid grid-cols-6 gap-2 border-b border-slate-800 pb-2">
              <span>{item.bank}</span>
              <span>{item.sourceSet}</span>
              <span>
                {item.engagement
                  ? `${(item.engagement as { likes?: number }).likes ?? 0} likes`
                  : "—"}
              </span>
              <span>{item.authorType ?? "unknown"}</span>
              <span>{item.timestampUtc?.toISOString().slice(0, 10) ?? "-"}</span>
              <span className="truncate">{item.text}</span>
            </div>
          ))}
          {!items.length && <p className="text-sm text-slate-400">No Facebook items loaded yet.</p>}
        </div>
      </div>
    </div>
  );
}
