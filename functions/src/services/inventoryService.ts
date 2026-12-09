import {
  AdvanceDeliverySchema,
  CreateRequestInput,
  CreateRequestSchema,
  DeliveryRecord,
  EmergencyRequest,
  HumanDecisionSchema,
  ReliefOrder,
  SupplyQuantities,
  UpdateVehicleStatusSchema,
  UpdateWarehouseStockSchema,
  addSupplies,
  buildSimulatedRoute,
  computePriorityScore,
  hasEnoughInventory,
  subtractSupplies,
  totalSupplyUnits,
} from '../shared/domain';
import { DataStore } from './dataStore';
import { z } from 'zod';

export class DomainError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'DomainError';
    this.statusCode = statusCode;
  }
}

export async function createEmergencyRequest(
  store: DataStore,
  rawInput: unknown
): Promise<EmergencyRequest> {
  const input: CreateRequestInput = CreateRequestSchema.parse(rawInput);

  return store.updateState((state) => {
    const disaster = state.disasters.find((d) => d.id === input.disasterId);
    if (!disaster) {
      throw new DomainError('Selected disaster event was not found.', 404);
    }

    const totalUnits = totalSupplyUnits(input.requiredSupplies);
    if (totalUnits <= 0) {
      throw new DomainError('Requested supply quantities must be greater than zero.', 400);
    }

    // Ensure at least one operational warehouse or aggregate network can review,
    // while strictly checking individual stock at assignment/approval time.
    const now = new Date().toISOString();
    const priorityScore = computePriorityScore(
      input.urgency,
      input.peopleAffected,
      disaster.severity
    );

    const request: EmergencyRequest = {
      id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      disasterId: input.disasterId,
      title: input.title,
      requesterName: input.requesterName,
      location: input.location,
      peopleAffected: input.peopleAffected,
      urgency: input.urgency,
      priorityScore,
      requiredSupplies: input.requiredSupplies,
      notes: input.notes,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      dataSource: 'simulated',
    };

    state.requests.unshift(request);
    if (input.urgency === 'critical') {
      state.alerts.unshift({
        id: `alt-${Date.now()}`,
        severity: 'critical',
        title: `Critical Relief Request: ${request.location.label}`,
        message: `${request.peopleAffected} people affected. Priority score ${priorityScore}/100. Ready for AI Swarm triage.`,
        source: 'Emergency Intake',
        acknowledged: false,
        createdAt: now,
        dataSource: 'simulated',
      });
    }

    return { state, result: request };
  });
}

export async function updateWarehouseStock(
  store: DataStore,
  rawInput: unknown
) {
  const input = UpdateWarehouseStockSchema.parse(rawInput);
  return store.updateState((state) => {
    const warehouse = state.warehouses.find((w) => w.id === input.warehouseId);
    if (!warehouse) {
      throw new DomainError('Warehouse not found.', 404);
    }
    warehouse.available = input.available;
    return { state, result: warehouse };
  });
}

export async function updateVehicleStatus(
  store: DataStore,
  rawInput: unknown
) {
  const input = UpdateVehicleStatusSchema.parse(rawInput);
  return store.updateState((state) => {
    const vehicle = state.vehicles.find((v) => v.id === input.vehicleId);
    if (!vehicle) {
      throw new DomainError('Vehicle not found.', 404);
    }
    if (vehicle.status === 'in_transit' && input.status !== 'in_transit') {
      throw new DomainError(
        'Cannot manually change status while vehicle has an active in-transit delivery.',
        409
      );
    }
    vehicle.status = input.status;
    if (input.assignedWarehouseId) {
      const wh = state.warehouses.find((w) => w.id === input.assignedWarehouseId);
      if (!wh) throw new DomainError('Assigned warehouse not found.', 404);
      vehicle.assignedWarehouseId = wh.id;
      vehicle.location = wh.location;
    }
    return { state, result: vehicle };
  });
}

export async function acknowledgeAlert(store: DataStore, alertId: string) {
  return store.updateState((state) => {
    const alert = state.alerts.find((a) => a.id === alertId);
    if (!alert) throw new DomainError('Alert not found.', 404);
    alert.acknowledged = true;
    return { state, result: alert };
  });
}

export async function processHumanDecision(
  store: DataStore,
  rawInput: unknown
): Promise<{ order: ReliefOrder; delivery?: DeliveryRecord }> {
  const input: z.infer<typeof HumanDecisionSchema> = HumanDecisionSchema.parse(rawInput);

  return store.updateState<{ order: ReliefOrder; delivery?: DeliveryRecord }>((state) => {
    const order = state.orders.find((o) => o.id === input.orderId);
    if (!order) {
      throw new DomainError('Relief order not found.', 404);
    }
    if (order.humanApproval.status !== 'pending' || order.status !== 'pending_approval') {
      throw new DomainError('This relief order has already been reviewed.', 409);
    }

    const request = state.requests.find((r) => r.id === order.requestId);
    if (!request) {
      throw new DomainError('Linked emergency request not found.', 404);
    }

    const now = new Date().toISOString();

    if (input.decision === 'rejected') {
      order.status = 'rejected';
      order.updatedAt = now;
      order.humanApproval = {
        required: true,
        status: 'rejected',
        reviewedBy: input.reviewedBy,
        reviewedAt: now,
        comment: input.comment || 'Rejected by human commander.',
      };
      request.status = 'rejected';
      request.updatedAt = now;

      return { state, result: { order } };
    }

    // Optional manual overrides by the human commander
    const chosenWarehouseId = input.warehouseIdOverride || order.warehouseId;
    const chosenVehicleId = input.vehicleIdOverride || order.vehicleId;

    const warehouse = state.warehouses.find((w) => w.id === chosenWarehouseId);
    if (!warehouse) {
      throw new DomainError('Selected warehouse does not exist.', 404);
    }

    const vehicle = state.vehicles.find((v) => v.id === chosenVehicleId);
    if (!vehicle) {
      throw new DomainError('Selected vehicle does not exist.', 404);
    }
    if (vehicle.status !== 'available') {
      throw new DomainError(
        `Vehicle ${vehicle.callSign} is currently '${vehicle.status}' and cannot be dispatched.`,
        409
      );
    }

    // Strict guardrail: never assign more supplies than are available in the warehouse
    const stockCheck = hasEnoughInventory(warehouse.available, order.allocatedSupplies);
    if (!stockCheck.ok) {
      const deficitText = Object.entries(stockCheck.deficits)
        .map(([k, v]) => `${k}: short by ${v}`)
        .join(', ');
      throw new DomainError(
        `Insufficient inventory at ${warehouse.name} (${deficitText}). Refill stock or choose another warehouse.`,
        409
      );
    }

    const payloadUnits = totalSupplyUnits(order.allocatedSupplies);
    if (payloadUnits > vehicle.capacityUnits) {
      throw new DomainError(
        `Vehicle ${vehicle.callSign} capacity (${vehicle.capacityUnits} units) is smaller than order payload (${payloadUnits} units).`,
        409
      );
    }

    // If warehouse was overridden by human, recompute route from the chosen warehouse
    if (chosenWarehouseId !== order.warehouseId) {
      const disaster = state.disasters.find((d) => d.id === order.disasterId);
      const hazardCenter = disaster?.location ?? request.location;
      const hazardRadius = disaster?.affectedRadiusKm ?? 10;
      order.route = buildSimulatedRoute(
        warehouse.location,
        request.location,
        hazardCenter,
        hazardRadius
      );
      order.warehouseId = warehouse.id;
      order.warehouseName = warehouse.name;
    }

    order.vehicleId = vehicle.id;
    order.vehicleCallSign = vehicle.callSign;

    // Atomic inventory reservation
    warehouse.available = subtractSupplies(warehouse.available, order.allocatedSupplies);
    warehouse.reserved = addSupplies(warehouse.reserved, order.allocatedSupplies);

    // Assign and dispatch vehicle
    vehicle.status = 'in_transit';
    vehicle.activeOrderId = order.id;

    order.status = 'in_transit';
    order.updatedAt = now;
    order.humanApproval = {
      required: true,
      status: 'approved',
      reviewedBy: input.reviewedBy,
      reviewedAt: now,
      comment: input.comment || 'Approved for immediate dispatch.',
    };

    request.status = 'in_transit';
    request.activeOrderId = order.id;
    request.updatedAt = now;

    const etaMs = Date.now() + order.route.estimatedMinutes * 60_000;
    const delivery: DeliveryRecord = {
      id: `del-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderId: order.id,
      requestId: request.id,
      requestTitle: request.title,
      vehicleId: vehicle.id,
      vehicleCallSign: vehicle.callSign,
      warehouseName: warehouse.name,
      destination: request.location,
      route: order.route,
      supplies: order.allocatedSupplies,
      status: 'dispatched',
      progressPercent: 15,
      estimatedArrivalAt: new Date(etaMs).toISOString(),
      dispatchedAt: now,
      dataSource: 'simulated',
    };

    state.deliveries.unshift(delivery);
    return { state, result: { order, delivery } };
  });
}

export async function advanceDeliveryStatus(
  store: DataStore,
  rawInput: unknown
): Promise<DeliveryRecord> {
  const input = AdvanceDeliverySchema.parse(rawInput);

  return store.updateState((state) => {
    const delivery = state.deliveries.find((d) => d.id === input.deliveryId);
    if (!delivery) {
      throw new DomainError('Delivery record not found.', 404);
    }
    if (delivery.status === 'delivered') {
      throw new DomainError('This delivery has already been completed.', 409);
    }

    const now = new Date().toISOString();
    delivery.status = input.nextStatus;

    if (input.nextStatus === 'in_transit') {
      delivery.progressPercent = 55;
    } else if (input.nextStatus === 'arriving') {
      delivery.progressPercent = 88;
    } else if (input.nextStatus === 'delivered') {
      delivery.progressPercent = 100;
      delivery.deliveredAt = now;
      const elapsedMins = Math.max(
        1,
        Math.round((Date.now() - new Date(delivery.dispatchedAt).getTime()) / 60_000)
      );
      // For realistic simulated analytics, blend route estimate if completed fast in demo
      delivery.responseMinutes = Math.max(elapsedMins, Math.min(delivery.route.estimatedMinutes, elapsedMins + 12));

      const order = state.orders.find((o) => o.id === delivery.orderId);
      const request = state.requests.find((r) => r.id === delivery.requestId);
      const vehicle = state.vehicles.find((v) => v.id === delivery.vehicleId);

      if (order) {
        order.status = 'delivered';
        order.updatedAt = now;
        const warehouse = state.warehouses.find((w) => w.id === order.warehouseId);
        if (warehouse) {
          warehouse.reserved = subtractSupplies(
            warehouse.reserved,
            order.allocatedSupplies as SupplyQuantities
          );
        }
      }

      if (request) {
        request.status = 'completed';
        request.updatedAt = now;
      }

      if (vehicle) {
        vehicle.status = 'available';
        vehicle.activeOrderId = undefined;
        // Return simulated position to assigned warehouse or destination
        const assignedWh = state.warehouses.find((w) => w.id === vehicle.assignedWarehouseId);
        vehicle.location = assignedWh ? assignedWh.location : delivery.destination;
      }
    }

    return { state, result: delivery };
  });
}
