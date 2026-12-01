"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function TopCustomersChart({ data }: { data: { name: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E8E4DC" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11, fill: "#0A111B99" }} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="name"
          tick={{ fontSize: 11, fill: "#0A111B" }}
          axisLine={false}
          tickLine={false}
          width={140}
        />
        <Tooltip contentStyle={{ fontSize: 12, border: "1px solid #E8E4DC", background: "#F7F4EE" }} cursor={{ fill: "#F7F4EE" }} />
        <Bar dataKey="count" fill="#E4572E" radius={[0, 0, 0, 0]} maxBarSize={20} />
      </BarChart>
    </ResponsiveContainer>
  );
}
