"use client";

import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CEFR, stepLabel } from "@/lib/ai/bands";

export type SkillPoint = { time: number; step: number; label: string; isCheckpoint: boolean };

type DotProps = { cx?: number; cy?: number; index?: number; payload?: SkillPoint };

function Dot({ cx, cy, index, payload }: DotProps) {
  if (cx === undefined || cy === undefined || !payload) return <g key={index} />;
  return (
    <circle
      key={index}
      cx={cx}
      cy={cy}
      r={payload.isCheckpoint ? 6 : 3.5}
      fill={payload.isCheckpoint ? "var(--surface)" : "var(--accent)"}
      stroke="var(--accent)"
      strokeWidth={payload.isCheckpoint ? 3 : 0}
    />
  );
}

export function SkillChart({
  name,
  points,
  scaleChanges,
  scale = "cefr",
}: {
  name: string;
  points: SkillPoint[];
  scaleChanges: number[];
  scale?: "cefr" | "percent";
}) {
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const cefr = scale === "cefr";
  return (
    <div className="h-44" role="img" aria-label={`${name} scores over time. The latest is ${points.at(-1)?.step}.`}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 176 }}>
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
          <XAxis
            dataKey="time"
            type="number"
            domain={["dataMin - 86400000", "dataMax + 86400000"]}
            tickFormatter={(t: number) => day.format(t)}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            stroke="var(--line)"
            tickCount={4}
            minTickGap={24}
          />
          <YAxis
            domain={cefr ? [0.5, 18.5] : [0, 100]}
            ticks={cefr ? [2, 5, 8, 11, 14, 17] : [0, 25, 50, 75, 100]}
            tickFormatter={(step: number) => (cefr ? (CEFR[Math.floor((step - 1) / 3)] ?? "") : String(step))}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          {(cefr ? [3.5, 6.5, 9.5, 12.5, 15.5] : [25, 50, 75, 100]).map((y) => (
            <ReferenceLine key={y} y={y} stroke="var(--line)" />
          ))}
          {scaleChanges.map((x) => (
            <ReferenceLine key={x} x={x} stroke="var(--muted)" strokeDasharray="4 4" />
          ))}
          <Tooltip
            isAnimationActive={false}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as SkillPoint | undefined;
              if (!active || !point) return null;
              return (
                <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow">
                  <strong className="block">{cefr ? stepLabel(point.step) : `${point.step}%`}</strong>
                  {point.label}
                  {point.isCheckpoint && " (checkpoint)"}
                </div>
              );
            }}
          />
          <Line
            dataKey="step"
            type="linear"
            stroke="var(--accent)"
            strokeWidth={2}
            isAnimationActive={false}
            dot={Dot}
            activeDot={{ r: 6, fill: "var(--accent)" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
