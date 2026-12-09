import { z } from 'zod';

export type DataSource = 'simulated' | 'live';
export type ScenarioId = 'flood' | 'cyclone' | 'earthquake';
export type DisasterType = 'flood' | 'cyclone' | 'earthquake';
export type SeverityLevel = 'low' | 'moderate' | 'high' | 'critical';
export type UrgencyLevel = 'low' | 'medium' | 'high' | 'critical';
export type SupplyCategory =
  | 'food_packets'
  | 'drinking_water'
  | 'medicines'
  | 'blankets'
  | 'first_aid_kits';

export type SupplyQuantities = Record<SupplyCategory, number>;

export interface SupplyCategoryMeta {
  key: SupplyCategory;
  label: string;
  unit: string;
  shortLabel: string;
}

export const SUPPLY_CATEGORIES: SupplyCategoryMeta[] = [
  { key: 'food_packets', label: 'Food Packets', shortLabel: 'Food', unit: 'packs' },
  { key: 'drinking_water', label: 'Drinking Water', shortLabel: 'Water', unit: 'liters' },
  { key: 'medicines', label: 'Medicines', shortLabel: 'Meds', unit: 'kits' },
  { key: 'blankets', label: 'Blankets', shortLabel: 'Blankets', unit: 'units' },
  { key: 'first_aid_kits', label: 'First-Aid Kits', shortLabel: 'First-Aid', unit: 'kits' },
];

export const EMPTY_SUPPLIES: SupplyQuantities = {
  food_packets: 0,
  drinking_water: 0,
  medicines: 0,
  blankets: 0,
  first_aid_kits: 0,
};

export interface GeoPoint {
  lat: number;
  lng: number;
  label: string;
}

export interface WeatherSnapshot {
  condition: string;
  windSpeedKph: number;
  rainfallMmHr: number;
  temperatureC: number;
  visibilityKm: number;
  summary: string;
  dataSource: DataSource;
  updatedAt: string;
}

export interface DisasterEvent {
  id: string;
  scenarioId: ScenarioId;
  name: string;
  type: DisasterType;
  severity: SeverityLevel;
  status: 'active' | 'monitoring' | 'contained';
  location: GeoPoint;
  affectedRadiusKm: number;
  affectedPopulation: number;
  weather: WeatherSnapshot;
  riskLevel: 'low' | 'moderate' | 'high' | 'extreme';
  hazardNotes: string[];
  reportedAt: string;
  dataSource: DataSource;
}

export interface Warehouse {
  id: string;
  name: string;
  location: GeoPoint;
  status: 'operational' | 'limited';
  available: SupplyQuantities;
  reserved: SupplyQuantities;
  dataSource: DataSource;
}

export type VehicleType =
  | '4x4 Relief Truck'
  | 'Heavy Cargo Truck'
  | 'Amphibious Support Unit'
  | 'Medical Rapid Van';

export type VehicleStatus = 'available' | 'assigned' | 'in_transit' | 'maintenance';

export interface Vehicle {
  id: string;
  callSign: string;
  type: VehicleType;
  status: VehicleStatus;
  capacityUnits: number;
  location: GeoPoint;
  assignedWarehouseId?: string;
  activeOrderId?: string;
  dataSource: DataSource;
}

export type RequestStatus =
  | 'pending'
  | 'analyzing'
  | 'awaiting_approval'
  | 'approved'
  | 'in_transit'
  | 'completed'
  | 'rejected';

export interface EmergencyRequest {
  id: string;
  disasterId: string;
  title: string;
  requesterName: string;
  location: GeoPoint;
  peopleAffected: number;
  urgency: UrgencyLevel;
  priorityScore: number;
  requiredSupplies: SupplyQuantities;
  notes: string;
  status: RequestStatus;
  activeOrderId?: string;
  createdAt: string;
  updatedAt: string;
  dataSource: DataSource;
}

export type AgentId =
  | 'disaster_intelligence'
  | 'supply_management'
  | 'route_optimization'
  | 'relief_coordination';

export interface AgentStepOutput {
  agentId: AgentId;
  agentName: string;
  role: string;
  status: 'idle' | 'running' | 'completed' | 'error';
  mode: 'gemini' | 'rule_based_fallback';
  task: string;
  decision: string;
  reasoning: string;
  keyMetrics: Record<string, string | number>;
  warnings: string[];
  startedAt: string;
  completedAt: string;
}

export interface RouteSegment {
  from: GeoPoint;
  to: GeoPoint;
  waypoints: Array<{ lat: number; lng: number }>;
  distanceKm: number;
  estimatedMinutes: number;
  hazardRisk: 'low' | 'moderate' | 'high';
  avoidedHazards: string[];
  routeSummary: string;
  dataSource: DataSource;
}

export interface HumanApprovalGate {
  required: true;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  comment?: string;
}

export type OrderStatus =
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'dispatched'
  | 'in_transit'
  | 'delivered';

export interface ReliefOrder {
  id: string;
  requestId: string;
  disasterId: string;
  warehouseId: string;
  warehouseName: string;
  vehicleId: string;
  vehicleCallSign: string;
  allocatedSupplies: SupplyQuantities;
  route: RouteSegment;
  priorityScore: number;
  status: OrderStatus;
  humanApproval: HumanApprovalGate;
  agentRunId: string;
  createdAt: string;
  updatedAt: string;
  dataSource: DataSource;
}

export interface AgentWorkflowRun {
  id: string;
  requestId: string;
  status: 'running' | 'completed' | 'failed';
  aiProvider: 'gemini' | 'rule_based_fallback';
  modelName: string;
  steps: AgentStepOutput[];
  proposedOrderId?: string;
  error?: string;
  createdAt: string;
  completedAt?: string;
}

export type DeliveryStatus = 'dispatched' | 'in_transit' | 'arriving' | 'delivered';

export interface DeliveryRecord {
  id: string;
  orderId: string;
  requestId: string;
  requestTitle: string;
  vehicleId: string;
  vehicleCallSign: string;
  warehouseName: string;
  destination: GeoPoint;
  route: RouteSegment;
  supplies: SupplyQuantities;
  status: DeliveryStatus;
  progressPercent: number;
  estimatedArrivalAt: string;
  dispatchedAt: string;
  deliveredAt?: string;
  responseMinutes?: number;
  dataSource: DataSource;
}

export interface CriticalAlert {
  id: string;
  severity: 'warning' | 'critical';
  title: string;
  message: string;
  source: string;
  acknowledged: boolean;
  createdAt: string;
  dataSource: DataSource;
}

export interface SystemMeta {
  activeScenario: ScenarioId;
  storageMode: 'firestore' | 'local_json';
  aiConfigured: boolean;
  aiModel: string;
  lastUpdatedAt: string;
}

export interface CommandCenterState {
  meta: SystemMeta;
  disasters: DisasterEvent[];
  warehouses: Warehouse[];
  vehicles: Vehicle[];
  requests: EmergencyRequest[];
  orders: ReliefOrder[];
  agentRuns: AgentWorkflowRun[];
  deliveries: DeliveryRecord[];
  alerts: CriticalAlert[];
}

// ---------------- Zod Validation Schemas ----------------

export const GeoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  label: z.string().trim().min(2, 'Location name is required').max(120),
});

export const SupplyQuantitiesSchema = z
  .object({
    food_packets: z.number().int().min(0).max(100000),
    drinking_water: z.number().int().min(0).max(200000),
    medicines: z.number().int().min(0).max(50000),
    blankets: z.number().int().min(0).max(50000),
    first_aid_kits: z.number().int().min(0).max(50000),
  })
  .refine(
    (s) =>
      s.food_packets +
        s.drinking_water +
        s.medicines +
        s.blankets +
        s.first_aid_kits >
      0,
    { message: 'At least one relief supply item must be greater than zero.' }
  );

export const CreateRequestSchema = z.object({
  disasterId: z.string().trim().min(1, 'Select an active disaster event'),
  title: z.string().trim().min(4, 'Request title must be at least 4 characters').max(120),
  requesterName: z.string().trim().min(2, 'Requester name is required').max(80),
  location: GeoPointSchema,
  peopleAffected: z.number().int().min(1, 'At least 1 person affected').max(1000000),
  urgency: z.enum(['low', 'medium', 'high', 'critical']),
  requiredSupplies: SupplyQuantitiesSchema,
  notes: z.string().trim().max(500).default(''),
});

export type CreateRequestInput = z.infer<typeof CreateRequestSchema>;

export const UpdateWarehouseStockSchema = z.object({
  warehouseId: z.string().min(1),
  available: z.object({
    food_packets: z.number().int().min(0).max(500000),
    drinking_water: z.number().int().min(0).max(500000),
    medicines: z.number().int().min(0).max(500000),
    blankets: z.number().int().min(0).max(500000),
    first_aid_kits: z.number().int().min(0).max(500000),
  }),
});

export const UpdateVehicleStatusSchema = z.object({
  vehicleId: z.string().min(1),
  status: z.enum(['available', 'assigned', 'in_transit', 'maintenance']),
  assignedWarehouseId: z.string().optional(),
});

export const HumanDecisionSchema = z.object({
  orderId: z.string().min(1),
  decision: z.enum(['approved', 'rejected']),
  reviewedBy: z.string().trim().min(2, 'Reviewer name is required').max(80),
  comment: z.string().trim().max(300).optional(),
  vehicleIdOverride: z.string().optional(),
  warehouseIdOverride: z.string().optional(),
});

export const AdvanceDeliverySchema = z.object({
  deliveryId: z.string().min(1),
  nextStatus: z.enum(['in_transit', 'arriving', 'delivered']),
});

export const SwitchScenarioSchema = z.object({
  scenarioId: z.enum(['flood', 'cyclone', 'earthquake']),
});

// ---------------- Pure Domain Helpers ----------------

export function totalSupplyUnits(supplies: SupplyQuantities): number {
  return (
    supplies.food_packets +
    supplies.drinking_water +
    supplies.medicines +
    supplies.blankets +
    supplies.first_aid_kits
  );
}

const URGENCY_WEIGHT: Record<UrgencyLevel, number> = {
  low: 20,
  medium: 45,
  high: 70,
  critical: 90,
};

const SEVERITY_BONUS: Record<SeverityLevel, number> = {
  low: 0,
  moderate: 3,
  high: 6,
  critical: 10,
};

export function computePriorityScore(
  urgency: UrgencyLevel,
  peopleAffected: number,
  disasterSeverity: SeverityLevel = 'moderate'
): number {
  const base = URGENCY_WEIGHT[urgency];
  const populationFactor = Math.min(10, Math.round(Math.log10(Math.max(1, peopleAffected)) * 3));
  const severityBonus = SEVERITY_BONUS[disasterSeverity];
  return Math.min(100, base + populationFactor + severityBonus);
}

export function hasEnoughInventory(
  available: SupplyQuantities,
  requested: SupplyQuantities
): { ok: boolean; deficits: Partial<SupplyQuantities> } {
  const deficits: Partial<SupplyQuantities> = {};
  let ok = true;

  for (const { key } of SUPPLY_CATEGORIES) {
    if (requested[key] > available[key]) {
      ok = false;
      deficits[key] = requested[key] - available[key];
    }
  }

  return { ok, deficits };
}

export function subtractSupplies(
  base: SupplyQuantities,
  delta: SupplyQuantities
): SupplyQuantities {
  return {
    food_packets: Math.max(0, base.food_packets - delta.food_packets),
    drinking_water: Math.max(0, base.drinking_water - delta.drinking_water),
    medicines: Math.max(0, base.medicines - delta.medicines),
    blankets: Math.max(0, base.blankets - delta.blankets),
    first_aid_kits: Math.max(0, base.first_aid_kits - delta.first_aid_kits),
  };
}

export function addSupplies(
  a: SupplyQuantities,
  b: SupplyQuantities
): SupplyQuantities {
  return {
    food_packets: a.food_packets + b.food_packets,
    drinking_water: a.drinking_water + b.drinking_water,
    medicines: a.medicines + b.medicines,
    blankets: a.blankets + b.blankets,
    first_aid_kits: a.first_aid_kits + b.first_aid_kits,
  };
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return Number((2 * R * Math.asin(Math.sqrt(h))).toFixed(1));
}

export function buildSimulatedRoute(
  from: GeoPoint,
  to: GeoPoint,
  hazardCenter: GeoPoint,
  hazardRadiusKm: number
): RouteSegment {
  const directKm = haversineDistanceKm(from, to);
  const midLat = (from.lat + to.lat) / 2;
  const midLng = (from.lng + to.lng) / 2;
  const midToHazardKm = haversineDistanceKm({ lat: midLat, lng: midLng }, hazardCenter);

  const passesNearCore = midToHazardKm < hazardRadiusKm * 0.7;
  // Offset midpoint slightly away from disaster epicenter if route crosses core hazard zone
  const dLat = midLat - hazardCenter.lat;
  const dLng = midLng - hazardCenter.lng;
  const norm = Math.hypot(dLat, dLng) || 0.01;
  const offsetDeg = passesNearCore ? 0.06 : 0.02;

  const detourPoint = {
    lat: Number((midLat + (dLat / norm) * offsetDeg).toFixed(4)),
    lng: Number((midLng + (dLng / norm) * offsetDeg).toFixed(4)),
  };

  const leg1 = haversineDistanceKm(from, detourPoint);
  const leg2 = haversineDistanceKm(detourPoint, to);
  const distanceKm = Number(Math.max(directKm, leg1 + leg2).toFixed(1));

  // Simulated road convoy average speed ~ 38 km/h in disaster corridors
  const estimatedMinutes = Math.max(12, Math.round((distanceKm / 38) * 60));
  const hazardRisk: 'low' | 'moderate' | 'high' = passesNearCore
    ? 'high'
    : midToHazardKm < hazardRadiusKm * 1.25
    ? 'moderate'
    : 'low';

  return {
    from,
    to,
    waypoints: [
      { lat: from.lat, lng: from.lng },
      detourPoint,
      { lat: to.lat, lng: to.lng },
    ],
    distanceKm,
    estimatedMinutes,
    hazardRisk,
    avoidedHazards: passesNearCore
      ? [`Detoured perimeter around ${hazardCenter.label} core impact zone`]
      : [`Standard corridor bypassing primary ${hazardCenter.label} hazard ring`],
    routeSummary: `Simulated corridor from ${from.label} to ${to.label} (${distanceKm} km, est. ${estimatedMinutes} min)`,
    dataSource: 'simulated',
  };
}
