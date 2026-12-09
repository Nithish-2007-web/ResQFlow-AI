import { useState } from 'react';
import { Package, Save, ShieldCheck, Warehouse as WarehouseIcon } from 'lucide-react';
import {
  CommandCenterState,
  SUPPLY_CATEGORIES,
  SupplyQuantities,
  Warehouse,
} from '@shared/domain';
import { DataSourceBadge, StatusBadge } from '../common/Badges';

function WarehouseCard({
  warehouse,
  busyAction,
  onSaveStock,
}: {
  warehouse: Warehouse;
  busyAction: string | null;
  onSaveStock: (warehouseId: string, available: SupplyQuantities) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SupplyQuantities>(warehouse.available);
  const [error, setError] = useState<string | null>(null);

  const handleStartEdit = () => {
    setDraft({ ...warehouse.available });
    setError(null);
    setEditing(true);
  };

  const handleSave = async () => {
    for (const { key, label } of SUPPLY_CATEGORIES) {
      if (!Number.isInteger(draft[key]) || draft[key] < 0) {
        setError(`${label} must be a non-negative whole number.`);
        return;
      }
    }
    const res = await onSaveStock(warehouse.id, draft);
    if (res) setEditing(false);
  };

  return (
    <div className="rounded-xl border border-navy-700 bg-navy-900/90 p-5 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <WarehouseIcon className="h-4 w-4 text-sky-400" />
            <h3 className="text-base font-bold text-white">{warehouse.name}</h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {warehouse.location.label} ({warehouse.location.lat.toFixed(3)},{' '}
            {warehouse.location.lng.toFixed(3)})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={warehouse.status} />
          <DataSourceBadge source={warehouse.dataSource} />
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded border border-rose-500/40 bg-rose-500/15 p-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      <div className="mt-4 space-y-2.5">
        {SUPPLY_CATEGORIES.map(({ key, label, unit }) => {
          const avail = warehouse.available[key];
          const resv = warehouse.reserved[key];
          return (
            <div
              key={key}
              className="flex items-center justify-between gap-3 rounded-lg border border-navy-700 bg-navy-950/70 px-3 py-2 text-xs"
            >
              <div>
                <span className="font-semibold text-slate-200">{label}</span>
                {resv > 0 && (
                  <span className="ml-2 text-[11px] text-orange-300">
                    ({resv} reserved in transit)
                  </span>
                )}
              </div>

              {editing ? (
                <input
                  type="number"
                  min={0}
                  value={draft[key]}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      [key]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                    }))
                  }
                  aria-label={`${warehouse.name} ${label}`}
                  className="w-28 rounded border border-sky-500/50 bg-navy-900 px-2 py-1 text-right font-mono text-xs text-white focus:outline-none"
                />
              ) : (
                <span className="font-mono font-bold text-sky-300">
                  {avail.toLocaleString()} {unit}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex justify-end gap-2">
        {editing ? (
          <>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg border border-navy-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-navy-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyAction === `stock-${warehouse.id}`}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save Stock
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={handleStartEdit}
            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
          >
            Adjust / Restock Inventory
          </button>
        )}
      </div>
    </div>
  );
}

export function SupplyInventoryPanel({
  state,
  busyAction,
  onUpdateStock,
}: {
  state: CommandCenterState;
  busyAction: string | null;
  onUpdateStock: (warehouseId: string, available: SupplyQuantities) => Promise<unknown>;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
          <p className="text-xs text-emerald-100">
            <strong>Over-Allocation Guardrail Active:</strong> Both the Supply Management Agent and atomic server-side dispatch transactions prevent assigning more supplies than are available in any warehouse.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {SUPPLY_CATEGORIES.map(({ key, label, unit }) => {
          const totalAvail = state.warehouses.reduce((s, w) => s + w.available[key], 0);
          const totalReserved = state.warehouses.reduce((s, w) => s + w.reserved[key], 0);
          return (
            <div
              key={key}
              className="rounded-xl border border-navy-700 bg-navy-900/90 p-4"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <Package className="h-4 w-4 text-sky-400" />
                {label}
              </div>
              <p className="mt-2 text-xl font-bold text-white">
                {totalAvail.toLocaleString()} <span className="text-xs font-normal text-slate-400">{unit}</span>
              </p>
              <p className="mt-1 text-[11px] text-orange-300">
                {totalReserved.toLocaleString()} reserved in transit
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {state.warehouses.map((wh) => (
          <WarehouseCard
            key={wh.id}
            warehouse={wh}
            busyAction={busyAction}
            onSaveStock={onUpdateStock}
          />
        ))}
      </div>
    </div>
  );
}
