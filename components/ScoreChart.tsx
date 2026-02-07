"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

interface ScoreChartProps {
  data: { label: string; pxs: number; bxs: number }[];
}

export default function ScoreChart({ data }: ScoreChartProps) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <XAxis dataKey="label" stroke="#94a3b8" />
          <YAxis stroke="#94a3b8" domain={[0, 100]} />
          <Tooltip />
          <Line type="monotone" dataKey="pxs" stroke="#34d399" strokeWidth={2} />
          <Line type="monotone" dataKey="bxs" stroke="#60a5fa" strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
