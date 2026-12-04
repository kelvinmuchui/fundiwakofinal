'use client';

import React, { useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';

interface MonthlyPoint {
  label: string;
  jobs: number;
  bookings: number;
  users: number;
}

interface CategoryItem {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

interface LocationItem {
  city: string;
  percentage: number;
  count: number;
  x: number;
  y: number;
  color: string;
}

export interface InstitutionStudentPoint {
  institution: string;
  count: number;
}

export function KpiSparkline({ color, id }: { color: string; id: string }) {
  return (
    <svg
      viewBox="0 0 100 36"
      className="h-9 w-24 opacity-75"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path
        d="M2 30 C16 28, 22 18, 34 21 C46 24, 52 12, 66 15 C78 17, 86 6, 98 4 L98 36 L2 36 Z"
        fill={`url(#spark-${id})`}
      />
      <path
        d="M2 30 C16 28, 22 18, 34 21 C46 24, 52 12, 66 15 C78 17, 86 6, 98 4"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function PlatformOverviewChart({
  data,
  range,
  onRangeChange,
}: {
  data: MonthlyPoint[];
  range: '6m' | '12m';
  onRangeChange: (next: '6m' | '12m') => void;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 520;
  const height = 215;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = useMemo(() => {
    const peak = Math.max(
      4,
      ...data.flatMap((d) => [d.jobs, d.bookings, d.users])
    );
    return Math.ceil(peak / 4) * 4;
  }, [data]);

  const getCoords = (values: number[]) =>
    values.map((val, idx) => {
      const x =
        data.length <= 1
          ? padLeft + chartW / 2
          : padLeft + (idx / (data.length - 1)) * chartW;
      const y = padTop + chartH - (val / maxVal) * chartH;
      return { x, y };
    });

  const jobsPts = getCoords(data.map((d) => d.jobs));
  const bookingsPts = getCoords(data.map((d) => d.bookings));
  const usersPts = getCoords(data.map((d) => d.users));

  const jobsPath = buildSmoothPath(jobsPts);
  const bookingsPath = buildSmoothPath(bookingsPts);
  const usersPath = buildSmoothPath(usersPts);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    value: Math.round(maxVal * ratio),
    y: padTop + chartH - ratio * chartH,
  }));

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-[#0b1c30]">Platform Overview</h3>
        <select
          value={range}
          onChange={(e) => onRangeChange(e.target.value as '6m' | '12m')}
          aria-label="Select chart timeframe"
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 outline-none focus:border-[#F97316]"
        >
          <option value="6m">Last 6 Months</option>
          <option value="12m">Last 12 Months</option>
        </select>
      </div>

      <div className="mb-2 flex flex-wrap items-center justify-end gap-4 text-xs font-medium text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#1E3A5F]" />
          Jobs
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" />
          Bookings
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" />
          Users
        </span>
      </div>

      <div className="relative mt-auto w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
          <defs>
            <linearGradient id="area-orange" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F97316" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#F97316" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="area-teal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#14B8A6" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-medium"
              >
                {tick.value}
              </text>
            </g>
          ))}

          {bookingsPts.length > 1 && (
            <path
              d={`${bookingsPath} L ${bookingsPts[bookingsPts.length - 1].x} ${padTop + chartH} L ${bookingsPts[0].x} ${padTop + chartH} Z`}
              fill="url(#area-teal)"
            />
          )}
          {jobsPts.length > 1 && (
            <path
              d={`${jobsPath} L ${jobsPts[jobsPts.length - 1].x} ${padTop + chartH} L ${jobsPts[0].x} ${padTop + chartH} Z`}
              fill="url(#area-orange)"
            />
          )}

          <path d={usersPath} fill="none" stroke="#F97316" strokeWidth="2.4" strokeLinecap="round" />
          <path d={bookingsPath} fill="none" stroke="#14B8A6" strokeWidth="2.4" strokeLinecap="round" />
          <path d={jobsPath} fill="none" stroke="#1E3A5F" strokeWidth="2.6" strokeLinecap="round" />

          {data.map((point, idx) => {
            const x = jobsPts[idx]?.x ?? padLeft;
            return (
              <g
                key={point.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x - 18}
                  y={padTop}
                  width={36}
                  height={chartH + 22}
                  fill="transparent"
                />
                {hoveredIdx === idx && (
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + chartH}
                    stroke="#CBD5E1"
                    strokeDasharray="3 3"
                  />
                )}
                <circle
                  cx={jobsPts[idx].x}
                  cy={jobsPts[idx].y}
                  r={hoveredIdx === idx ? 5 : 3.5}
                  fill="#ffffff"
                  stroke="#1E3A5F"
                  strokeWidth="2.2"
                />
                <circle
                  cx={bookingsPts[idx].x}
                  cy={bookingsPts[idx].y}
                  r={hoveredIdx === idx ? 5 : 3.5}
                  fill="#ffffff"
                  stroke="#14B8A6"
                  strokeWidth="2.2"
                />
                <circle
                  cx={usersPts[idx].x}
                  cy={usersPts[idx].y}
                  r={hoveredIdx === idx ? 5 : 3.5}
                  fill="#ffffff"
                  stroke="#F97316"
                  strokeWidth="2.2"
                />
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-medium"
                >
                  {point.label}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="pointer-events-none absolute right-2 top-1 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
            <p className="font-bold text-[#0b1c30]">{data[hoveredIdx].label}</p>
            <p className="text-[#1E3A5F]">Jobs: {data[hoveredIdx].jobs}</p>
            <p className="text-[#0D9488]">Bookings: {data[hoveredIdx].bookings}</p>
            <p className="text-[#EA580C]">Users: {data[hoveredIdx].users}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function InstitutionStudentChart({
  data,
  selectedInstitution,
  onSelectInstitution,
}: {
  data: InstitutionStudentPoint[];
  selectedInstitution: string;
  onSelectInstitution: (institution: string) => void;
}) {
  const maxCount = Math.max(1, ...data.map((item) => item.count));

  return (
    <section
      aria-labelledby="institution-student-chart-title"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
    >
      <div className="mb-4">
        <h3 id="institution-student-chart-title" className="text-base font-bold text-[#0b1c30]">
          Students by TVET institution
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Unique internship applicants, counted by email. Select a bar to filter the applicant list.
        </p>
      </div>

      {data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
          No student applications with an institution have been submitted yet.
        </p>
      ) : (
        <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
          {data.map(({ institution, count }) => {
            const isSelected = selectedInstitution.toLocaleLowerCase() === institution.toLocaleLowerCase();
            return (
              <button
                key={institution}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectInstitution(isSelected ? '' : institution)}
                className={`w-full rounded-lg p-2 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-[#F97316] ${
                  isSelected ? 'bg-orange-50' : 'hover:bg-slate-50'
                }`}
              >
                <span className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-slate-700">{institution}</span>
                  <span className="shrink-0 font-bold tabular-nums text-[#0b1c30]">{count}</span>
                </span>
                <span className="block h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className="block h-full rounded-full bg-[#F97316] transition-[width]"
                    style={{ width: `${(count / maxCount) * 100}%` }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ServiceCategoriesDonut({
  categories,
  totalLabel,
  totalValue,
}: {
  categories: CategoryItem[];
  totalLabel: string;
  totalValue: number;
}) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const segments = useMemo(() => {
    const totalCount = categories.reduce((sum, c) => sum + c.count, 0) || 1;
    return categories.reduce<
      Array<CategoryItem & { dashLength: number; gap: number; offset: number; endFraction: number }>
    >((acc, cat) => {
      const prevEnd = acc.length > 0 ? acc[acc.length - 1].endFraction : 0;
      const fraction = cat.count / totalCount;
      const dashLength = fraction * circumference;
      const gap = circumference - dashLength;
      const offset = -prevEnd * circumference;
      acc.push({ ...cat, dashLength, gap, offset, endFraction: prevEnd + fraction });
      return acc;
    }, []);
  }, [categories, circumference]);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-base font-bold text-[#0b1c30]">Service Categories</h3>

      <div className="my-auto flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth="18"
            />
            {segments.map((seg) => (
              <circle
                key={seg.name}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="18"
                strokeDasharray={`${Math.max(seg.dashLength - 2, 0)} ${seg.gap + 2}`}
                strokeDashoffset={seg.offset}
                strokeLinecap="butt"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-extrabold text-[#0b1c30]">{totalValue}</span>
            <span className="text-[11px] font-medium text-slate-500">{totalLabel}</span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-2.5">
          {categories.map((cat) => (
            <div key={cat.name} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="truncate font-medium text-slate-700">{cat.name}</span>
              </div>
              <span className="ml-2 font-bold text-[#0b1c30]">{cat.percentage}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function KenyaMapCard({ locations }: { locations: LocationItem[] }) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-base font-bold text-[#0b1c30]">Kenya Map</h3>

      <div className="my-auto flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative flex h-44 w-40 shrink-0 items-center justify-center rounded-xl bg-[#F8FAFC] p-2">
          <svg viewBox="0 0 180 200" className="h-full w-full" aria-label="Kenya regional activity map">
            {/* Stylized Kenya silhouette */}
            <path
              d="M68 14 L98 18 L128 38 L152 54 L148 92 L162 118 L138 158 L114 186 L92 172 L52 146 L34 114 L24 84 L38 48 L52 24 Z"
              fill="#E5EEFF"
              stroke="#CBD5E1"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Subtle region dividers */}
            <path
              d="M52 72 L138 78 M76 28 L86 154 M44 116 L142 122"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
            {locations.map((loc) => (
              <g key={loc.city} transform={`translate(${loc.x}, ${loc.y})`}>
                <circle r="10" fill={loc.color} fillOpacity="0.18" />
                <circle r="5.5" fill={loc.color} stroke="#ffffff" strokeWidth="1.8" />
              </g>
            ))}
          </svg>
        </div>

        <div className="w-full flex-1 space-y-2.5">
          {locations.map((loc) => (
            <div key={loc.city} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin
                  size={13}
                  className="shrink-0"
                  style={{ color: loc.color }}
                />
                <span className="truncate font-medium text-slate-700">{loc.city}</span>
              </div>
              <span className="ml-2 font-bold text-[#0b1c30]">{loc.percentage}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
