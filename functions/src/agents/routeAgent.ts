import { z } from 'zod';
import {
  AgentStepOutput,
  DisasterEvent,
  EmergencyRequest,
  RouteSegment,
  Vehicle,
  buildSimulatedRoute,
  haversineDistanceKm,
  totalSupplyUnits,
} from '../shared/domain';
import { runStructuredGemini } from '../geminiClient';
import { DisasterIntelAnalysis } from './disasterAgent';
import { SupplyPlanAnalysis } from './supplyAgent';

export interface RouteOptimizationAnalysis {
  selectedVehicle: Vehicle;
  route: RouteSegment;
  decision: string;
  reasoning: string;
  warnings: string[];
  step: AgentStepOutput;
}

const RouteAgentSchema = z.object({
  preferredVehicleId: z.string().min(1),
  decision: z.string().min(5),
  reasoning: z.string().min(10),
  warnings: z.array(z.string()),
});

export async function runRouteOptimizationAgent(
  request: EmergencyRequest,
  disaster: DisasterEvent,
  vehicles: Vehicle[],
  disasterIntel: DisasterIntelAnalysis,
  supplyPlan: SupplyPlanAnalysis
): Promise<RouteOptimizationAnalysis> {
  const startedAt = new Date().toISOString();
  const payloadUnits = totalSupplyUnits(supplyPlan.allocatedSupplies);

  const availableVehicles = vehicles.filter((v) => v.status === 'available');
  if (availableVehicles.length === 0) {
    throw new Error('No available relief vehicles in the fleet right now.');
  }

  const capableVehicles = availableVehicles.filter((v) => v.capacityUnits >= payloadUnits);
  const pool = capableVehicles.length > 0 ? capableVehicles : availableVehicles;

  const ranked = [...pool].sort((a, b) => {
    const aMatchesClass = a.type === disasterIntel.recommendedVehicleType ? 0 : 1;
    const bMatchesClass = b.type === disasterIntel.recommendedVehicleType ? 0 : 1;
    if (aMatchesClass !== bMatchesClass) return aMatchesClass - bMatchesClass;
    const aDist = haversineDistanceKm(a.location, supplyPlan.selectedWarehouse.location);
    const bDist = haversineDistanceKm(b.location, supplyPlan.selectedWarehouse.location);
    return aDist - bDist;
  });

  const bestVehicle = ranked[0];
  const simulatedRoute = buildSimulatedRoute(
    supplyPlan.selectedWarehouse.location,
    request.location,
    disaster.location,
    disaster.affectedRadiusKm
  );

  const fallback = (): z.infer<typeof RouteAgentSchema> => {
    const warnings: string[] = [];
    if (capableVehicles.length === 0) {
      warnings.push(
        `Payload (${payloadUnits} units) exceeds largest available vehicle (${bestVehicle.capacityUnits} units); split dispatch or load cap recommended.`
      );
    }
    if (simulatedRoute.hazardRisk === 'high') {
      warnings.push('Corridor approaches high-risk perimeter; escort caution advised.');
    }

    return {
      preferredVehicleId: bestVehicle.id,
      decision: `Assign ${bestVehicle.callSign} (${bestVehicle.type}) via ${simulatedRoute.distanceKm} km simulated corridor`,
      reasoning: `Evaluated ${availableVehicles.length} available vehicles. ${bestVehicle.callSign} (capacity ${bestVehicle.capacityUnits} units) matches conditions near ${supplyPlan.selectedWarehouse.name}. Simulated detour route avoids core hazard ring around ${disaster.location.label} with estimated ${simulatedRoute.estimatedMinutes} min transit.`,
      warnings,
    };
  };

  const result = await runStructuredGemini({
    systemInstruction:
      'You are Agent 3: Route Optimization Agent in ResQFlow AI. Evaluate ONLY the provided available vehicles and simulated route metrics. Never invent live GPS coordinates or traffic speeds. Return strict JSON.',
    prompt: JSON.stringify({
      task: 'Select the best available vehicle and assess the simulated delivery corridor risk.',
      payloadUnits,
      recommendedVehicleType: disasterIntel.recommendedVehicleType,
      selectedWarehouse: supplyPlan.selectedWarehouse.name,
      destination: request.location.label,
      simulatedRoute,
      availableVehicles: ranked.map((v) => ({
        vehicleId: v.id,
        callSign: v.callSign,
        type: v.type,
        capacityUnits: v.capacityUnits,
        currentLocation: v.location.label,
        distanceToWarehouseKm: haversineDistanceKm(v.location, supplyPlan.selectedWarehouse.location),
      })),
      requiredJsonFields: {
        preferredVehicleId: 'must match one of the available vehicleIds',
        decision: 'short headline decision',
        reasoning: '2-3 sentence explanation citing vehicle suitability, capacity, and simulated hazard detour',
        warnings: ['route or capacity warnings'],
      },
    }),
    schema: RouteAgentSchema,
    fallback,
  });

  const chosenVehicle =
    pool.find((v) => v.id === result.data.preferredVehicleId) ?? bestVehicle;

  const completedAt = new Date().toISOString();
  const warnings = [...result.data.warnings];
  if (chosenVehicle.capacityUnits < payloadUnits) {
    warnings.push(
      `Capacity check: ${chosenVehicle.callSign} holds ${chosenVehicle.capacityUnits} units vs ${payloadUnits} allocated units.`
    );
  }

  return {
    selectedVehicle: chosenVehicle,
    route: simulatedRoute,
    decision: result.data.decision,
    reasoning: result.data.reasoning,
    warnings,
    step: {
      agentId: 'route_optimization',
      agentName: 'Route Optimization Agent',
      role: 'Vehicle Matching & Hazard-Aware Routing',
      status: 'completed',
      mode: result.mode,
      task: `Match vehicle from ${availableVehicles.length} active units & compute safe corridor to ${request.location.label}`,
      decision: result.data.decision,
      reasoning: result.data.reasoning,
      keyMetrics: {
        'Assigned Vehicle': `${chosenVehicle.callSign} (${chosenVehicle.type})`,
        'Capacity': `${payloadUnits} / ${chosenVehicle.capacityUnits} units`,
        'Simulated Route': `${simulatedRoute.distanceKm} km (~${simulatedRoute.estimatedMinutes} min)`,
        'Corridor Risk': simulatedRoute.hazardRisk.toUpperCase(),
      },
      warnings,
      startedAt,
      completedAt,
    },
  };
}
