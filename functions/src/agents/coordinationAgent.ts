import { z } from 'zod';
import {
  AgentStepOutput,
  EmergencyRequest,
  totalSupplyUnits,
} from '../shared/domain';
import { runStructuredGemini } from '../geminiClient';
import { DisasterIntelAnalysis } from './disasterAgent';
import { SupplyPlanAnalysis } from './supplyAgent';
import { RouteOptimizationAnalysis } from './routeAgent';

export interface CoordinationAnalysis {
  decision: string;
  reasoning: string;
  commanderChecklist: string[];
  warnings: string[];
  step: AgentStepOutput;
}

const CoordinationSchema = z.object({
  decision: z.string().min(5),
  reasoning: z.string().min(10),
  commanderChecklist: z.array(z.string()).min(2),
  warnings: z.array(z.string()),
});

export async function runReliefCoordinationAgent(
  request: EmergencyRequest,
  disasterIntel: DisasterIntelAnalysis,
  supplyPlan: SupplyPlanAnalysis,
  routePlan: RouteOptimizationAnalysis
): Promise<CoordinationAnalysis> {
  const startedAt = new Date().toISOString();
  const payloadUnits = totalSupplyUnits(supplyPlan.allocatedSupplies);

  const fallback = (): z.infer<typeof CoordinationSchema> => ({
    decision: `Proposed Relief Order ready for Human Approval — ${routePlan.selectedVehicle.callSign} from ${supplyPlan.selectedWarehouse.name}`,
    reasoning: `Coordinated priority (${disasterIntel.priorityScore}/100), verified ${payloadUnits} supply units at ${supplyPlan.selectedWarehouse.name} (${supplyPlan.fulfillmentPercent}% fulfillment), and assigned ${routePlan.selectedVehicle.callSign} via a ${routePlan.route.distanceKm} km simulated corridor. Awaiting human commander sign-off before locking inventory and dispatching.`,
    commanderChecklist: [
      `Verify ${supplyPlan.fulfillmentPercent}% supply allocation (${payloadUnits} total units) at ${supplyPlan.selectedWarehouse.name}`,
      `Confirm ${routePlan.selectedVehicle.callSign} readiness and ${routePlan.route.hazardRisk} hazard corridor`,
      'Click Approve & Dispatch to commit stock and start simulated delivery tracking',
    ],
    warnings: [
      ...supplyPlan.warnings,
      ...routePlan.warnings,
    ],
  });

  const result = await runStructuredGemini({
    systemInstruction:
      'You are Agent 4: Relief Coordination Agent in ResQFlow AI. Synthesize Agents 1-3 into a concise Proposed Relief Order for the Human Approval Gate. Never claim dispatch has already occurred. Return strict JSON.',
    prompt: JSON.stringify({
      task: 'Assemble final proposed relief order briefing and human-in-the-loop checklist.',
      requestTitle: request.title,
      destination: request.location.label,
      peopleAffected: request.peopleAffected,
      agent1Decision: disasterIntel.decision,
      agent2Decision: supplyPlan.decision,
      agent3Decision: routePlan.decision,
      payloadUnits,
      vehicleCapacity: routePlan.selectedVehicle.capacityUnits,
      routeSummary: routePlan.route.routeSummary,
      requiredJsonFields: {
        decision: 'headline summary of proposed order awaiting approval',
        reasoning: 'clear 2-3 sentence synthesis for the human duty commander',
        commanderChecklist: ['3 short verification steps before human approval'],
        warnings: ['aggregated risks or shortfalls'],
      },
    }),
    schema: CoordinationSchema,
    fallback,
  });

  const completedAt = new Date().toISOString();

  return {
    decision: result.data.decision,
    reasoning: result.data.reasoning,
    commanderChecklist: result.data.commanderChecklist,
    warnings: result.data.warnings,
    step: {
      agentId: 'relief_coordination',
      agentName: 'Relief Coordination Agent',
      role: 'Order Synthesis & Human Approval Gate',
      status: 'completed',
      mode: result.mode,
      task: `Coordinate proposed relief order for ${request.title} and stage Human Approval Gate`,
      decision: result.data.decision,
      reasoning: result.data.reasoning,
      keyMetrics: {
        'Order Status': 'PENDING HUMAN APPROVAL',
        'Supply Units': payloadUnits,
        'Vehicle': routePlan.selectedVehicle.callSign,
        'Est. Transit': `${routePlan.route.estimatedMinutes} min (Simulated)`,
      },
      warnings: result.data.warnings,
      startedAt,
      completedAt,
    },
  };
}
