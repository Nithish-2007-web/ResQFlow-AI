import React, { useMemo, useState } from 'react';
import { Bot, PlusCircle, Send } from 'lucide-react';
import {
  CommandCenterState,
  CreateRequestInput,
  CreateRequestSchema,
  EMPTY_SUPPLIES,
  SUPPLY_CATEGORIES,
  SupplyQuantities,
  UrgencyLevel,
  totalSupplyUnits,
} from '@shared/domain';
import { SeverityBadge, StatusBadge } from '../common/Badges';

export function EmergencyRequestsPanel({
  state,
  busyAction,
  onCreateRequest,
  onRunWorkflow,
  onNavigateTab,
}: {
  state: CommandCenterState;
  busyAction: string | null;
  onCreateRequest: (input: CreateRequestInput) => Promise<unknown>;
  onRunWorkflow: (requestId: string) => Promise<unknown>;
  onNavigateTab: (tab: string) => void;
}) {
  const defaultDisaster = state.disasters[0];

  const [disasterId, setDisasterId] = useState(defaultDisaster?.id || '');
  const [title, setTitle] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [lat, setLat] = useState(
    defaultDisaster ? Number((defaultDisaster.location.lat + 0.025).toFixed(4)) : 13.06
  );
  const [lng, setLng] = useState(
    defaultDisaster ? Number((defaultDisaster.location.lng + 0.025).toFixed(4)) : 80.25
  );
  const [peopleAffected, setPeopleAffected] = useState(180);
  const [urgency, setUrgency] = useState<UrgencyLevel>('high');
  const [supplies, setSupplies] = useState<SupplyQuantities>({
    food_packets: 150,
    drinking_water: 350,
    medicines: 40,
    blankets: 80,
    first_aid_kits: 30,
  });
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const selectedDisasterId =
    state.disasters.some((d) => d.id === disasterId) ? disasterId : defaultDisaster?.id || '';

  // Aggregate max single-warehouse stock for beginner-friendly guidance
  const maxAvailablePerCategory = useMemo(() => {
    const maxMap: SupplyQuantities = { ...EMPTY_SUPPLIES };
    for (const wh of state.warehouses) {
      for (const { key } of SUPPLY_CATEGORIES) {
        maxMap[key] = Math.max(maxMap[key], wh.available[key]);
      }
    }
    return maxMap;
  }, [state.warehouses]);

  const sortedRequests = useMemo(
    () => [...state.requests].sort((a, b) => b.priorityScore - a.priorityScore),
    [state.requests]
  );

  const handleDisasterChange = (nextId: string) => {
    setDisasterId(nextId);
    const d = state.disasters.find((item) => item.id === nextId);
    if (d) {
      setLat(Number((d.location.lat + 0.02).toFixed(4)));
      setLng(Number((d.location.lng + 0.02).toFixed(4)));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = CreateRequestSchema.safeParse({
      disasterId: selectedDisasterId,
      title,
      requesterName,
      location: {
        lat: Number(lat),
        lng: Number(lng),
        label: locationLabel,
      },
      peopleAffected: Number(peopleAffected),
      urgency,
      requiredSupplies: supplies,
      notes,
    });

    if (!parsed.success) {
      setFormError(parsed.error.errors.map((err) => err.message).join(' • '));
      return;
    }

    const res = await onCreateRequest(parsed.data);
    if (res) {
      setTitle('');
      setLocationLabel('');
      setNotes('');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-navy-700 bg-navy-900/90 p-5 xl:col-span-5"
      >
        <div className="flex items-center gap-2">
          <PlusCircle className="h-5 w-5 text-sky-400" />
          <h2 className="text-base font-bold text-white">Create Emergency Relief Request</h2>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200"
          >
            {formError}
          </div>
        )}

        <div>
          <label htmlFor="req-disaster" className="block text-xs font-semibold text-slate-300">
            Linked Disaster Event
          </label>
          <select
            id="req-disaster"
            value={selectedDisasterId}
            onChange={(e) => handleDisasterChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
          >
            {state.disasters.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.severity.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="req-title" className="block text-xs font-semibold text-slate-300">
            Request Title
          </label>
          <input
            id="req-title"
            type="text"
            placeholder="e.g. Riverside Relief Camp — Drinking Water & Medical Kits"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="req-requester" className="block text-xs font-semibold text-slate-300">
              Requester / Warden
            </label>
            <input
              id="req-requester"
              type="text"
              placeholder="e.g. Coordinator Maya"
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="req-location" className="block text-xs font-semibold text-slate-300">
              Location Name
            </label>
            <input
              id="req-location"
              type="text"
              placeholder="e.g. Sector 7 High School"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="req-lat" className="block text-xs font-semibold text-slate-300">
              Lat (Simulated)
            </label>
            <input
              id="req-lat"
              type="number"
              step="0.0001"
              value={lat}
              onChange={(e) => setLat(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="req-lng" className="block text-xs font-semibold text-slate-300">
              Lng (Simulated)
            </label>
            <input
              id="req-lng"
              type="number"
              step="0.0001"
              value={lng}
              onChange={(e) => setLng(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="req-people" className="block text-xs font-semibold text-slate-300">
              People Affected
            </label>
            <input
              id="req-people"
              type="number"
              min={1}
              value={peopleAffected}
              onChange={(e) => setPeopleAffected(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="req-urgency" className="block text-xs font-semibold text-slate-300">
              Urgency
            </label>
            <select
              id="req-urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
              className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-2.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-navy-700 bg-navy-950/70 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-sky-300">Required Supplies</span>
            <span className="font-mono text-slate-400">
              Total: {totalSupplyUnits(supplies)} units
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {SUPPLY_CATEGORIES.map(({ key, label, unit }) => (
              <div key={key}>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <label htmlFor={`supply-${key}`}>{label}</label>
                  <span>Max depot: {maxAvailablePerCategory[key]}</span>
                </div>
                <input
                  id={`supply-${key}`}
                  type="number"
                  min={0}
                  value={supplies[key]}
                  onChange={(e) =>
                    setSupplies((prev) => ({
                      ...prev,
                      [key]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="mt-1 w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                  aria-label={`${label} (${unit})`}
                />
              </div>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="req-notes" className="block text-xs font-semibold text-slate-300">
            Field Notes (Optional)
          </label>
          <textarea
            id="req-notes"
            rows={2}
            placeholder="Road access constraints, vulnerable groups, medical needs..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={busyAction === 'create-request'}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-orange-400 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {busyAction === 'create-request' ? 'Submitting Request...' : 'Submit Emergency Request'}
        </button>
      </form>

      <div className="space-y-4 rounded-xl border border-navy-700 bg-navy-900/90 p-5 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Prioritized Emergency Requests</h2>
            <p className="text-xs text-slate-400">
              Sorted highest priority first. Launch the 4-Agent AI Swarm on any pending request.
            </p>
          </div>
          <span className="rounded-full border border-navy-700 bg-navy-950 px-3 py-1 text-xs font-semibold text-slate-300">
            {sortedRequests.length} Requests
          </span>
        </div>

        <div className="space-y-3">
          {sortedRequests.map((req) => {
            const isRunning = busyAction === `workflow-${req.id}`;
            return (
              <div
                key={req.id}
                className="rounded-lg border border-navy-700 bg-navy-950/70 p-4 transition hover:border-sky-500/30"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-xs font-bold text-sky-300">
                        Priority {req.priorityScore}/100
                      </span>
                      <SeverityBadge level={req.urgency} />
                      <StatusBadge status={req.status} />
                    </div>
                    <h3 className="text-sm font-bold text-white">{req.title}</h3>
                    <p className="text-xs text-slate-400">
                      Location: <span className="text-slate-200">{req.location.label}</span> •{' '}
                      {req.peopleAffected.toLocaleString()} people affected • By {req.requesterName}
                    </p>
                  </div>

                  <div>
                    {req.status === 'pending' || req.status === 'rejected' ? (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={async () => {
                          const res = await onRunWorkflow(req.id);
                          if (res) onNavigateTab('agents');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                      >
                        <Bot className="h-4 w-4" />
                        {isRunning ? 'Agents Analyzing...' : 'Analyze & Propose Order'}
                      </button>
                    ) : req.status === 'awaiting_approval' ? (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('workflow')}
                        className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-orange-400"
                      >
                        Open Approval Gate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('deliveries')}
                        className="rounded-lg border border-navy-700 bg-navy-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-navy-700"
                      >
                        View Delivery
                      </button>
                    )}
                  </div>
                </div>

                {req.notes && <p className="mt-2 text-xs text-slate-300">{req.notes}</p>}

                <div className="mt-3 flex flex-wrap gap-2">
                  {SUPPLY_CATEGORIES.map(({ key, shortLabel, unit }) => (
                    <span
                      key={key}
                      className="rounded border border-navy-700 bg-navy-900 px-2 py-1 text-[11px] text-slate-300"
                    >
                      {shortLabel}: <strong className="text-white">{req.requiredSupplies[key]}</strong>{' '}
                      {unit}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
