import { useCallback, useEffect, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import {
  CommandCenterState,
  CreateRequestInput,
  DeliveryStatus,
  ScenarioId,
  SupplyQuantities,
  VehicleStatus,
} from '@shared/domain';
import { getFirebaseDb } from '../config/firebase';
import { api } from '../services/api';

export function useCommandCenterData() {
  const [state, setState] = useState<CommandCenterState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(
    null
  );

  const showToast = useCallback((type: 'success' | 'info' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshState = useCallback(async () => {
    try {
      const next = await api.getState();
      setState(next);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach ResQFlow backend server on port 5001.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const db = getFirebaseDb();
    void refreshState();

    if (!db) {
      // Local persistence polling keeps UI synced without needing Firestore credentials
      const interval = window.setInterval(() => {
        void refreshState();
      }, 6000);
      return () => window.clearInterval(interval);
    }

    const unsubscribers = [
      onSnapshot(doc(db, 'meta', 'system'), () => void refreshState()),
      onSnapshot(collection(db, 'requests'), () => void refreshState()),
      onSnapshot(collection(db, 'orders'), () => void refreshState()),
      onSnapshot(collection(db, 'deliveries'), () => void refreshState()),
      onSnapshot(collection(db, 'warehouses'), () => void refreshState()),
      onSnapshot(collection(db, 'vehicles'), () => void refreshState()),
      onSnapshot(collection(db, 'agentRuns'), () => void refreshState()),
      onSnapshot(collection(db, 'alerts'), () => void refreshState()),
    ];

    return () => unsubscribers.forEach((unsub) => unsub());
  }, [refreshState]);

  const runAction = useCallback(
    async <T,>(label: string, fn: () => Promise<T>, successMessage?: string): Promise<T | null> => {
      setBusyAction(label);
      setError(null);
      try {
        const result = await fn();
        await refreshState();
        if (successMessage) {
          showToast('success', successMessage);
        }
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Action failed';
        setError(msg);
        showToast('error', msg);
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [refreshState, showToast]
  );

  return {
    state,
    loading,
    busyAction,
    error,
    toast,
    dismissError: () => setError(null),
    dismissToast: () => setToast(null),
    refreshState,

    switchScenario: (scenarioId: ScenarioId) =>
      runAction(
        `switch-${scenarioId}`,
        () => api.switchScenario(scenarioId),
        `Loaded ${scenarioId.toUpperCase()} simulated scenario.`
      ),

    createRequest: (input: CreateRequestInput) =>
      runAction(
        'create-request',
        () => api.createRequest(input),
        'Emergency relief request logged and prioritized.'
      ),

    runAgentWorkflow: (requestId: string) =>
      runAction(
        `workflow-${requestId}`,
        () => api.runAgentWorkflow(requestId),
        '4-Agent Swarm completed analysis. Proposed order awaits Human Approval.'
      ),

    submitHumanDecision: (payload: {
      orderId: string;
      decision: 'approved' | 'rejected';
      reviewedBy: string;
      comment?: string;
      vehicleIdOverride?: string;
      warehouseIdOverride?: string;
    }) =>
      runAction(
        `decision-${payload.orderId}`,
        () => api.submitHumanDecision(payload),
        payload.decision === 'approved'
          ? 'Human approval confirmed! Inventory locked and vehicle dispatched.'
          : 'Proposed relief order rejected.'
      ),

    advanceDelivery: (deliveryId: string, nextStatus: Exclude<DeliveryStatus, 'dispatched'>) =>
      runAction(
        `delivery-${deliveryId}`,
        () => api.advanceDelivery(deliveryId, nextStatus),
        nextStatus === 'delivered'
          ? 'Delivery marked complete! Request resolved and vehicle returned to available fleet.'
          : `Delivery updated to ${nextStatus.replace('_', ' ')}.`
      ),

    updateWarehouseStock: (warehouseId: string, available: SupplyQuantities) =>
      runAction(
        `stock-${warehouseId}`,
        () => api.updateWarehouseStock(warehouseId, available),
        'Warehouse inventory updated.'
      ),

    updateVehicleStatus: (
      vehicleId: string,
      status: VehicleStatus,
      assignedWarehouseId?: string
    ) =>
      runAction(
        `vehicle-${vehicleId}`,
        () => api.updateVehicleStatus(vehicleId, status, assignedWarehouseId),
        'Vehicle status updated.'
      ),

    acknowledgeAlert: (alertId: string) =>
      runAction(`alert-${alertId}`, () => api.acknowledgeAlert(alertId)),
  };
}
