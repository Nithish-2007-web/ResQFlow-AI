import {
  AgentWorkflowRun,
  CommandCenterState,
  CreateRequestInput,
  DeliveryRecord,
  DeliveryStatus,
  EmergencyRequest,
  ReliefOrder,
  ScenarioId,
  SupplyQuantities,
  VehicleStatus,
} from '@shared/domain';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new Error(msg);
  }
  return payload as T;
}

export const api = {
  getState: () => requestJson<CommandCenterState>('/state'),

  switchScenario: (scenarioId: ScenarioId) =>
    requestJson<CommandCenterState>('/scenarios/switch', {
      method: 'POST',
      body: JSON.stringify({ scenarioId }),
    }),

  createRequest: (input: CreateRequestInput) =>
    requestJson<{ request: EmergencyRequest }>('/requests', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  runAgentWorkflow: (requestId: string) =>
    requestJson<{ run: AgentWorkflowRun; order: ReliefOrder }>('/workflows/run', {
      method: 'POST',
      body: JSON.stringify({ requestId }),
    }),

  submitHumanDecision: (payload: {
    orderId: string;
    decision: 'approved' | 'rejected';
    reviewedBy: string;
    comment?: string;
    vehicleIdOverride?: string;
    warehouseIdOverride?: string;
  }) =>
    requestJson<{ order: ReliefOrder; delivery?: DeliveryRecord }>('/orders/decision', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  advanceDelivery: (deliveryId: string, nextStatus: Exclude<DeliveryStatus, 'dispatched'>) =>
    requestJson<{ delivery: DeliveryRecord }>('/deliveries/advance', {
      method: 'POST',
      body: JSON.stringify({ deliveryId, nextStatus }),
    }),

  updateWarehouseStock: (warehouseId: string, available: SupplyQuantities) =>
    requestJson('/warehouses/stock', {
      method: 'POST',
      body: JSON.stringify({ warehouseId, available }),
    }),

  updateVehicleStatus: (
    vehicleId: string,
    status: VehicleStatus,
    assignedWarehouseId?: string
  ) =>
    requestJson('/vehicles/status', {
      method: 'POST',
      body: JSON.stringify({ vehicleId, status, assignedWarehouseId }),
    }),

  acknowledgeAlert: (alertId: string) =>
    requestJson('/alerts/ack', {
      method: 'POST',
      body: JSON.stringify({ alertId }),
    }),
};
