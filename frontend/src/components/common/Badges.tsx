import React from 'react';
import { DataSource, SeverityLevel, UrgencyLevel } from '@shared/domain';

export function DataSourceBadge({ source }: { source: DataSource }) {
  if (source === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
        Live
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
      Simulated
    </span>
  );
}

const SEVERITY_STYLES: Record<SeverityLevel | UrgencyLevel, string> = {
  low: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  medium: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  moderate: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  high: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
  critical: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
};

export function SeverityBadge({ level }: { level: SeverityLevel | UrgencyLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${SEVERITY_STYLES[level]}`}
    >
      {level}
    </span>
  );
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'border-slate-500/40 bg-slate-500/15 text-slate-200',
  analyzing: 'border-sky-500/40 bg-sky-500/20 text-sky-300',
  awaiting_approval: 'border-orange-500/50 bg-orange-500/20 text-orange-200',
  pending_approval: 'border-orange-500/50 bg-orange-500/20 text-orange-200',
  approved: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  dispatched: 'border-sky-500/40 bg-sky-500/20 text-sky-200',
  in_transit: 'border-cyan-500/40 bg-cyan-500/20 text-cyan-200',
  arriving: 'border-indigo-500/40 bg-indigo-500/20 text-indigo-200',
  completed: 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300',
  delivered: 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300',
  rejected: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  available: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  assigned: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  maintenance: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  active: 'border-rose-500/40 bg-rose-500/20 text-rose-200',
  monitoring: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  contained: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  operational: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  limited: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] || 'border-slate-600 bg-slate-800 text-slate-300';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${style}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function KpiCard({
  title,
  value,
  subtitle,
  icon,
  accent = 'blue',
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'orange' | 'emerald' | 'rose';
}) {
  const accentMap = {
    blue: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
    orange: 'border-orange-500/30 bg-orange-500/10 text-orange-400',
    emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
    rose: 'border-rose-500/30 bg-rose-500/10 text-rose-400',
  };

  return (
    <div className="rounded-xl border border-navy-700 bg-navy-900/90 p-4 shadow-lg transition hover:border-sky-500/40">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-white">{value}</p>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className={`rounded-lg border p-2.5 ${accentMap[accent]}`}>{icon}</div>
      </div>
    </div>
  );
}
