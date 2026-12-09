import { useState } from 'react';
import {
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  CommandCenterState,
  ReliefOrder,
  SUPPLY_CATEGORIES,
  hasEnoughInventory,
  totalSupplyUnits,
} from '@shared/domain';
import { DataSourceBadge, StatusBadge } from '../common/Badges';

const WORKFLOW_STAGES = [
  '1. Receive Request',
  '2. Analyze Priority',
  '3. Check Supplies',
  '4. Select Warehouse',
  '5. Match Vehicle',
  '6. Compute Route',
  '7. Proposed Order',
  '8. Human Approval Gate',
  '9. Track Delivery',
  '10. Complete Request',
];

function OrderApprovalCard({
  order,
  state,
  busyAction,
  onDecision,
}: {
  order: ReliefOrder;
  state: CommandCenterState;
  busyAction: string | null;
  onDecision: (payload: {
    orderId: string;
    decision: 'approved' | 'rejected';
    reviewedBy: string;
    comment?: string;
    vehicleIdOverride?: string;
    warehouseIdOverride?: string;
  }) => Promise<unknown>;
}) {
  const request = state.requests.find((r) => r.id === order.requestId);
  const [reviewedBy, setReviewedBy] = useState('Duty Commander Alex');
  const [comment, setComment] = useState('');
  const [warehouseId, setWarehouseId] = useState(order.warehouseId);
  const [vehicleId, setVehicleId] = useState(order.vehicleId);
  const [localError, setLocalError] = useState<string | null>(null);

  const selectedWarehouse = state.warehouses.find((w) => w.id === warehouseId);
  const selectedVehicle = state.vehicles.find((v) => v.id === vehicleId);
  const stockCheck = selectedWarehouse
    ? hasEnoughInventory(selectedWarehouse.available, order.allocatedSupplies)
    : { ok: false, deficits: {} };
  const payloadUnits = totalSupplyUnits(order.allocatedSupplies);
  const capacityOk = selectedVehicle ? selectedVehicle.capacityUnits >= payloadUnits : false;

  const isPending = order.status === 'pending_approval';
  const isBusy = busyAction === `decision-${order.id}`;

  const handleAction = async (decision: 'approved' | 'rejected') => {
    setLocalError(null);
    if (reviewedBy.trim().length < 2) {
      setLocalError('Please enter your commander/reviewer name before signing off.');
      return;
    }
    await onDecision({
      orderId: order.id,
      decision,
      reviewedBy: reviewedBy.trim(),
      comment: comment.trim() || undefined,
      warehouseIdOverride: warehouseId !== order.warehouseId ? warehouseId : undefined,
      vehicleIdOverride: vehicleId !== order.vehicleId ? vehicleId : undefined,
    });
  };

  return (
    <div
      className={`rounded-xl border p-5 shadow-lg ${
        isPending
          ? 'border-orange-500/50 bg-navy-900'
          : 'border-navy-700 bg-navy-900/70'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} />
            <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-xs font-bold text-sky-300">
              Priority {order.priorityScore}/100
            </span>
            <DataSourceBadge source={order.dataSource} />
          </div>
          <h3 className="mt-2 text-base font-bold text-white">
            {request?.title || `Order ${order.id}`}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Destination: {order.route.to.label} • Route: {order.route.distanceKm} km (~
            {order.route.estimatedMinutes} min simulated) • Risk: {order.route.hazardRisk.toUpperCase()}
          </p>
        </div>
        <span className="font-mono text-xs text-slate-400">ID: {order.id}</span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-navy-700 bg-navy-950/70 p-3 text-xs">
          <p className="font-semibold text-sky-300">Allocated Supplies ({payloadUnits} units)</p>
          <div className="mt-2 space-y-1">
            {SUPPLY_CATEGORIES.map(({ key, label, unit }) => (
              <div key={key} className="flex justify-between text-slate-300">
                <span>{label}</span>
                <span className="font-mono font-bold text-white">
                  {order.allocatedSupplies[key]} {unit}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-navy-700 bg-navy-950/70 p-3 text-xs space-y-2.5">
          <p className="font-semibold text-sky-300">Dispatch Resources</p>
          <div>
            <label className="block text-[11px] text-slate-400">Source Warehouse</label>
            <select
              disabled={!isPending || isBusy}
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="mt-1 w-full rounded border border-navy-700 bg-navy-900 px-2 py-1.5 text-xs text-white disabled:opacity-60"
            >
              {state.warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
            {isPending && !stockCheck.ok && (
              <p className="mt-1 text-[11px] text-rose-300">
                Insufficient stock at this warehouse for this order.
              </p>
            )}
          </div>

          <div>
            <label className="block text-[11px] text-slate-400">Assigned Vehicle</label>
            <select
              disabled={!isPending || isBusy}
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="mt-1 w-full rounded border border-navy-700 bg-navy-900 px-2 py-1.5 text-xs text-white disabled:opacity-60"
            >
              {state.vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.callSign} ({v.type}, cap {v.capacityUnits}) [{v.status}]
                </option>
              ))}
            </select>
            {isPending && !capacityOk && (
              <p className="mt-1 text-[11px] text-rose-300">
                Selected vehicle capacity is lower than {payloadUnits} units.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-navy-700 bg-navy-950/70 p-3 text-xs space-y-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-orange-300">
            <ShieldAlert className="h-4 w-4" />
            Human-in-the-Loop Authorization
          </div>

          {isPending ? (
            <>
              {localError && <p className="text-rose-300">{localError}</p>}
              <div>
                <label className="block text-[11px] text-slate-400">Commander Name</label>
                <input
                  type="text"
                  value={reviewedBy}
                  onChange={(e) => setReviewedBy(e.target.value)}
                  className="mt-1 w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">Approval Note (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Cleared via elevated bypass"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="mt-1 w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleAction('approved')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve & Dispatch
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleAction('rejected')}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-1 text-slate-300">
              <p>
                Decision: <strong className="uppercase text-white">{order.humanApproval.status}</strong>
              </p>
              <p>Reviewed by: {order.humanApproval.reviewedBy || 'N/A'}</p>
              {order.humanApproval.comment && <p>Note: {order.humanApproval.comment}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AutonomousWorkflowPanel({
  state,
  busyAction,
  onDecision,
  onNavigateTab,
}: {
  state: CommandCenterState;
  busyAction: string | null;
  onDecision: (payload: {
    orderId: string;
    decision: 'approved' | 'rejected';
    reviewedBy: string;
    comment?: string;
    vehicleIdOverride?: string;
    warehouseIdOverride?: string;
  }) => Promise<unknown>;
  onNavigateTab: (tab: string) => void;
}) {
  const pendingOrders = state.orders.filter((o) => o.status === 'pending_approval');
  const reviewedOrders = state.orders.filter((o) => o.status !== 'pending_approval');

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-navy-700 bg-navy-900/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-orange-400" />
              <h2 className="text-lg font-bold text-white">
                Autonomous Relief Workflow & Human Approval Gate
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              End-to-end pipeline from request intake to delivery completion. Real-world dispatch and inventory locking always require human sign-off.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('agents')}
            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
          >
            Inspect AI Agent Reasoning →
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {WORKFLOW_STAGES.map((label, idx) => (
            <div
              key={label}
              className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold ${
                idx === 7
                  ? 'border-orange-500/50 bg-orange-500/15 text-orange-200'
                  : 'border-navy-700 bg-navy-950/70 text-slate-300'
              }`}
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-orange-300">
          Pending Human Approval ({pendingOrders.length})
        </h3>
        {pendingOrders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-navy-700 bg-navy-900/50 p-6 text-center text-xs text-slate-400">
            No orders awaiting human approval right now. Run the 4-Agent AI Swarm on a pending request to stage a new proposed order.
          </div>
        ) : (
          pendingOrders.map((order) => (
            <OrderApprovalCard
              key={order.id}
              order={order}
              state={state}
              busyAction={busyAction}
              onDecision={onDecision}
            />
          ))
        )}
      </div>

      {reviewedOrders.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Reviewed Relief Orders ({reviewedOrders.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('deliveries')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:underline"
            >
              <Truck className="h-3.5 w-3.5" /> Open Delivery Tracking
            </button>
          </div>
          {reviewedOrders.map((order) => (
            <OrderApprovalCard
              key={order.id}
              order={order}
              state={state}
              busyAction={busyAction}
              onDecision={onDecision}
            />
          ))}
        </div>
      )}
    </div>
  );
}
