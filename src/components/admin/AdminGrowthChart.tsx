"use client";

import { useEffect, useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";

export interface GrowthPoint { date: string; label: string; users: number; transactions: number; }

export function AdminGrowthChart({ data }: { data: GrowthPoint[] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return <div className="h-72 w-full animate-pulse rounded-2xl bg-[#09090f]" />;
  return (
    <div className="h-72 w-full min-w-0" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="usersGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ec4899" stopOpacity={0.5} /><stop offset="95%" stopColor="#ec4899" stopOpacity={0} /></linearGradient>
            <linearGradient id="txGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22d3ee" stopOpacity={0.45} /><stop offset="95%" stopColor="#22d3ee" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e2235" />
          <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
          <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
          <Tooltip contentStyle={{ backgroundColor: "#121423", borderColor: "rgba(255,255,255,0.12)", borderRadius: "12px", color: "#fff", fontSize: "12px" }} />
          <Area type="monotone" dataKey="users" name="مستخدمون جدد" stroke="#ec4899" strokeWidth={2} fillOpacity={1} fill="url(#usersGrad)" />
          <Area type="monotone" dataKey="transactions" name="المعاملات المالية" stroke="#22d3ee" strokeWidth={2} fillOpacity={1} fill="url(#txGrad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
