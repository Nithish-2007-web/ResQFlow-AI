import { useState } from 'react';
import {
  Activity,
  Bot,
  Boxes,
  CheckCircle2,
  Compass,
  Cpu,
  Flame,
  Network,
} from 'lucide-react';
import { AgentId, CommandCenterState } from '@shared/domain';
import { StatusBadge } from '../common/Badges';

const AGENT_META: Record<
  AgentId,
  { number: number; title: string; subtitle: string; icon: JSX.Element; color: string }
> = {
  disaster_intelligence: {
    number: 1,
    title: 'Disaster Intelligence Agent',
    subtitle: 'Analyzes disaster reports, simulated weather & affected areas',
    icon: <Flame className="h-5 w-5" />,
    color: 'border-rose-500/40 bg-rose-500/10 text-rose-400',
  },
  supply_management: {
    number: 2,
    title: 'Supply Management Agent',
    subtitle: 'Checks warehouse stock & prevents supply over-allocation',
    icon: <Boxes className="h-5 w-5" />,
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-400',
  },
  route_optimization: {
    number: 3,
    title: 'Route Optimization Agent',
    subtitle: 'Evaluates fleet availability & computes hazard-aware routes',
    icon: <Compass className="h-5 w-5" />,
    color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
  },
  relief_coordination: {
    number: 4,
    title: 'Relief Coordination Agent',
    subtitle: 'Synthesizes proposed relief order for Human Approval Gate',
    icon: <Network className="h-5 w-5" />,
    color: 'border-orange-500/40 bg-orange-500/10 text-orange-400',
  },
};

export function AgentControlCenter({
  state,
  busyAction,
  onRunWorkflow,
  onNavigateTab,
}: {
  state: CommandCenterState;
  busyAction: string | null;
  onRunWorkflow: (requestId: string) => Promise<unknown>;
  onNavigateTab: (tab: string) => void;
}) {
  const eligibleRequests = state.requests.filter(
    (r) => r.status === 'pending' || r.status === 'rejected'
  );
  const [selectedRequestId, setSelectedRequestId] = useState(eligibleRequests[0]?.id || '');
  const [selectedRunId, setSelectedRunId] = useState(state.agentRuns[0]?.id || '');

  const activeRequestId = eligibleRequests.some((r) => r.id === selectedRequestId)
    ? selectedRequestId
    : eligibleRequests[0]?.id || '';

  const activeRun =
    state.agentRuns.find((r) => r.id === selectedRunId) ?? state.agentRuns[0] ?? null;

  const isRunning = Boolean(busyAction && busyAction.startsWith('workflow-'));

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-navy-700 bg-navy-900/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-sky-400" />
              <h2 className="text-lg font-bold text-white">AI Agent Control Center</h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                  state.meta.aiConfigured
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                {state.meta.aiConfigured
                  ? `Server Gemini Active (${state.meta.aiModel})`
                  : 'Rule-Based Fallback (Set GEMINI_API_KEY on Server)'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Watch how the 4 specialized AI agents collaborate through the central orchestrator before presenting a proposed relief order for human approval.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select emergency request for AI Swarm"
              value={activeRequestId}
              onChange={(e) => setSelectedRequestId(e.target.value)}
              disabled={eligibleRequests.length === 0 || isRunning}
              className="max-w-xs rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none disabled:opacity-50"
            >
              {eligibleRequests.length === 0 ? (
                <option value="">No pending requests available</option>
              ) : (
                eligibleRequests.map((r) => (
                  <option key={r.id} value={r.id}>
                    [P{r.priorityScore}] {r.location.label} — {r.urgency.toUpperCase()}
                  </option>
                ))
              )}
            </select>

            <button
              type="button"
              disabled={!activeRequestId || Boolean(busyAction)}
              onClick={() => activeRequestId && onRunWorkflow(activeRequestId)}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              <Bot className="h-4 w-4" />
              {isRunning ? 'Orchestrating 4 Agents...' : 'Run 4-Agent Swarm'}
            </button>
          </div>
        </div>

        {/* Central Orchestration Pipeline Bar */}
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-4">
          {(Object.keys(AGENT_META) as AgentId[]).map((agentId) => {
            const meta = AGENT_META[agentId];
            const step = activeRun?.steps.find((s) => s.agentId === agentId);
            return (
              <div
                key={agentId}
                className={`rounded-lg border p-3 ${
                  step
                    ? 'border-sky-500/40 bg-navy-950'
                    : 'border-navy-700 bg-navy-950/60 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Agent {meta.number}
                  </span>
                  {step ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Activity className="h-4 w-4 text-slate-500" />
                  )}
                </div>
                <p className="mt-1 text-xs font-bold text-white">{meta.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{meta.subtitle}</p>
              </div>
            );
          })}
        </div>
      </div>

      {state.agentRuns.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-700 bg-navy-900/90 px-4 py-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-slate-300">Orchestration Run Log:</span>
            <select
              aria-label="Select AI orchestration run"
              value={activeRun?.id || ''}
              onChange={(e) => setSelectedRunId(e.target.value)}
              className="rounded border border-navy-700 bg-navy-950 px-2.5 py-1.5 text-xs text-white"
            >
              {state.agentRuns.map((run) => {
                const req = state.requests.find((r) => r.id === run.requestId);
                return (
                  <option key={run.id} value={run.id}>
                    {new Date(run.createdAt).toLocaleTimeString()} — {req?.location.label || run.requestId} ({run.status})
                  </option>
                );
              })}
            </select>
          </div>
          {activeRun?.proposedOrderId && (
            <button
              type="button"
              onClick={() => onNavigateTab('workflow')}
              className="rounded-lg bg-orange-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-orange-400"
            >
              Open Proposed Order & Approval Gate →
            </button>
          )}
        </div>
      )}

      {!activeRun ? (
        <div className="rounded-xl border border-dashed border-navy-700 bg-navy-900/50 p-10 text-center">
          <Bot className="mx-auto h-10 w-10 text-sky-400" />
          <h3 className="mt-3 text-base font-bold text-white">No Swarm Run Selected Yet</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
            Select a pending emergency request above and click <strong>Run 4-Agent Swarm</strong> to see live collaboration across Disaster Intelligence, Supply Management, Route Optimization, and Relief Coordination.
          </p>
        </div>
      ) : activeRun.status === 'failed' ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-200">
          Orchestration failed: {activeRun.error}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {activeRun.steps.map((step) => {
            const meta = AGENT_META[step.agentId];
            return (
              <div
                key={step.agentId}
                className="flex flex-col rounded-xl border border-navy-700 bg-navy-900/90 p-5 shadow-lg"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`rounded-lg border p-2.5 ${meta.color}`}>{meta.icon}</div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Agent {meta.number}: {step.agentName}
                      </h3>
                      <p className="text-xs text-slate-400">{step.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        step.mode === 'gemini'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {step.mode === 'gemini' ? 'Gemini AI' : 'Fallback Engine'}
                    </span>
                    <StatusBadge status={step.status} />
                  </div>
                </div>

                <div className="mt-4 space-y-3 text-xs">
                  <div className="rounded-lg border border-navy-700 bg-navy-950/70 p-3">
                    <span className="font-semibold uppercase tracking-wider text-slate-400">
                      Assigned Task
                    </span>
                    <p className="mt-1 text-slate-200">{step.task}</p>
                  </div>

                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
                    <span className="font-semibold uppercase tracking-wider text-sky-300">
                      Decision
                    </span>
                    <p className="mt-1 font-semibold text-white">{step.decision}</p>
                  </div>

                  <div>
                    <span className="font-semibold uppercase tracking-wider text-slate-400">
                      Agent Reasoning
                    </span>
                    <p className="mt-1 leading-relaxed text-slate-300">{step.reasoning}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(step.keyMetrics).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded border border-navy-700 bg-navy-950 px-2.5 py-2"
                      >
                        <div className="text-[11px] text-slate-400">{k}</div>
                        <div className="mt-0.5 font-mono font-semibold text-white">{v}</div>
                      </div>
                    ))}
                  </div>

                  {step.warnings.length > 0 && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-200">
                      <span className="font-bold">Cautions:</span>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {step.warnings.map((w, idx) => (
                          <li key={idx}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
