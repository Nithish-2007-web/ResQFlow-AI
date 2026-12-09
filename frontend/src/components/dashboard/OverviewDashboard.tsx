import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardList,
  Flame,
  Package,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { CommandCenterState, totalSupplyUnits } from '@shared/domain';
import { DataSourceBadge, KpiCard, SeverityBadge, StatusBadge } from '../common/Badges';
import { CommandMap } from '../map/CommandMap';

export function OverviewDashboard({
  state,
  busyAction,
  onRunWorkflow,
  onAcknowledgeAlert,
  onNavigateTab,
}: {
  state: CommandCenterState;
  busyAction: string | null;
  onRunWorkflow: (requestId: string) => void;
  onAcknowledgeAlert: (alertId: string) => void;
  onNavigateTab: (tab: string) => void;
}) {
  const activeDisasters = state.disasters.filter((d) => d.status !== 'contained').length;
  const totalRequests = state.requests.length;
  const availableSupplies = state.warehouses.reduce(
    (sum, w) => sum + totalSupplyUnits(w.available),
    0
  );
  const activeVehicles = state.vehicles.filter((v) => v.status !== 'maintenance').length;
  const completedDeliveries = state.deliveries.filter((d) => d.status === 'delivered').length;
  const unackAlerts = state.alerts.filter((a) => !a.acknowledged);
  const pendingApprovalOrders = state.orders.filter((o) => o.status === 'pending_approval');

  const prioritizedRequests = [...state.requests]
    .filter((r) => r.status !== 'completed')
    .sort((a, b) => b.priorityScore - a.priorityScore);

  return (
    <div className="space-y-6">
      {pendingApprovalOrders.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-500/40 bg-orange-500/10 p-4">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 shrink-0 text-orange-400" />
            <div>
              <p className="text-sm font-bold text-orange-200">
                Human Approval Required ({pendingApprovalOrders.length} Proposed Relief Order
                {pendingApprovalOrders.length > 1 ? 's' : ''})
              </p>
              <p className="text-xs text-orange-200/80">
                AI Swarm has prepared dispatch plans. Review & authorize before supplies are reserved or vehicles leave depot.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('workflow')}
            className="rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-orange-400"
          >
            Review & Approve
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          title="Total Active Disasters"
          value={activeDisasters}
          subtitle={`${state.disasters.length} monitored zones (${state.meta.activeScenario} scenario)`}
          icon={<Flame className="h-5 w-5" />}
          accent="rose"
        />
        <KpiCard
          title="Total Emergency Requests"
          value={totalRequests}
          subtitle={`${state.requests.filter((r) => r.status === 'pending').length} awaiting AI triage`}
          icon={<ClipboardList className="h-5 w-5" />}
          accent="orange"
        />
        <KpiCard
          title="Available Relief Supplies"
          value={availableSupplies.toLocaleString()}
          subtitle={`Across ${state.warehouses.length} regional warehouses`}
          icon={<Package className="h-5 w-5" />}
          accent="blue"
        />
        <KpiCard
          title="Active Delivery Vehicles"
          value={activeVehicles}
          subtitle={`${state.vehicles.filter((v) => v.status === 'in_transit').length} currently in transit`}
          icon={<Truck className="h-5 w-5" />}
          accent="emerald"
        />
        <KpiCard
          title="Completed Deliveries"
          value={completedDeliveries}
          subtitle={`${state.deliveries.filter((d) => d.status !== 'delivered').length} active dispatches`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
        />
        <KpiCard
          title="Critical Alerts"
          value={unackAlerts.length}
          subtitle={`${state.alerts.length} total alerts logged`}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="rose"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <CommandMap
            disasters={state.disasters}
            warehouses={state.warehouses}
            vehicles={state.vehicles}
            requests={state.requests}
            orders={state.orders}
            deliveries={state.deliveries}
          />
        </div>

        <div className="flex flex-col rounded-xl border border-navy-700 bg-navy-900/90">
          <div className="flex items-center justify-between border-b border-navy-700 px-4 py-3">
            <h2 className="text-sm font-bold text-white">Critical Alerts Feed</h2>
            <DataSourceBadge source="simulated" />
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 max-h-[420px]">
            {state.alerts.length === 0 ? (
              <p className="text-xs text-slate-400">No alerts recorded.</p>
            ) : (
              state.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`rounded-lg border p-3 ${
                    alert.acknowledged
                      ? 'border-navy-700 bg-navy-950/60 opacity-65'
                      : alert.severity === 'critical'
                      ? 'border-rose-500/40 bg-rose-500/10'
                      : 'border-amber-500/40 bg-amber-500/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <SeverityBadge level={alert.severity === 'critical' ? 'critical' : 'high'} />
                    {!alert.acknowledged && (
                      <button
                        type="button"
                        disabled={busyAction === `alert-${alert.id}`}
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="rounded border border-slate-600 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-navy-800 disabled:opacity-50"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs font-bold text-white">{alert.title}</p>
                  <p className="mt-1 text-xs text-slate-300">{alert.message}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">{alert.source}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-navy-700 bg-navy-900/90 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Prioritized Relief Queue</h2>
            <p className="text-xs text-slate-400">
              Automatically ranked by urgency, affected population, and disaster severity.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('requests')}
            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
          >
            + Create Request
          </button>
        </div>

        {prioritizedRequests.length === 0 ? (
          <p className="text-sm text-slate-400">
            All requests in this scenario are completed. Create a new emergency request or switch scenarios.
          </p>
        ) : (
          <div className="space-y-3">
            {prioritizedRequests.map((req) => {
              const runningThis = busyAction === `workflow-${req.id}`;
              return (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-navy-700 bg-navy-950/70 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-xs font-bold text-sky-300">
                        Priority {req.priorityScore}/100
                      </span>
                      <SeverityBadge level={req.urgency} />
                      <StatusBadge status={req.status} />
                    </div>
                    <h3 className="text-sm font-semibold text-white">{req.title}</h3>
                    <p className="text-xs text-slate-400">
                      {req.location.label} • {req.peopleAffected.toLocaleString()} affected • Total{' '}
                      {totalSupplyUnits(req.requiredSupplies)} units requested
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {req.status === 'pending' || req.status === 'rejected' ? (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => onRunWorkflow(req.id)}
                        className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
                      >
                        <Bot className="h-4 w-4" />
                        {runningThis ? 'Running 4 Agents...' : 'Run AI Swarm'}
                      </button>
                    ) : req.status === 'awaiting_approval' ? (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('workflow')}
                        className="rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-orange-400"
                      >
                        Approve Dispatch
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('deliveries')}
                        className="rounded-lg border border-navy-700 bg-navy-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-navy-700"
                      >
                        Track Delivery
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
