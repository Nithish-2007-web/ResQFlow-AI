import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  ClipboardList,
  Flame,
  LayoutDashboard,
  Menu,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { ScenarioId } from '@shared/domain';
import { useCommandCenterData } from './hooks/useCommandCenterData';
import { OverviewDashboard } from './components/dashboard/OverviewDashboard';
import { DisasterMonitoring } from './components/disasters/DisasterMonitoring';
import { EmergencyRequestsPanel } from './components/requests/EmergencyRequestsPanel';
import { SupplyInventoryPanel } from './components/inventory/SupplyInventoryPanel';
import { VehicleManagementPanel } from './components/vehicles/VehicleManagementPanel';
import { AgentControlCenter } from './components/agents/AgentControlCenter';
import { AutonomousWorkflowPanel } from './components/workflow/AutonomousWorkflowPanel';
import { DeliveryTrackingPanel } from './components/deliveries/DeliveryTrackingPanel';
import { AnalyticsPanel } from './components/analytics/AnalyticsPanel';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { id: 'disasters', label: 'Disaster Monitoring', icon: <Flame className="h-4 w-4" /> },
  { id: 'requests', label: 'Emergency Requests', icon: <ClipboardList className="h-4 w-4" /> },
  { id: 'inventory', label: 'Supply Inventory', icon: <Package className="h-4 w-4" /> },
  { id: 'vehicles', label: 'Vehicle Management', icon: <Truck className="h-4 w-4" /> },
  { id: 'agents', label: 'AI Agent Control Center', icon: <Bot className="h-4 w-4" /> },
  { id: 'workflow', label: 'Workflow & Approval', icon: <ShieldCheck className="h-4 w-4" /> },
  { id: 'deliveries', label: 'Delivery Tracking', icon: <Activity className="h-4 w-4" /> },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" /> },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const {
    state,
    loading,
    busyAction,
    error,
    toast,
    dismissError,
    dismissToast,
    refreshState,
    switchScenario,
    createRequest,
    runAgentWorkflow,
    submitHumanDecision,
    advanceDelivery,
    updateWarehouseStock,
    updateVehicleStatus,
    acknowledgeAlert,
  } = useCommandCenterData();

  const pendingApprovals =
    state?.orders.filter((o) => o.status === 'pending_approval').length ?? 0;
  const activeDeliveries =
    state?.deliveries.filter((d) => d.status !== 'delivered').length ?? 0;

  const handleSelectTab = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-navy-950 text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Command Center Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col border-r border-navy-700 bg-navy-900 transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-navy-700 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-orange-500 text-sm font-black text-slate-950">
                RQ
              </span>
              <div>
                <h1 className="text-sm font-extrabold tracking-tight text-white">ResQFlow AI</h1>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-sky-400">
                  Logistics Swarm
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            const badge =
              item.id === 'workflow' && pendingApprovals > 0
                ? pendingApprovals
                : item.id === 'deliveries' && activeDeliveries > 0
                ? activeDeliveries
                : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {badge > 0 && (
                  <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-navy-700 p-4 text-[11px] text-slate-400 space-y-1.5">
          <div className="flex items-center justify-between">
            <span>Telemetry Mode:</span>
            <span className="font-bold text-amber-300">SIMULATED</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Persistence:</span>
            <span className="font-mono text-sky-300">
              {state?.meta.storageMode === 'firestore' ? 'FIRESTORE' : 'LOCAL SERVER'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>AI Reasoning:</span>
            <span className="font-mono text-emerald-300">
              {state?.meta.aiConfigured ? 'GEMINI LIVE' : 'FALLBACK'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-navy-700 bg-navy-900/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-navy-700 p-2 text-slate-300 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-sm font-bold text-white sm:text-base">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </h2>
              <p className="text-[11px] text-slate-400">
                Autonomous Emergency Response & Supply Chain Command Center
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {state && (
              <div className="flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-1.5 text-xs">
                <span className="text-slate-400">Scenario:</span>
                <select
                  aria-label="Active disaster scenario"
                  disabled={Boolean(busyAction)}
                  value={state.meta.activeScenario}
                  onChange={(e) => switchScenario(e.target.value as ScenarioId)}
                  className="bg-transparent font-bold uppercase text-orange-300 focus:outline-none"
                >
                  <option value="flood" className="bg-navy-900">
                    Flood
                  </option>
                  <option value="cyclone" className="bg-navy-900">
                    Cyclone
                  </option>
                  <option value="earthquake" className="bg-navy-900">
                    Earthquake
                  </option>
                </select>
              </div>
            )}

            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() =>
                state ? switchScenario(state.meta.activeScenario) : refreshState()
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-500/40 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction ? 'animate-spin text-sky-400' : ''}`} />
              Reset Demo
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200"
            >
              <span>{error}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={refreshState}
                  className="rounded border border-rose-400/50 px-2.5 py-1 font-semibold hover:bg-rose-500/20"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={dismissError}
                  className="text-rose-300 hover:text-white"
                  aria-label="Dismiss error"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {toast && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-xs text-sky-100">
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={dismissToast}
                className="text-sky-300 hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading || !state ? (
            <div className="flex h-72 flex-col items-center justify-center rounded-xl border border-navy-700 bg-navy-900/50 text-center">
              <RefreshCw className="h-8 w-8 animate-spin text-sky-400" />
              <p className="mt-3 text-sm font-semibold text-white">
                Connecting to ResQFlow Command Server...
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Loading disasters, inventory, fleet telemetry, and AI orchestrator status.
              </p>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewDashboard
                  state={state}
                  busyAction={busyAction}
                  onRunWorkflow={runAgentWorkflow}
                  onAcknowledgeAlert={acknowledgeAlert}
                  onNavigateTab={handleSelectTab}
                />
              )}
              {activeTab === 'disasters' && (
                <DisasterMonitoring
                  state={state}
                  busyAction={busyAction}
                  onSwitchScenario={switchScenario}
                />
              )}
              {activeTab === 'requests' && (
                <EmergencyRequestsPanel
                  state={state}
                  busyAction={busyAction}
                  onCreateRequest={createRequest}
                  onRunWorkflow={runAgentWorkflow}
                  onNavigateTab={handleSelectTab}
                />
              )}
              {activeTab === 'inventory' && (
                <SupplyInventoryPanel
                  state={state}
                  busyAction={busyAction}
                  onUpdateStock={updateWarehouseStock}
                />
              )}
              {activeTab === 'vehicles' && (
                <VehicleManagementPanel
                  state={state}
                  busyAction={busyAction}
                  onUpdateVehicleStatus={updateVehicleStatus}
                  onNavigateTab={handleSelectTab}
                />
              )}
              {activeTab === 'agents' && (
                <AgentControlCenter
                  state={state}
                  busyAction={busyAction}
                  onRunWorkflow={runAgentWorkflow}
                  onNavigateTab={handleSelectTab}
                />
              )}
              {activeTab === 'workflow' && (
                <AutonomousWorkflowPanel
                  state={state}
                  busyAction={busyAction}
                  onDecision={submitHumanDecision}
                  onNavigateTab={handleSelectTab}
                />
              )}
              {activeTab === 'deliveries' && (
                <DeliveryTrackingPanel
                  state={state}
                  busyAction={busyAction}
                  onAdvanceDelivery={advanceDelivery}
                />
              )}
              {activeTab === 'analytics' && <AnalyticsPanel state={state} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
