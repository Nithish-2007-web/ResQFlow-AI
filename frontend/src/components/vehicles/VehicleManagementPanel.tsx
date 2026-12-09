import { MapPin, Truck, Wrench } from 'lucide-react';
import { CommandCenterState, VehicleStatus } from '@shared/domain';
import { DataSourceBadge, StatusBadge } from '../common/Badges';

export function VehicleManagementPanel({
  state,
  busyAction,
  onUpdateVehicleStatus,
  onNavigateTab,
}: {
  state: CommandCenterState;
  busyAction: string | null;
  onUpdateVehicleStatus: (
    vehicleId: string,
    status: VehicleStatus,
    assignedWarehouseId?: string
  ) => Promise<unknown>;
  onNavigateTab: (tab: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-700 bg-navy-900/90 p-4">
        <div>
          <h2 className="text-base font-bold text-white">Relief Fleet & Vehicle Management</h2>
          <p className="text-xs text-slate-400">
            Monitor simulated vehicle readiness, payload capacity, and depot staging. In-transit vehicles are locked until delivery completes.
          </p>
        </div>
        <DataSourceBadge source="simulated" />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {state.vehicles.map((v) => {
          const isInTransit = v.status === 'in_transit';
          const isBusy = busyAction === `vehicle-${v.id}`;
          return (
            <div
              key={v.id}
              className="rounded-xl border border-navy-700 bg-navy-900/90 p-5 shadow-lg"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5 text-sky-400">
                    <Truck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">{v.callSign}</h3>
                    <p className="text-xs text-slate-400">{v.type}</p>
                  </div>
                </div>
                <StatusBadge status={v.status} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-navy-700 bg-navy-950 p-3">
                  <span className="text-slate-400">Payload Capacity</span>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {v.capacityUnits.toLocaleString()} units
                  </div>
                </div>
                <div className="rounded-lg border border-navy-700 bg-navy-950 p-3">
                  <span className="flex items-center gap-1 text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-sky-400" /> Current Location
                  </span>
                  <div className="mt-1 font-semibold text-slate-200">{v.location.label}</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-navy-700 pt-4">
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor={`wh-${v.id}`} className="text-slate-400">
                    Staging Depot:
                  </label>
                  <select
                    id={`wh-${v.id}`}
                    disabled={isInTransit || isBusy}
                    value={v.assignedWarehouseId || ''}
                    onChange={(e) =>
                      onUpdateVehicleStatus(v.id, v.status, e.target.value || undefined)
                    }
                    className="rounded border border-navy-700 bg-navy-950 px-2.5 py-1 text-xs text-white disabled:opacity-50"
                  >
                    {state.warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                {isInTransit ? (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('deliveries')}
                    className="rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/30"
                  >
                    Track Active Delivery →
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      onUpdateVehicleStatus(
                        v.id,
                        v.status === 'maintenance' ? 'available' : 'maintenance'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-500/40 disabled:opacity-50"
                  >
                    <Wrench className="h-3.5 w-3.5 text-orange-400" />
                    {v.status === 'maintenance' ? 'Return to Available' : 'Set Maintenance'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
