import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CommandCenterState } from '@shared/domain';
import { EmergencyRequestsPanel } from '../components/requests/EmergencyRequestsPanel';
import { AutonomousWorkflowPanel } from '../components/workflow/AutonomousWorkflowPanel';
import { OverviewDashboard } from '../components/dashboard/OverviewDashboard';

// Mock Leaflet map in jsdom tests to isolate dashboard KPI & alert verification
vi.mock('../components/map/CommandMap', () => ({
  CommandMap: () => <div data-testid="mock-command-map">Command Map</div>,
}));

function makeMockState(): CommandCenterState {
  const now = new Date().toISOString();
  return {
    meta: {
      activeScenario: 'flood',
      storageMode: 'local_json',
      aiConfigured: false,
      aiModel: 'rule-based-engine',
      lastUpdatedAt: now,
    },
    disasters: [
      {
        id: 'dis-1',
        scenarioId: 'flood',
        name: 'Test Flash Flood',
        type: 'flood',
        severity: 'critical',
        status: 'active',
        location: { lat: 13.04, lng: 80.23, label: 'Basin' },
        affectedRadiusKm: 10,
        affectedPopulation: 20000,
        weather: {
          condition: 'Heavy Rain (Simulated)',
          windSpeedKph: 50,
          rainfallMmHr: 75,
          temperatureC: 26,
          visibilityKm: 2,
          summary: 'Simulated flood rain.',
          dataSource: 'simulated',
          updatedAt: now,
        },
        riskLevel: 'extreme',
        hazardNotes: ['Simulated hazard'],
        reportedAt: now,
        dataSource: 'simulated',
      },
    ],
    warehouses: [
      {
        id: 'wh-1',
        name: 'Central Depot',
        location: { lat: 13.08, lng: 80.17, label: 'Central Depot' },
        status: 'operational',
        available: {
          food_packets: 1000,
          drinking_water: 2000,
          medicines: 300,
          blankets: 500,
          first_aid_kits: 200,
        },
        reserved: {
          food_packets: 0,
          drinking_water: 0,
          medicines: 0,
          blankets: 0,
          first_aid_kits: 0,
        },
        dataSource: 'simulated',
      },
    ],
    vehicles: [
      {
        id: 'veh-1',
        callSign: 'RESQ-AMP-01',
        type: 'Amphibious Support Unit',
        status: 'available',
        capacityUnits: 1500,
        location: { lat: 13.08, lng: 80.17, label: 'Central Depot' },
        assignedWarehouseId: 'wh-1',
        dataSource: 'simulated',
      },
    ],
    requests: [
      {
        id: 'req-low',
        disasterId: 'dis-1',
        title: 'Low Priority Supply Drop',
        requesterName: 'Officer A',
        location: { lat: 13.02, lng: 80.21, label: 'North Gate' },
        peopleAffected: 40,
        urgency: 'low',
        priorityScore: 28,
        requiredSupplies: {
          food_packets: 20,
          drinking_water: 40,
          medicines: 5,
          blankets: 10,
          first_aid_kits: 5,
        },
        notes: '',
        status: 'pending',
        createdAt: now,
        updatedAt: now,
        dataSource: 'simulated',
      },
      {
        id: 'req-crit',
        disasterId: 'dis-1',
        title: 'Critical Hospital Support',
        requesterName: 'Dr. B',
        location: { lat: 13.05, lng: 80.24, label: 'City Clinic' },
        peopleAffected: 450,
        urgency: 'critical',
        priorityScore: 98,
        requiredSupplies: {
          food_packets: 100,
          drinking_water: 200,
          medicines: 40,
          blankets: 50,
          first_aid_kits: 20,
        },
        notes: '',
        status: 'awaiting_approval',
        activeOrderId: 'ord-1',
        createdAt: now,
        updatedAt: now,
        dataSource: 'simulated',
      },
    ],
    orders: [
      {
        id: 'ord-1',
        requestId: 'req-crit',
        disasterId: 'dis-1',
        warehouseId: 'wh-1',
        warehouseName: 'Central Depot',
        vehicleId: 'veh-1',
        vehicleCallSign: 'RESQ-AMP-01',
        allocatedSupplies: {
          food_packets: 100,
          drinking_water: 200,
          medicines: 40,
          blankets: 50,
          first_aid_kits: 20,
        },
        route: {
          from: { lat: 13.08, lng: 80.17, label: 'Central Depot' },
          to: { lat: 13.05, lng: 80.24, label: 'City Clinic' },
          waypoints: [
            { lat: 13.08, lng: 80.17 },
            { lat: 13.05, lng: 80.24 },
          ],
          distanceKm: 9.4,
          estimatedMinutes: 18,
          hazardRisk: 'moderate',
          avoidedHazards: ['Bypassed flood channel'],
          routeSummary: 'Simulated route',
          dataSource: 'simulated',
        },
        priorityScore: 98,
        status: 'pending_approval',
        humanApproval: { required: true, status: 'pending' },
        agentRunId: 'run-1',
        createdAt: now,
        updatedAt: now,
        dataSource: 'simulated',
      },
    ],
    agentRuns: [],
    deliveries: [],
    alerts: [
      {
        id: 'alt-1',
        severity: 'critical',
        title: 'Simulated Surge Warning',
        message: 'High water levels.',
        source: 'Simulated Feed',
        acknowledged: false,
        createdAt: now,
        dataSource: 'simulated',
      },
    ],
  };
}

describe('ResQFlow Command Center UI', () => {
  it('renders all 6 overview KPI cards and pending human approval alert', () => {
    const state = makeMockState();
    render(
      <OverviewDashboard
        state={state}
        busyAction={null}
        onRunWorkflow={vi.fn()}
        onAcknowledgeAlert={vi.fn()}
        onNavigateTab={vi.fn()}
      />
    );

    expect(screen.getByText('Total Active Disasters')).toBeInTheDocument();
    expect(screen.getByText('Total Emergency Requests')).toBeInTheDocument();
    expect(screen.getByText('Available Relief Supplies')).toBeInTheDocument();
    expect(screen.getByText('Active Delivery Vehicles')).toBeInTheDocument();
    expect(screen.getByText('Completed Deliveries')).toBeInTheDocument();
    expect(screen.getByText('Critical Alerts')).toBeInTheDocument();
    expect(screen.getByText(/Human Approval Required/i)).toBeInTheDocument();
  });

  it('sorts requests by priority score and validates request form inputs', () => {
    const state = makeMockState();
    const onCreate = vi.fn().mockResolvedValue(null);

    render(
      <EmergencyRequestsPanel
        state={state}
        busyAction={null}
        onCreateRequest={onCreate}
        onRunWorkflow={vi.fn()}
        onNavigateTab={vi.fn()}
      />
    );

    // Priority 98 appears before Priority 28
    const headings = screen.getAllByRole('heading', { level: 3 });
    expect(headings[0]).toHaveTextContent('Critical Hospital Support');
    expect(headings[1]).toHaveTextContent('Low Priority Supply Drop');

    // Submitting empty form triggers validation alert
    fireEvent.click(screen.getByRole('button', { name: /Submit Emergency Request/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();

    // Fill valid fields and submit
    fireEvent.change(screen.getByLabelText(/Request Title/i), {
      target: { value: 'Harbor Relief Shelter Water Drop' },
    });
    fireEvent.change(screen.getByLabelText(/Requester \/ Warden/i), {
      target: { value: 'Warden Kiran' },
    });
    fireEvent.change(screen.getByLabelText(/Location Name/i), {
      target: { value: 'Harbor Pier 4' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Emergency Request/i }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it('triggers human approval decision callback from the Human Approval Gate', () => {
    const state = makeMockState();
    const onDecision = vi.fn().mockResolvedValue({});

    render(
      <AutonomousWorkflowPanel
        state={state}
        busyAction={null}
        onDecision={onDecision}
        onNavigateTab={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Approve & Dispatch/i }));
    expect(onDecision).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ord-1',
        decision: 'approved',
        reviewedBy: 'Duty Commander Alex',
      })
    );
  });
});
