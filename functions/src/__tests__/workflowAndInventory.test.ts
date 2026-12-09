import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildSimulatedRoute,
  computePriorityScore,
  hasEnoughInventory,
} from '../shared/domain';
import { DataStore } from '../services/dataStore';
import {
  advanceDeliveryStatus,
  createEmergencyRequest,
  processHumanDecision,
  updateWarehouseStock,
} from '../services/inventoryService';
import { runAutonomousReliefWorkflow } from '../orchestrator';

describe('ResQFlow Domain Guardrails & 4-Agent Orchestration', () => {
  let tempDir: string;
  let store: DataStore;

  beforeEach(async () => {
    // Ensure deterministic offline test execution even if GEMINI_API_KEY exists in shell
    delete process.env.GEMINI_API_KEY;
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'resqflow-test-'));
    store = new DataStore({
      useFirestore: false,
      localDbPath: path.join(tempDir, 'db.json'),
      aiConfigured: false,
      aiModel: 'rule-based-engine',
    });
    await store.seedScenario('flood');
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('computes higher priority scores for critical urgency and larger populations', () => {
    const lowScore = computePriorityScore('low', 20, 'moderate');
    const criticalScore = computePriorityScore('critical', 1500, 'critical');
    expect(criticalScore).toBeGreaterThan(lowScore);
    expect(criticalScore).toBeLessThanOrEqual(100);
  });

  it('detects supply deficits to prevent assigning more than available stock', () => {
    const available = {
      food_packets: 100,
      drinking_water: 200,
      medicines: 50,
      blankets: 40,
      first_aid_kits: 10,
    };
    const requested = {
      food_packets: 80,
      drinking_water: 250,
      medicines: 50,
      blankets: 40,
      first_aid_kits: 15,
    };
    const check = hasEnoughInventory(available, requested);
    expect(check.ok).toBe(false);
    expect(check.deficits).toEqual({
      drinking_water: 50,
      first_aid_kits: 5,
    });
  });

  it('marks simulated routes clearly and returns positive distance and ETA', () => {
    const route = buildSimulatedRoute(
      { lat: 13.085, lng: 80.175, label: 'Depot' },
      { lat: 13.018, lng: 80.241, label: 'Shelter' },
      { lat: 13.045, lng: 80.235, label: 'Epicenter' },
      12
    );
    expect(route.dataSource).toBe('simulated');
    expect(route.distanceKm).toBeGreaterThan(0);
    expect(route.estimatedMinutes).toBeGreaterThanOrEqual(12);
    expect(route.waypoints.length).toBe(3);
  });

  it('runs all 4 collaborative agents, enforces human approval, prevents over-allocation, and completes delivery', async () => {
    const created = await createEmergencyRequest(store, {
      disasterId: 'dis-flood-1',
      title: 'Test Sector 9 Evacuation Center',
      requesterName: 'Warden Test',
      location: { lat: 13.03, lng: 80.26, label: 'Sector 9 Camp' },
      peopleAffected: 300,
      urgency: 'critical',
      requiredSupplies: {
        food_packets: 100,
        drinking_water: 200,
        medicines: 30,
        blankets: 50,
        first_aid_kits: 20,
      },
      notes: 'Urgent test request',
    });

    const { run, order } = await runAutonomousReliefWorkflow(store, created.id);
    expect(run.status).toBe('completed');
    expect(run.steps.map((s) => s.agentId)).toEqual([
      'disaster_intelligence',
      'supply_management',
      'route_optimization',
      'relief_coordination',
    ]);
    expect(order.status).toBe('pending_approval');
    expect(order.humanApproval.status).toBe('pending');

    // Confirm inventory has NOT been deducted before human approval
    let state = await store.getState();
    const whBefore = state.warehouses.find((w) => w.id === order.warehouseId)!;
    const origWater = whBefore.available.drinking_water;

    // Simulate warehouse stock dropping below required amount -> approval must fail safely
    await updateWarehouseStock(store, {
      warehouseId: whBefore.id,
      available: { ...whBefore.available, drinking_water: 10 },
    });

    await expect(
      processHumanDecision(store, {
        orderId: order.id,
        decision: 'approved',
        reviewedBy: 'Commander Test',
      })
    ).rejects.toThrow(/Insufficient inventory/i);

    // Restore warehouse stock and approve
    await updateWarehouseStock(store, {
      warehouseId: whBefore.id,
      available: { ...whBefore.available, drinking_water: origWater },
    });

    const approved = await processHumanDecision(store, {
      orderId: order.id,
      decision: 'approved',
      reviewedBy: 'Commander Test',
      comment: 'Cleared for dispatch',
    });

    expect(approved.order.status).toBe('in_transit');
    expect(approved.delivery).toBeDefined();

    state = await store.getState();
    const whAfterApprove = state.warehouses.find((w) => w.id === order.warehouseId)!;
    expect(whAfterApprove.available.drinking_water).toBe(origWater - order.allocatedSupplies.drinking_water);
    expect(whAfterApprove.reserved.drinking_water).toBe(order.allocatedSupplies.drinking_water);

    // Complete delivery
    const delivered = await advanceDeliveryStatus(store, {
      deliveryId: approved.delivery!.id,
      nextStatus: 'delivered',
    });
    expect(delivered.status).toBe('delivered');
    expect(delivered.progressPercent).toBe(100);

    state = await store.getState();
    const finalReq = state.requests.find((r) => r.id === created.id)!;
    const finalVeh = state.vehicles.find((v) => v.id === order.vehicleId)!;
    const finalWh = state.warehouses.find((w) => w.id === order.warehouseId)!;
    expect(finalReq.status).toBe('completed');
    expect(finalVeh.status).toBe('available');
    expect(finalWh.reserved.drinking_water).toBe(0);
  });

  it('keeps inventory untouched when human rejects a proposed order', async () => {
    const { order } = await runAutonomousReliefWorkflow(store, 'req-flood-1');
    const beforeState = await store.getState();
    const whBefore = beforeState.warehouses.find((w) => w.id === order.warehouseId)!;

    const result = await processHumanDecision(store, {
      orderId: order.id,
      decision: 'rejected',
      reviewedBy: 'Commander Test',
      comment: 'Hold for aerial drop instead',
    });

    expect(result.order.status).toBe('rejected');
    expect(result.delivery).toBeUndefined();

    const afterState = await store.getState();
    const whAfter = afterState.warehouses.find((w) => w.id === order.warehouseId)!;
    expect(whAfter.available).toEqual(whBefore.available);
  });
});
