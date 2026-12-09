import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CommandCenterState,
  SUPPLY_CATEGORIES,
  totalSupplyUnits,
} from '@shared/domain';
import { DataSourceBadge, KpiCard } from '../common/Badges';
import { BarChart3, CheckCircle2, Clock, PackageCheck } from 'lucide-react';

export function AnalyticsPanel({ state }: { state: CommandCenterState }) {
  const completedDeliveries = state.deliveries.filter((d) => d.status === 'delivered');
  const completionRate =
    state.requests.length > 0
      ? Math.round((state.requests.filter((r) => r.status === 'completed').length / state.requests.length) * 100)
      : 0;

  const avgResponseMin =
    completedDeliveries.length > 0
      ? Math.round(
          completedDeliveries.reduce(
            (sum, d) => sum + (d.responseMinutes ?? d.route.estimatedMinutes),
            0
          ) / completedDeliveries.length
        )
      : 0;

  const totalDistributedUnits = completedDeliveries.reduce(
    (sum, d) => sum + totalSupplyUnits(d.supplies),
    0
  );

  const supplyChartData = SUPPLY_CATEGORIES.map(({ key, shortLabel }) => ({
    category: shortLabel,
    Available: state.warehouses.reduce((s, w) => s + w.available[key], 0),
    Distributed: completedDeliveries.reduce((s, d) => s + d.supplies[key], 0),
  }));

  const urgencyCounts = (['critical', 'high', 'medium', 'low'] as const).map((level) => ({
    urgency: level.toUpperCase(),
    Total: state.requests.filter((r) => r.urgency === level).length,
    Completed: state.requests.filter((r) => r.urgency === level && r.status === 'completed').length,
  }));

  const warehouseChartData = state.warehouses.map((w) => ({
    warehouse: w.name.split(' ').slice(0, 2).join(' '),
    Available: totalSupplyUnits(w.available),
    Reserved: totalSupplyUnits(w.reserved),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-700 bg-navy-900/90 p-4">
        <div>
          <h2 className="text-base font-bold text-white">Relief Operations Analytics</h2>
          <p className="text-xs text-slate-400">
            Real-time breakdown of emergency request fulfillment, distributed supplies, and simulated response performance.
          </p>
        </div>
        <DataSourceBadge source="simulated" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Request Completion Rate"
          value={`${completionRate}%`}
          subtitle={`${state.requests.filter((r) => r.status === 'completed').length} of ${state.requests.length} requests`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
        />
        <KpiCard
          title="Supplies Distributed"
          value={totalDistributedUnits.toLocaleString()}
          subtitle="Confirmed delivered units"
          icon={<PackageCheck className="h-5 w-5" />}
          accent="blue"
        />
        <KpiCard
          title="Avg Response Time"
          value={avgResponseMin > 0 ? `${avgResponseMin} min` : 'N/A'}
          subtitle="Simulated convoy transit time"
          icon={<Clock className="h-5 w-5" />}
          accent="orange"
        />
        <KpiCard
          title="AI Swarm Runs"
          value={state.agentRuns.length}
          subtitle={`${state.orders.filter((o) => o.humanApproval.status === 'approved').length} human-approved orders`}
          icon={<BarChart3 className="h-5 w-5" />}
          accent="blue"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-navy-700 bg-navy-900/90 p-5">
          <h3 className="mb-4 text-sm font-bold text-white">
            Available vs. Distributed Supplies by Category
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={supplyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3358" />
                <XAxis dataKey="category" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0a1324',
                    borderColor: '#1e3358',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Available" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Distributed" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-navy-700 bg-navy-900/90 p-5">
          <h3 className="mb-4 text-sm font-bold text-white">
            Emergency Requests by Urgency & Completion
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={urgencyCounts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3358" />
                <XAxis dataKey="urgency" stroke="#94a3b8" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0a1324',
                    borderColor: '#1e3358',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Total" fill="#f97316" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-navy-700 bg-navy-900/90 p-5">
        <h3 className="mb-4 text-sm font-bold text-white">
          Warehouse Stock Capacity & Active Reservations
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={warehouseChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e3358" />
              <XAxis dataKey="warehouse" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0a1324',
                  borderColor: '#1e3358',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Available" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Reserved" fill="#f97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
