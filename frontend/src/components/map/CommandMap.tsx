import { useEffect } from 'react';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import {
  DeliveryRecord,
  DisasterEvent,
  EmergencyRequest,
  ReliefOrder,
  Vehicle,
  Warehouse,
} from '@shared/domain';
import { DataSourceBadge, SeverityBadge, StatusBadge } from '../common/Badges';

function FitBoundsHelper({ points }: { points: Array<[number, number]> }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds.pad(0.25), { maxZoom: 12, animate: true });
  }, [map, JSON.stringify(points)]);

  return null;
}

export function CommandMap({
  disasters,
  warehouses,
  vehicles,
  requests,
  orders,
  deliveries,
  heightClass = 'h-[420px]',
}: {
  disasters: DisasterEvent[];
  warehouses: Warehouse[];
  vehicles: Vehicle[];
  requests: EmergencyRequest[];
  orders: ReliefOrder[];
  deliveries: DeliveryRecord[];
  heightClass?: string;
}) {
  const allPoints: Array<[number, number]> = [
    ...disasters.map((d): [number, number] => [d.location.lat, d.location.lng]),
    ...warehouses.map((w): [number, number] => [w.location.lat, w.location.lng]),
    ...requests.map((r): [number, number] => [r.location.lat, r.location.lng]),
  ];

  const defaultCenter: [number, number] = allPoints[0] || [13.045, 80.235];
  const pendingOrders = orders.filter((o) => o.status === 'pending_approval');
  const activeDeliveries = deliveries.filter((d) => d.status !== 'delivered');

  return (
    <div className="overflow-hidden rounded-xl border border-navy-700 bg-navy-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-700 bg-navy-850 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-white">Tactical Operations Map</span>
          <DataSourceBadge source="simulated" />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Disaster Zone
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Warehouse
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-400" /> Request
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Vehicle
          </span>
        </div>
      </div>

      <div className={`relative w-full ${heightClass}`}>
        <MapContainer
          center={defaultCenter}
          zoom={11}
          scrollWheelZoom={true}
          className="h-full w-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CARTO'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          />
          <FitBoundsHelper points={allPoints} />

          {disasters.map((d) => (
            <Circle
              key={d.id}
              center={[d.location.lat, d.location.lng]}
              radius={d.affectedRadiusKm * 1000}
              pathOptions={{
                color: d.severity === 'critical' ? '#f43f5e' : '#f97316',
                fillColor: d.severity === 'critical' ? '#f43f5e' : '#f97316',
                fillOpacity: 0.16,
                weight: 2,
              }}
            >
              <Popup>
                <div className="min-w-[210px] space-y-1.5 text-xs">
                  <div className="font-bold text-white">{d.name}</div>
                  <div className="flex items-center gap-2">
                    <SeverityBadge level={d.severity} />
                    <DataSourceBadge source={d.dataSource} />
                  </div>
                  <p className="text-slate-300">
                    Impact radius: {d.affectedRadiusKm} km • Pop: {d.affectedPopulation.toLocaleString()}
                  </p>
                  <p className="text-slate-400">{d.weather.summary}</p>
                </div>
              </Popup>
            </Circle>
          ))}

          {warehouses.map((w) => (
            <CircleMarker
              key={w.id}
              center={[w.location.lat, w.location.lng]}
              radius={8}
              pathOptions={{ color: '#38bdf8', fillColor: '#0284c7', fillOpacity: 0.9, weight: 2 }}
            >
              <Popup>
                <div className="min-w-[190px] space-y-1 text-xs">
                  <div className="font-bold text-sky-300">{w.name}</div>
                  <StatusBadge status={w.status} />
                  <p className="text-slate-300">
                    Food: {w.available.food_packets} | Water: {w.available.drinking_water}L
                  </p>
                  <p className="text-slate-300">
                    Meds: {w.available.medicines} | First-Aid: {w.available.first_aid_kits}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {requests.map((r) => (
            <CircleMarker
              key={r.id}
              center={[r.location.lat, r.location.lng]}
              radius={7}
              pathOptions={{
                color: r.status === 'completed' ? '#10b981' : '#f97316',
                fillColor: r.status === 'completed' ? '#10b981' : '#ea580c',
                fillOpacity: 0.9,
                weight: 2,
              }}
            >
              <Popup>
                <div className="min-w-[200px] space-y-1 text-xs">
                  <div className="font-bold text-white">{r.location.label}</div>
                  <div className="flex items-center gap-1.5">
                    <SeverityBadge level={r.urgency} />
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-slate-300">
                    People affected: {r.peopleAffected} • Priority {r.priorityScore}/100
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {vehicles.map((v) => (
            <CircleMarker
              key={v.id}
              center={[v.location.lat + 0.004, v.location.lng + 0.004]}
              radius={6}
              pathOptions={{
                color: v.status === 'maintenance' ? '#f43f5e' : '#10b981',
                fillColor: v.status === 'in_transit' ? '#22d3ee' : '#10b981',
                fillOpacity: 0.95,
                weight: 2,
              }}
            >
              <Popup>
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-emerald-300">{v.callSign}</div>
                  <p className="text-slate-300">{v.type}</p>
                  <StatusBadge status={v.status} />
                  <p className="text-slate-400">Capacity: {v.capacityUnits} units</p>
                </div>
              </Popup>
            </CircleMarker>
          ))}

          {pendingOrders.map((o) => (
            <Polyline
              key={o.id}
              positions={o.route.waypoints.map((p): [number, number] => [p.lat, p.lng])}
              pathOptions={{ color: '#f97316', weight: 3, dashArray: '6 8', opacity: 0.9 }}
            />
          ))}

          {activeDeliveries.map((d) => (
            <Polyline
              key={d.id}
              positions={d.route.waypoints.map((p): [number, number] => [p.lat, p.lng])}
              pathOptions={{ color: '#38bdf8', weight: 4, opacity: 0.95 }}
            />
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
