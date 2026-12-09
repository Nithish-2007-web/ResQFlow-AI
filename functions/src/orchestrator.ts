import {
  AgentWorkflowRun,
  ReliefOrder,
} from './shared/domain';
import { DataStore } from './services/dataStore';
import { DomainError } from './services/inventoryService';
import { runDisasterIntelligenceAgent } from './agents/disasterAgent';
import { runSupplyManagementAgent } from './agents/supplyAgent';
import { runRouteOptimizationAgent } from './agents/routeAgent';
import { runReliefCoordinationAgent } from './agents/coordinationAgent';

export async function runAutonomousReliefWorkflow(
  store: DataStore,
  requestId: string
): Promise<{ run: AgentWorkflowRun; order: ReliefOrder }> {
  const snapshot = await store.getState();
  const request = snapshot.requests.find((r) => r.id === requestId);
  if (!request) {
    throw new DomainError('Emergency request not found.', 404);
  }
  if (request.status === 'in_transit' || request.status === 'completed') {
    throw new DomainError(
      `Cannot run AI workflow because request is already '${request.status}'.`,
      409
    );
  }
  if (request.status === 'awaiting_approval' && request.activeOrderId) {
    const existingOrder = snapshot.orders.find((o) => o.id === request.activeOrderId);
    if (existingOrder && existingOrder.status === 'pending_approval') {
      throw new DomainError(
        'This request already has a proposed relief order awaiting human approval.',
        409
      );
    }
  }

  const disaster = snapshot.disasters.find((d) => d.id === request.disasterId) ?? snapshot.disasters[0];
  if (!disaster) {
    throw new DomainError('No active disaster context found for this request.', 400);
  }

  const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = new Date().toISOString();

  await store.updateState((state) => {
    const req = state.requests.find((r) => r.id === requestId);
    if (req) {
      req.status = 'analyzing';
      req.updatedAt = createdAt;
    }
    return { state, result: undefined };
  });

  try {
    // Sequential 4-Agent Swarm Pipeline
    const disasterIntel = await runDisasterIntelligenceAgent(request, disaster);
    const supplyPlan = await runSupplyManagementAgent(
      request,
      snapshot.warehouses,
      disasterIntel
    );
    const routePlan = await runRouteOptimizationAgent(
      request,
      disaster,
      snapshot.vehicles,
      disasterIntel,
      supplyPlan
    );
    const coordination = await runReliefCoordinationAgent(
      request,
      disasterIntel,
      supplyPlan,
      routePlan
    );

    const steps = [
      disasterIntel.step,
      supplyPlan.step,
      routePlan.step,
      coordination.step,
    ];

    const usedGemini = steps.some((s) => s.mode === 'gemini');
    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    const proposedOrder: ReliefOrder = {
      id: orderId,
      requestId: request.id,
      disasterId: disaster.id,
      warehouseId: supplyPlan.selectedWarehouse.id,
      warehouseName: supplyPlan.selectedWarehouse.name,
      vehicleId: routePlan.selectedVehicle.id,
      vehicleCallSign: routePlan.selectedVehicle.callSign,
      allocatedSupplies: supplyPlan.allocatedSupplies,
      route: routePlan.route,
      priorityScore: disasterIntel.priorityScore,
      status: 'pending_approval',
      humanApproval: {
        required: true,
        status: 'pending',
      },
      agentRunId: runId,
      createdAt: now,
      updatedAt: now,
      dataSource: 'simulated',
    };

    const run: AgentWorkflowRun = {
      id: runId,
      requestId: request.id,
      status: 'completed',
      aiProvider: usedGemini ? 'gemini' : 'rule_based_fallback',
      modelName: usedGemini
        ? process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash'
        : 'rule-based-engine',
      steps,
      proposedOrderId: orderId,
      createdAt,
      completedAt: now,
    };

    await store.updateState((state) => {
      state.agentRuns.unshift(run);
      state.orders.unshift(proposedOrder);

      const req = state.requests.find((r) => r.id === request.id);
      if (req) {
        req.priorityScore = disasterIntel.priorityScore;
        req.status = 'awaiting_approval';
        req.activeOrderId = orderId;
        req.updatedAt = now;
      }

      return { state, result: undefined };
    });

    return { run, order: proposedOrder };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Workflow execution failed';
    const now = new Date().toISOString();
    const failedRun: AgentWorkflowRun = {
      id: runId,
      requestId: request.id,
      status: 'failed',
      aiProvider: process.env.GEMINI_API_KEY?.trim() ? 'gemini' : 'rule_based_fallback',
      modelName: process.env.GEMINI_MODEL?.trim() || 'rule-based-engine',
      steps: [],
      error: message,
      createdAt,
      completedAt: now,
    };

    await store.updateState((state) => {
      state.agentRuns.unshift(failedRun);
      const req = state.requests.find((r) => r.id === request.id);
      if (req && req.status === 'analyzing') {
        req.status = 'pending';
        req.updatedAt = now;
      }
      return { state, result: undefined };
    });

    throw err;
  }
}
