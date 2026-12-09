import { CloudRain, Eye, Flame, MapPin, Users, Wind } from 'lucide-react';
import { CommandCenterState, ScenarioId } from '@shared/domain';
import { DataSourceBadge, SeverityBadge, StatusBadge } from '../common/Badges';
import { CommandMap } from '../map/CommandMap';

const SCENARIOS: Array<{ id: ScenarioId; label: string; desc: string }> = [
  { id: 'flood', label: 'Flood Scenario', desc: 'Coastal Delta Monsoon Flash Flood' },
  { id: 'cyclone', label: 'Cyclone Scenario', desc: 'Eastern Seaboard Cyclone Landfall' },
  { id: 'earthquake', label: 'Earthquake Scenario', desc: 'Foothill Seismic Event & Aftershocks' },
];

export function DisasterMonitoring({
  state,
  busyAction,
  onSwitchScenario,
}: {
  state: CommandCenterState;
  busyAction: string | null;
  onSwitchScenario: (scenarioId: ScenarioId) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-navy-700 bg-navy-900/90 p-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-white">Disaster Scenario Simulator</h2>
            <DataSourceBadge source="simulated" />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Switch between realistic simulated disaster datasets. Weather, hazard radii, and telemetry are clearly marked as simulated.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {SCENARIOS.map((sc) => {
            const active = state.meta.activeScenario === sc.id;
            const loadingThis = busyAction === `switch-${sc.id}`;
            return (
              <button
                key={sc.id}
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => onSwitchScenario(sc.id)}
                className={`rounded-lg border px-3.5 py-2 text-left transition ${
                  active
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-navy-700 bg-navy-950 text-slate-300 hover:border-sky-500/40'
                } disabled:opacity-50`}
              >
                <div className="text-xs font-bold">
                  {loadingThis ? 'Loading...' : sc.label}
                </div>
                <div className="text-[11px] text-slate-400">{sc.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      <CommandMap
        disasters={state.disasters}
        warehouses={state.warehouses}
        vehicles={state.vehicles}
        requests={state.requests}
        orders={state.orders}
        deliveries={state.deliveries}
        heightClass="h-[440px]"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {state.disasters.map((d) => (
          <div
            key={d.id}
            className="rounded-xl border border-navy-700 bg-navy-900/90 p-5 shadow-lg"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Flame className="h-4 w-4 text-orange-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-orange-300">
                    {d.type}
                  </span>
                  <SeverityBadge level={d.severity} />
                  <StatusBadge status={d.status} />
                </div>
                <h3 className="mt-2 text-base font-bold text-white">{d.name}</h3>
              </div>
              <DataSourceBadge source={d.dataSource} />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-navy-700 bg-navy-950 p-2.5">
                <div className="flex items-center gap-1 text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-sky-400" /> Radius
                </div>
                <div className="mt-1 font-bold text-white">{d.affectedRadiusKm} km</div>
              </div>
              <div className="rounded-lg border border-navy-700 bg-navy-950 p-2.5">
                <div className="flex items-center gap-1 text-slate-400">
                  <Users className="h-3.5 w-3.5 text-orange-400" /> Affected
                </div>
                <div className="mt-1 font-bold text-white">
                  {d.affectedPopulation.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg border border-navy-700 bg-navy-950 p-2.5">
                <div className="flex items-center gap-1 text-slate-400">
                  <Wind className="h-3.5 w-3.5 text-sky-400" /> Wind
                </div>
                <div className="mt-1 font-bold text-white">{d.weather.windSpeedKph} km/h</div>
              </div>
              <div className="rounded-lg border border-navy-700 bg-navy-950 p-2.5">
                <div className="flex items-center gap-1 text-slate-400">
                  <CloudRain className="h-3.5 w-3.5 text-cyan-400" /> Rainfall
                </div>
                <div className="mt-1 font-bold text-white">{d.weather.rainfallMmHr} mm/hr</div>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-navy-700 bg-navy-950/70 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sky-300">
                  Weather & Risk ({d.weather.condition})
                </span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Eye className="h-3.5 w-3.5" /> Visibility {d.weather.visibilityKm} km
                </span>
              </div>
              <p className="mt-1 text-slate-300">{d.weather.summary}</p>
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Hazard Notes
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-300">
                {d.hazardNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-400" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
