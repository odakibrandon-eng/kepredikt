import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function ProbChart({ data }: { data: { t: string; p: number }[] }) {
  const rows = data.map((d) => ({ t: new Date(d.t).getTime(), p: Math.round(d.p * 1000) / 10 }));
  return (
    <div className="h-48 w-full md:h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="yesFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--yes)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--yes)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="t"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(t) => new Date(t).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
          <Tooltip
            contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--foreground)" }}
            labelFormatter={(t) => new Date(t as number).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
            formatter={(v) => [`${v}%`, "YES chance"]}
          />
          <Area type="monotone" dataKey="p" stroke="var(--yes)" strokeWidth={2} fill="url(#yesFill)" isAnimationActive />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
