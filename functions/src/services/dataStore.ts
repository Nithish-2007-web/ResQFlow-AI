import fs from 'node:fs/promises';
import path from 'node:path';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { CommandCenterState, ScenarioId } from '../shared/domain';
import { buildScenarioState } from '../data/scenarios';

export interface StoreConfig {
  useFirestore: boolean;
  localDbPath: string;
  aiConfigured: boolean;
  aiModel: string;
}

const COLLECTIONS = [
  'disasters',
  'warehouses',
  'vehicles',
  'requests',
  'orders',
  'agentRuns',
  'deliveries',
  'alerts',
] as const;

export function detectUseFirestore(): boolean {
  if (process.env.USE_FIRESTORE === 'true') return true;
  if (process.env.FIRESTORE_EMULATOR_HOST) return true;
  if (process.env.K_SERVICE || process.env.FUNCTION_TARGET) return true;
  return false;
}

export class DataStore {
  private readonly useFirestore: boolean;
  private readonly localDbPath: string;
  private readonly aiConfigured: boolean;
  private readonly aiModel: string;
  private firestoreDb: Firestore | null = null;
  private mutex: Promise<void> = Promise.resolve();

  constructor(config?: Partial<StoreConfig>) {
    this.useFirestore = config?.useFirestore ?? detectUseFirestore();
    this.localDbPath =
      config?.localDbPath ?? path.resolve(process.cwd(), '.local-db.json');
    this.aiConfigured = config?.aiConfigured ?? Boolean(process.env.GEMINI_API_KEY?.trim());
    this.aiModel = config?.aiModel ?? (process.env.GEMINI_MODEL || 'gemini-2.5-flash');

    if (this.useFirestore) {
      if (getApps().length === 0) {
        initializeApp();
      }
      this.firestoreDb = getFirestore();
    }
  }

  public getStorageMode(): 'firestore' | 'local_json' {
    return this.useFirestore ? 'firestore' : 'local_json';
  }

  private withMutex<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.mutex.then(fn, fn);
    this.mutex = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  private async ensureLocalState(): Promise<CommandCenterState> {
    try {
      const raw = await fs.readFile(this.localDbPath, 'utf-8');
      const parsed = JSON.parse(raw) as CommandCenterState;
      parsed.meta.storageMode = 'local_json';
      parsed.meta.aiConfigured = this.aiConfigured;
      parsed.meta.aiModel = this.aiModel;
      return parsed;
    } catch {
      const initial = buildScenarioState(
        'flood',
        'local_json',
        this.aiConfigured,
        this.aiModel
      );
      await this.writeLocalState(initial);
      return initial;
    }
  }

  private async writeLocalState(state: CommandCenterState): Promise<void> {
    state.meta.lastUpdatedAt = new Date().toISOString();
    state.meta.storageMode = 'local_json';
    state.meta.aiConfigured = this.aiConfigured;
    state.meta.aiModel = this.aiModel;
    await fs.mkdir(path.dirname(this.localDbPath), { recursive: true });
    await fs.writeFile(this.localDbPath, JSON.stringify(state, null, 2), 'utf-8');
  }

  public async getState(): Promise<CommandCenterState> {
    if (!this.useFirestore || !this.firestoreDb) {
      return this.withMutex(() => this.ensureLocalState());
    }

    const db = this.firestoreDb;
    const metaSnap = await db.collection('meta').doc('system').get();
    if (!metaSnap.exists) {
      return this.seedScenario('flood');
    }

    const [
      disastersSnap,
      warehousesSnap,
      vehiclesSnap,
      requestsSnap,
      ordersSnap,
      agentRunsSnap,
      deliveriesSnap,
      alertsSnap,
    ] = await Promise.all(COLLECTIONS.map((col) => db.collection(col).get()));

    const meta = metaSnap.data() as CommandCenterState['meta'];
    return {
      meta: {
        ...meta,
        storageMode: 'firestore',
        aiConfigured: this.aiConfigured,
        aiModel: this.aiModel,
      },
      disasters: disastersSnap.docs.map((d) => d.data() as CommandCenterState['disasters'][number]),
      warehouses: warehousesSnap.docs.map((d) => d.data() as CommandCenterState['warehouses'][number]),
      vehicles: vehiclesSnap.docs.map((d) => d.data() as CommandCenterState['vehicles'][number]),
      requests: requestsSnap.docs.map((d) => d.data() as CommandCenterState['requests'][number]),
      orders: ordersSnap.docs.map((d) => d.data() as CommandCenterState['orders'][number]),
      agentRuns: agentRunsSnap.docs.map((d) => d.data() as CommandCenterState['agentRuns'][number]),
      deliveries: deliveriesSnap.docs.map((d) => d.data() as CommandCenterState['deliveries'][number]),
      alerts: alertsSnap.docs.map((d) => d.data() as CommandCenterState['alerts'][number]),
    };
  }

  public async seedScenario(scenarioId: ScenarioId): Promise<CommandCenterState> {
    const fresh = buildScenarioState(
      scenarioId,
      this.getStorageMode(),
      this.aiConfigured,
      this.aiModel
    );

    if (!this.useFirestore || !this.firestoreDb) {
      return this.withMutex(async () => {
        await this.writeLocalState(fresh);
        return fresh;
      });
    }

    const db = this.firestoreDb;
    // Clear existing docs across collections
    for (const col of COLLECTIONS) {
      const snap = await db.collection(col).get();
      if (!snap.empty) {
        const batch = db.batch();
        snap.docs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    }

    const writeBatch = db.batch();
    writeBatch.set(db.collection('meta').doc('system'), fresh.meta);
    fresh.disasters.forEach((item) => writeBatch.set(db.collection('disasters').doc(item.id), item));
    fresh.warehouses.forEach((item) => writeBatch.set(db.collection('warehouses').doc(item.id), item));
    fresh.vehicles.forEach((item) => writeBatch.set(db.collection('vehicles').doc(item.id), item));
    fresh.requests.forEach((item) => writeBatch.set(db.collection('requests').doc(item.id), item));
    fresh.orders.forEach((item) => writeBatch.set(db.collection('orders').doc(item.id), item));
    fresh.agentRuns.forEach((item) => writeBatch.set(db.collection('agentRuns').doc(item.id), item));
    fresh.deliveries.forEach((item) => writeBatch.set(db.collection('deliveries').doc(item.id), item));
    fresh.alerts.forEach((item) => writeBatch.set(db.collection('alerts').doc(item.id), item));
    await writeBatch.commit();

    return fresh;
  }

  /**
   * Executes an atomic read-modify-write update on the command center state.
   * Uses a Firestore transaction in Firestore mode and a serialized mutex in local JSON mode.
   */
  public async updateState<T>(
    mutator: (state: CommandCenterState) => Promise<{ state: CommandCenterState; result: T }> | { state: CommandCenterState; result: T }
  ): Promise<T> {
    if (!this.useFirestore || !this.firestoreDb) {
      return this.withMutex(async () => {
        const current = await this.ensureLocalState();
        const { state: next, result } = await mutator(structuredClone(current));
        await this.writeLocalState(next);
        return result;
      });
    }

    const db = this.firestoreDb;
    return db.runTransaction(async (tx) => {
      const metaRef = db.collection('meta').doc('system');
      const metaSnap = await tx.get(metaRef);
      if (!metaSnap.exists) {
        throw new Error('Database not initialized. Load a demo scenario first.');
      }

      const snaps = await Promise.all(
        COLLECTIONS.map(async (col) => ({
          col,
          docs: await tx.get(db.collection(col)),
        }))
      );

      const current: CommandCenterState = {
        meta: metaSnap.data() as CommandCenterState['meta'],
        disasters: [],
        warehouses: [],
        vehicles: [],
        requests: [],
        orders: [],
        agentRuns: [],
        deliveries: [],
        alerts: [],
      };

      for (const { col, docs } of snaps) {
        (current[col] as unknown[]) = docs.docs.map((d) => d.data());
      }

      const { state: next, result } = await mutator(structuredClone(current));
      next.meta.lastUpdatedAt = new Date().toISOString();
      tx.set(metaRef, next.meta);

      for (const col of COLLECTIONS) {
        const prevMap = new Map((current[col] as Array<{ id: string }>).map((x) => [x.id, x]));
        const nextList = next[col] as Array<{ id: string }>;
        const nextIds = new Set(nextList.map((x) => x.id));

        for (const prevId of prevMap.keys()) {
          if (!nextIds.has(prevId)) {
            tx.delete(db.collection(col).doc(prevId));
          }
        }
        for (const item of nextList) {
          tx.set(db.collection(col).doc(item.id), item);
        }
      }

      return result;
    });
  }
}
