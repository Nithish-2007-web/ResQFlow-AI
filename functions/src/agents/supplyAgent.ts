import { z } from 'zod';
import {
  AgentStepOutput,
  EmergencyRequest,
  SUPPLY_CATEGORIES,
  SupplyQuantities,
  Warehouse,
  hasEnoughInventory,
  haversineDistanceKm,
  totalSupplyUnits,
} from '../shared/domain';
import { runStructuredGemini } from '../geminiClient';
import { DisasterIntelAnalysis } from './disasterAgent';

export interface SupplyPlanAnalysis {
  selectedWarehouse: Warehouse;
  allocatedSupplies: SupplyQuantities;
  fulfillmentPercent: number;
  decision: string;
  reasoning: string;
  warnings: string[];
  step: AgentStepOutput;
}

const SupplyAgentSchema = z.object({
  preferredWarehouseId: z.string().min(1),
  decision: z.string().min(5),
  reasoning: z.string().min(10),
  warnings: z.array(z.string()),
});

interface WarehouseCandidate {
  warehouse: Warehouse;
  fullCoverage: boolean;
  distanceKm: number;
  fulfillableSupplies: SupplyQuantities;
  fulfillmentPercent: number;
}

function capSuppliesToWarehouse(
  available: SupplyQuantities,
  requested: SupplyQuantities
): SupplyQuantities {
  return {
    food_packets: Math.min(available.food_packets, requested.food_packets),
    drinking_water: Math.min(available.drinking_water, requested.drinking_water),
    medicines: Math.min(available.medicines, requested.medicines),
    blankets: Math.min(available.blankets, requested.blankets),
    first_aid_kits: Math.min(available.first_aid_kits, requested.first_aid_kits),
  };
}

export async function runSupplyManagementAgent(
  request: EmergencyRequest,
  warehouses: Warehouse[],
  disasterIntel: DisasterIntelAnalysis
): Promise<SupplyPlanAnalysis> {
  const startedAt = new Date().toISOString();
  const totalRequested = Math.max(1, totalSupplyUnits(request.requiredSupplies));

  const candidates: WarehouseCandidate[] = warehouses.map((wh) => {
    const check = hasEnoughInventory(wh.available, request.requiredSupplies);
    const fulfillable = capSuppliesToWarehouse(wh.available, request.requiredSupplies);
    const fulfilledUnits = totalSupplyUnits(fulfillable);
    const fulfillmentPercent = Math.round((fulfilledUnits / totalRequested) * 100);
    return {
      warehouse: wh,
      fullCoverage: check.ok,
      distanceKm: haversineDistanceKm(wh.location, request.location),
      fulfillableSupplies: fulfillable,
      fulfillmentPercent,
    };
  });

  // Sort deterministically: full coverage first, operational status, highest fulfillment, closest distance
  candidates.sort((a, b) => {
    if (a.fullCoverage !== b.fullCoverage) return a.fullCoverage ? -1 : 1;
    if (a.warehouse.status !== b.warehouse.status) {
      return a.warehouse.status === 'operational' ? -1 : 1;
    }
    if (b.fulfillmentPercent !== a.fulfillmentPercent) {
      return b.fulfillmentPercent - a.fulfillmentPercent;
    }
    return a.distanceKm - b.distanceKm;
  });

  const bestCandidate = candidates[0];
  if (!bestCandidate || totalSupplyUnits(bestCandidate.fulfillableSupplies) === 0) {
    throw new Error('No warehouse has available supplies for this request.');
  }

  const fallback = (): z.infer<typeof SupplyAgentSchema> => {
    const warnings: string[] = [];
    if (!bestCandidate.fullCoverage) {
      const shortItems = SUPPLY_CATEGORIES.filter(
        ({ key }) => bestCandidate.fulfillableSupplies[key] < request.requiredSupplies[key]
      ).map(({ label }) => label);
      warnings.push(
        `Partial stock allocation (${bestCandidate.fulfillmentPercent}%). Shortfall in: ${shortItems.join(', ')}.`
      );
    }
    return {
      preferredWarehouseId: bestCandidate.warehouse.id,
      decision: `Selected ${bestCandidate.warehouse.name} (${bestCandidate.fulfillmentPercent}% stock coverage, ${bestCandidate.distanceKm} km away)`,
      reasoning: `Verified real-time inventory across ${warehouses.length} warehouses. ${bestCandidate.warehouse.name} can supply ${totalSupplyUnits(bestCandidate.fulfillableSupplies)} of ${totalRequested} requested units without exceeding available stock.`,
      warnings,
    };
  };

  const result = await runStructuredGemini({
    systemInstruction:
      'You are Agent 2: Supply Management Agent in ResQFlow AI. Select the best warehouse ONLY from the verified candidate list. Never exceed available warehouse quantities. Return strict JSON.',
    prompt: JSON.stringify({
      task: 'Choose the optimal warehouse for the emergency request while strictly preventing over-allocation.',
      priorityScore: disasterIntel.priorityScore,
      requestedSupplies: request.requiredSupplies,
      candidates: candidates.map((c) => ({
        warehouseId: c.warehouse.id,
        name: c.warehouse.name,
        status: c.warehouse.status,
        distanceKm: c.distanceKm,
        fullCoverage: c.fullCoverage,
        fulfillmentPercent: c.fulfillmentPercent,
        available: c.warehouse.available,
      })),
      requiredJsonFields: {
        preferredWarehouseId: 'must match one of the candidate warehouseIds',
        decision: 'short headline decision',
        reasoning: '2-3 sentence explanation citing stock coverage and proximity',
        warnings: ['any stock shortfall or limited-depot notes'],
      },
    }),
    schema: SupplyAgentSchema,
    fallback,
  });

  // Safety guardrail: validate AI choice against verified candidates and never allow over-allocation
  const chosen =
    candidates.find(
      (c) =>
        c.warehouse.id === result.data.preferredWarehouseId &&
        totalSupplyUnits(c.fulfillableSupplies) > 0 &&
        (bestCandidate.fullCoverage ? c.fullCoverage : true)
    ) ?? bestCandidate;

  const completedAt = new Date().toISOString();
  const warnings = [...result.data.warnings];
  if (!chosen.fullCoverage && warnings.length === 0) {
    warnings.push(`Partial allocation capped to available inventory (${chosen.fulfillmentPercent}%).`);
  }

  return {
    selectedWarehouse: chosen.warehouse,
    allocatedSupplies: chosen.fulfillableSupplies,
    fulfillmentPercent: chosen.fulfillmentPercent,
    decision: result.data.decision,
    reasoning: result.data.reasoning,
    warnings,
    step: {
      agentId: 'supply_management',
      agentName: 'Supply Management Agent',
      role: 'Inventory Verification & Warehouse Selection',
      status: 'completed',
      mode: result.mode,
      task: `Verify 5 supply categories across ${warehouses.length} depots for ${request.location.label}`,
      decision: result.data.decision,
      reasoning: result.data.reasoning,
      keyMetrics: {
        'Selected Depot': chosen.warehouse.name,
        'Coverage': `${chosen.fulfillmentPercent}%`,
        'Units Allocated': totalSupplyUnits(chosen.fulfillableSupplies),
        'Depot Distance': `${chosen.distanceKm} km`,
      },
      warnings,
      startedAt,
      completedAt,
    },
  };
}
