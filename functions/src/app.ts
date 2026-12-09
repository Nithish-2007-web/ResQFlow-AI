import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { SwitchScenarioSchema } from './shared/domain';
import { DataStore } from './services/dataStore';
import {
  DomainError,
  acknowledgeAlert,
  advanceDeliveryStatus,
  createEmergencyRequest,
  processHumanDecision,
  updateVehicleStatus,
  updateWarehouseStock,
} from './services/inventoryService';
import { runAutonomousReliefWorkflow } from './orchestrator';

export function createApp(customStore?: DataStore) {
  const store = customStore ?? new DataStore();
  const app = express();

  app.use(cors({ origin: true }));
  app.use(express.json({ limit: '1mb' }));

  const asyncRoute =
    (handler: (req: Request, res: Response) => Promise<void>) =>
    (req: Request, res: Response, next: NextFunction) => {
      handler(req, res).catch(next);
    };

  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      storageMode: store.getStorageMode(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
      timestamp: new Date().toISOString(),
    });
  });

  router.get(
    '/state',
    asyncRoute(async (_req, res) => {
      const state = await store.getState();
      res.json(state);
    })
  );

  router.post(
    '/scenarios/switch',
    asyncRoute(async (req, res) => {
      const { scenarioId } = SwitchScenarioSchema.parse(req.body);
      const state = await store.seedScenario(scenarioId);
      res.json(state);
    })
  );

  router.post(
    '/requests',
    asyncRoute(async (req, res) => {
      const created = await createEmergencyRequest(store, req.body);
      res.status(201).json({ request: created });
    })
  );

  router.post(
    '/workflows/run',
    asyncRoute(async (req, res) => {
      const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : '';
      if (!requestId) {
        throw new DomainError('requestId is required to start the AI workflow.', 400);
      }
      const result = await runAutonomousReliefWorkflow(store, requestId);
      res.json(result);
    })
  );

  router.post(
    '/orders/decision',
    asyncRoute(async (req, res) => {
      const result = await processHumanDecision(store, req.body);
      res.json(result);
    })
  );

  router.post(
    '/deliveries/advance',
    asyncRoute(async (req, res) => {
      const delivery = await advanceDeliveryStatus(store, req.body);
      res.json({ delivery });
    })
  );

  router.post(
    '/warehouses/stock',
    asyncRoute(async (req, res) => {
      const warehouse = await updateWarehouseStock(store, req.body);
      res.json({ warehouse });
    })
  );

  router.post(
    '/vehicles/status',
    asyncRoute(async (req, res) => {
      const vehicle = await updateVehicleStatus(store, req.body);
      res.json({ vehicle });
    })
  );

  router.post(
    '/alerts/ack',
    asyncRoute(async (req, res) => {
      const alertId = typeof req.body?.alertId === 'string' ? req.body.alertId.trim() : '';
      if (!alertId) throw new DomainError('alertId is required.', 400);
      const alert = await acknowledgeAlert(store, alertId);
      res.json({ alert });
    })
  );

  // Mount under both /api (local dev & Firebase hosting rewrite) and / (direct function URL)
  app.use('/api', router);
  app.use('/', router);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: err.errors.map((e) => `${e.path.join('.') || 'input'}: ${e.message}`).join('; '),
      });
      return;
    }
    if (err instanceof DomainError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}
