"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function PipelineFunnelChart({
  data,
}: {
  data: { stage: string; count: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E8E4DC" vertical={false} />
        <XAxis dataKey="stage" tick={{ fontSize: 11, fill: "#0A111B99" }} axisLine={{ stroke: "#E8E4DC" }} />
        <YAxis tick={{ fontSize: 11, fill: "#0A111B99" }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip
          contentStyle={{ fontSize: 12, border: "1px solid #E8E4DC", background: "#F7F4EE" }}
          cursor={{ fill: "#F7F4EE" }}
        />
        <Bar dataKey="count" fill="#C85A32" radius={[0, 0, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  );
}
