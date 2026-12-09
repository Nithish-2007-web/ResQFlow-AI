import { CheckCircle2, Clock, MapPin, Navigation, Truck } from 'lucide-react';
import {
  CommandCenterState,
  DeliveryStatus,
  SUPPLY_CATEGORIES,
} from '@shared/domain';
import { DataSourceBadge, StatusBadge } from '../common/Badges';

export function DeliveryTrackingPanel({
  state,
  busyAction,
  onAdvanceDelivery,
}: {
  state: CommandCenterState;
  busyAction: string | null;
  onAdvanceDelivery: (
    deliveryId: string,
    nextStatus: Exclude<DeliveryStatus, 'dispatched'>
  ) => Promise<unknown>;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-700 bg-navy-900/90 p-4">
        <div>
          <h2 className="text-base font-bold text-white">Relief Delivery Tracking</h2>
          <p className="text-xs text-slate-400">
            Monitor dispatched convoys, simulated ETA estimates, and complete deliveries to update request status and release vehicles.
          </p>
        </div>
        <DataSourceBadge source="simulated" />
      </div>

      {state.deliveries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-navy-700 bg-navy-900/50 p-10 text-center text-xs text-slate-400">
          No deliveries dispatched yet. Approve a proposed relief order in the Workflow Gate to begin delivery tracking.
        </div>
      ) : (
        <div className="space-y-4">
          {state.deliveries.map((del) => {
            const isBusy = busyAction === `delivery-${del.id}`;
            return (
              <div
                key={del.id}
                className="rounded-xl border border-navy-700 bg-navy-900/90 p-5 shadow-lg"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={del.status} />
                      <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-sky-300">
                        <Truck className="h-3.5 w-3.5" /> {del.vehicleCallSign}
                      </span>
                      <DataSourceBadge source={del.dataSource} />
                    </div>
                    <h3 className="mt-2 text-base font-bold text-white">{del.requestTitle}</h3>
                    <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span>From: {del.warehouseName}</span>
                      <span>→</span>
                      <span className="inline-flex items-center gap-1 text-slate-200">
                        <MapPin className="h-3.5 w-3.5 text-orange-400" /> {del.destination.label}
                      </span>
                    </p>
                  </div>

                  <div className="text-right text-xs">
                    <div className="flex items-center justify-end gap-1 text-slate-300">
                      <Clock className="h-3.5 w-3.5 text-sky-400" />
                      {del.status === 'delivered' ? (
                        <span>
                          Delivered in {del.responseMinutes ?? del.route.estimatedMinutes} min (Simulated)
                        </span>
                      ) : (
                        <span>
                          Est. Arrival: {new Date(del.estimatedArrivalAt).toLocaleTimeString()} (~
                          {del.route.estimatedMinutes} min)
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Route: {del.route.distanceKm} km ({del.route.hazardRisk} hazard risk)
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Transit Progress (Simulated)</span>
                    <span className="font-mono font-bold text-sky-300">{del.progressPercent}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-navy-950">
                    <div
                      className={`h-full transition-all duration-500 ${
                        del.status === 'delivered' ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${del.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {SUPPLY_CATEGORIES.map(({ key, shortLabel, unit }) => (
                      <span
                        key={key}
                        className="rounded border border-navy-700 bg-navy-950 px-2 py-1 text-[11px] text-slate-300"
                      >
                        {shortLabel}: <strong className="text-white">{del.supplies[key]}</strong> {unit}
                      </span>
                    ))}
                  </div>

                  {del.status !== 'delivered' && (
                    <div className="flex flex-wrap gap-2">
                      {del.status === 'dispatched' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onAdvanceDelivery(del.id, 'in_transit')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-sky-500/25 disabled:opacity-50"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          Update: In Transit
                        </button>
                      )}
                      {del.status === 'in_transit' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onAdvanceDelivery(del.id, 'arriving')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-bold text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
                        >
                          Update: Arriving at Drop Zone
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onAdvanceDelivery(del.id, 'delivered')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Delivery Completed
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
