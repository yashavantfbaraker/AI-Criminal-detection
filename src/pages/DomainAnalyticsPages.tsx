import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Sankey,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Panel, SelectInput, TextInput } from '../components/ui/Primitives';
import { formatDateTime, formatINR } from '../lib/utils';

// 11. Map & Hotspots
export function MapHotspotsPage() {
  const { apiFetch } = useAuth();
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<L.Map | null>(null);
  const [crimeType, setCrimeType] = useState('');
  const [showMovements, setShowMovements] = useState(true);
  const [data, setData] = useState<{
    cases: { id: string; firNumber: string; title: string; crimeType: string; severity: string; district: string; lat: number; lng: number; incidentDate: string; vehicleInvolved: string }[];
    movements: { personId: string; name: string; gang: string; riskScore: number; points: { area: string; lat: number; lng: number; count: number }[]; vehicle: string | null }[];
  } | null>(null);

  useEffect(() => {
    const params = crimeType ? `?crimeType=${encodeURIComponent(crimeType)}` : '';
    apiFetch<typeof data>(`/api/map/hotspots${params}`).then(setData);
  }, [apiFetch, crimeType]);

  useEffect(() => {
    if (!data || !mapRef.current) return;
    if (leafletRef.current) {
      leafletRef.current.remove();
      leafletRef.current = null;
    }

    const map = L.map(mapRef.current).setView([20.2, 76.5], 5);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(map);

    for (const c of data.cases) {
      const color = c.severity === 'Critical' ? '#EF4444' : c.severity === 'High' ? '#F59E0B' : '#3B82F6';
      L.circleMarker([c.lat, c.lng], {
        radius: 7,
        color,
        fillColor: color,
        fillOpacity: 0.75,
        weight: 1.5,
      })
        .bindPopup(
          `<div style="font-size:12px"><strong>${c.firNumber}</strong><br/>${c.title}<br/>Date: ${c.incidentDate}<br/>Vehicle: ${c.vehicleInvolved}</div>`
        )
        .addTo(map);
    }

    if (showMovements) {
      for (const m of data.movements.slice(0, 12)) {
        if (m.points.length >= 2) {
          const latlngs = m.points.map((p) => [p.lat, p.lng] as [number, number]);
          L.polyline(latlngs, { color: '#38BDF8', weight: 1.8, dashArray: '4 4', opacity: 0.75 })
            .bindPopup(`<div style="font-size:12px"><strong>${m.name}</strong><br/>${m.gang}<br/>Vehicle: ${m.vehicle || 'N/A'}</div>`)
            .addTo(map);
        }
      }
    }

    leafletRef.current = map;
    return () => {
      map.remove();
      leafletRef.current = null;
    };
  }, [data, showMovements]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Map & Geospatial Hotspots"
        subtitle="Spatial distribution of FIR incidents, vehicle ANPR sightings, and suspect movement corridors."
      />

      <Panel className="p-4 flex flex-wrap items-center gap-4">
        <SelectInput value={crimeType} onChange={(e) => setCrimeType(e.target.value)} className="text-xs">
          <option value="">All Crime Types</option>
          <option value="Cyber Financial Fraud">Cyber Financial Fraud</option>
          <option value="Mule Account Laundering">Mule Account Laundering</option>
          <option value="Narcotics Distribution">Narcotics Distribution</option>
          <option value="Organized Extortion">Organized Extortion</option>
          <option value="Cargo & Vehicle Hijacking">Cargo & Vehicle Hijacking</option>
        </SelectInput>
        <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={showMovements}
            onChange={(e) => setShowMovements(e.target.checked)}
            className="accent-blue-500"
          />
          Overlay Suspect Movement Vectors
        </label>
        <span className="text-xs text-slate-400 ml-auto font-mono tabular-nums">
          {data?.cases.length ?? 0} plotted incidents
        </span>
      </Panel>

      <Panel className="overflow-hidden">
        <div ref={mapRef} className="h-[580px] w-full" />
      </Panel>
    </div>
  );
}

// 12. Timeline & Event Analysis
export function TimelinePage() {
  const { apiFetch } = useAuth();
  const [searchParams] = useSearchParams();
  const [targetType, setTargetType] = useState<'person' | 'case'>(
    (searchParams.get('type') as 'person' | 'case') || 'person'
  );
  const [targetId, setTargetId] = useState(searchParams.get('id') || 'PER-0001');
  const [events, setEvents] = useState<
    { id: string; timestamp: string; category: string; title: string; detail: string; flagged: boolean }[]
  >([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    apiFetch<{ events: typeof events }>(`/api/timeline/${targetType}/${encodeURIComponent(targetId)}`)
      .then((res) => setEvents(res.events))
      .catch((e) => {
        setEvents([]);
        setError(e.message);
      });
  }, [apiFetch, targetType, targetId]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timeline & Chronological Event Analysis"
        subtitle="Unified chronological sequence of FIR incidents, CDR calls, financial transfers, and field sightings."
      />

      <Panel className="p-4 flex flex-wrap items-center gap-3">
        <SelectInput
          value={targetType}
          onChange={(e) => {
            const nextType = e.target.value as 'person' | 'case';
            setTargetType(nextType);
            setTargetId(nextType === 'person' ? 'PER-0001' : 'CASE-001');
          }}
          className="text-xs"
        >
          <option value="person">Subject Person ID</option>
          <option value="case">FIR Case ID</option>
        </SelectInput>
        <div className="w-56">
          <TextInput
            value={targetId}
            onChange={(e) => setTargetId(e.target.value.toUpperCase())}
            placeholder="PER-0001 or CASE-001"
            className="text-xs font-mono"
          />
        </div>
        <span className="text-xs text-slate-400 font-mono tabular-nums ml-auto">
          {events.length} chronological events
        </span>
      </Panel>

      {error && (
        <div className="p-3 rounded bg-red-950/60 border border-red-800 text-xs text-red-200">{error}</div>
      )}

      <Panel className="divide-y divide-slate-800">
        {events.map((ev) => (
          <div key={ev.id + ev.timestamp} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono text-blue-400">{ev.category}</span>
                <span className="text-slate-600">·</span>
                <span className="font-mono text-slate-500">{ev.id}</span>
                {ev.flagged && <span className="text-red-400 font-semibold">Anomaly Flagged</span>}
              </div>
              <div className="text-sm font-medium text-slate-100">{ev.title}</div>
              <div className="text-xs text-slate-400">{ev.detail}</div>
            </div>
            <div className="font-mono text-xs text-slate-400 shrink-0 tabular-nums">
              {formatDateTime(ev.timestamp)}
            </div>
          </div>
        ))}
      </Panel>
    </div>
  );
}

// 13. Financial Analysis
export function FinancialPage() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<{
    totalTransactions: number;
    totalVolumeINR: number;
    channelBreakdown: { channel: string; volumeINR: number; count: number; flaggedCount: number }[];
    topFanInMules: { account: string; personId: string; personName: string; uniqueSenders: number; totalInINR: number }[];
    topFanOutDistributors: { account: string; personId: string; personName: string; uniqueReceivers: number; totalOutINR: number }[];
    sankey: { nodes: { name: string }[]; links: { source: number; target: number; value: number }[] };
    flaggedTransactions: { id: string; fromAccount: string; toAccount: string; amountINR: number; channel: string; flagReason?: string }[];
  } | null>(null);

  useEffect(() => {
    apiFetch<typeof data>('/api/financial/analytics').then(setData);
  }, [apiFetch]);

  if (!data) return <div className="p-6 text-sm text-slate-400">Loading financial flow analytics...</div>;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Flow & Mule Account Analysis"
        subtitle="2,000 synthetic ledger transactions analyzed for structuring, circular layering, and fan-in/fan-out mule hubs."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Transactions Analyzed</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-slate-50 tabular-nums">
            {data.totalTransactions.toLocaleString('en-IN')}
          </div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Cumulative Flow Volume</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-amber-400 tabular-nums">
            {formatINR(data.totalVolumeINR)}
          </div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Top Fan-In Mule Hub</div>
          <div className="mt-1 text-sm font-semibold text-red-400">
            {data.topFanInMules[0]?.account} ({data.topFanInMules[0]?.uniqueSenders} unique senders)
          </div>
        </Panel>
      </div>

      {/* Sankey Money Flow Diagram */}
      <Panel className="p-5">
        <h2 className="text-sm font-semibold text-slate-100 mb-1">Illicit Funds Layering Sankey Diagram (INR)</h2>
        <p className="text-xs text-slate-400 mb-4">Origin collections → Mule clearing hubs → Shell RTGS pool → Crypto / Hawala exit</p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <Sankey
              data={data.sankey}
              node={{ fill: '#1E293B', stroke: '#3B82F6', strokeWidth: 1 }}
              link={{ stroke: '#3B82F6', strokeOpacity: 0.35 }}
              nodePadding={28}
              margin={{ left: 20, right: 20, top: 10, bottom: 10 }}
            >
              <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', fontSize: '12px' }} />
            </Sankey>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-6 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">Fan-In Mule Accounts (High Unique Senders)</h2>
          <div className="divide-y divide-slate-800 text-xs">
            {data.topFanInMules.map((m) => (
              <div key={m.account} className="py-2 flex items-center justify-between">
                <div>
                  <div className="font-mono text-amber-300">{m.account}</div>
                  <div className="text-slate-400">{m.personName} ({m.personId})</div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-mono text-slate-100">{m.uniqueSenders} senders</div>
                  <div className="font-mono text-slate-400">{formatINR(m.totalInINR)}</div>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="lg:col-span-6 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">Fan-Out Distribution Accounts</h2>
          <div className="divide-y divide-slate-800 text-xs">
            {data.topFanOutDistributors.map((m) => (
              <div key={m.account} className="py-2 flex items-center justify-between">
                <div>
                  <div className="font-mono text-blue-400">{m.account}</div>
                  <div className="text-slate-400">{m.personName} ({m.personId})</div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-mono text-slate-100">{m.uniqueReceivers} receivers</div>
                  <div className="font-mono text-slate-400">{formatINR(m.totalOutINR)}</div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

// 14. Communication Analysis (CDR)
export function CdrPage() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<{
    totalCdrs: number;
    burstCount: number;
    simSwapCount: number;
    nightSpikeCount: number;
    hourlyDistribution: { hour: string; calls: number; anomalies: number }[];
    topPairs: { caller: string; receiver: string; callerName: string; receiverName: string; count: number; totalDur: number }[];
    towerOverlaps: { towerId: string; area: string; uniqueSuspects: number; calls: number }[];
    imeiSwaps: { id: string; callerPhone: string; imei: string; towerArea: string; timestamp: string }[];
  } | null>(null);

  useEffect(() => {
    apiFetch<typeof data>('/api/cdr/analytics').then(setData);
  }, [apiFetch]);

  if (!data) return <div className="p-6 text-sm text-slate-400">Loading CDR telecom analytics...</div>;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communication & CDR Forensics"
        subtitle="5,000 call detail records analyzed for frequency pairs, tower co-location, burst windows, and IMEI/SIM swaps."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Total CDR Rows</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-slate-50 tabular-nums">{data.totalCdrs.toLocaleString()}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Pre-Incident Burst Calls</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-amber-400 tabular-nums">{data.burstCount}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">IMEI / SIM Swaps</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-red-400 tabular-nums">{data.simSwapCount}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Late-Night Spikes (01–04h)</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-blue-400 tabular-nums">{data.nightSpikeCount}</div>
        </Panel>
      </div>

      <Panel className="p-5">
        <h2 className="text-sm font-semibold text-slate-100 mb-3">24-Hour Call Volume vs Anomalous Activity</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.hourlyDistribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
              <XAxis dataKey="hour" stroke="#64748B" fontSize={11} />
              <YAxis stroke="#64748B" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', fontSize: '12px' }} />
              <Bar dataKey="calls" name="Total Calls" fill="#3B82F6" />
              <Bar dataKey="anomalies" name="Flagged Anomalies" fill="#EF4444" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-6 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">Top Call Frequency Pairs</h2>
          <div className="divide-y divide-slate-800 text-xs">
            {data.topPairs.map((p) => (
              <div key={`${p.caller}-${p.receiver}`} className="py-2 flex justify-between">
                <span>{p.callerName} → {p.receiverName}</span>
                <span className="font-mono text-blue-400 tabular-nums">{p.count} calls · {Math.round(p.totalDur / 60)}m</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="lg:col-span-6 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">Cell-Tower Co-Location Overlaps</h2>
          <div className="divide-y divide-slate-800 text-xs">
            {data.towerOverlaps.map((t) => (
              <div key={t.towerId} className="py-2 flex justify-between">
                <span><strong className="font-mono text-slate-200">{t.towerId}</strong> · {t.area}</span>
                <span className="font-mono text-amber-400 tabular-nums">{t.uniqueSuspects} suspects · {t.calls} hits</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
