import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageHeader, Panel, SemanticText } from '../components/ui/Primitives';
import type { DashboardSummary } from '../types/domain';
import { formatDateTime } from '../lib/utils';

export function DashboardPage() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState('');
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<L.Map | null>(null);

  useEffect(() => {
    apiFetch<DashboardSummary>('/api/dashboard')
      .then(setData)
      .catch((e) => setError(e.message));
  }, [apiFetch]);

  useEffect(() => {
    if (!data || !mapRef.current) return;
    if (leafletRef.current) {
      leafletRef.current.remove();
      leafletRef.current = null;
    }

    const map = L.map(mapRef.current, { zoomControl: true }).setView([20.5, 76.5], 5);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(map);

    for (const hs of data.hotspots) {
      const radius = 14000 + hs.incidents * 5500;
      L.circle([hs.lat, hs.lng], {
        color: hs.highRiskCount >= 4 ? '#EF4444' : '#F59E0B',
        fillColor: hs.highRiskCount >= 4 ? '#DC2626' : '#D97706',
        fillOpacity: 0.35,
        weight: 1.5,
        radius,
      })
        .bindPopup(
          `<div style="font-size:12px"><strong>${hs.district}</strong><br/>FIR Incidents: ${hs.incidents}<br/>High/Critical: ${hs.highRiskCount}</div>`
        )
        .addTo(map);
    }

    leafletRef.current = map;
    return () => {
      map.remove();
      leafletRef.current = null;
    };
  }, [data]);

  if (error) {
    return <div className="p-4 rounded-md bg-red-950/50 border border-red-800 text-sm text-red-200">{error}</div>;
  }

  if (!data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-14 bg-slate-800/50 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-slate-800/40 rounded-lg" />
          ))}
        </div>
        <div className="h-80 bg-slate-800/40 rounded-lg" />
      </div>
    );
  }

  const kpis = [
    { label: 'Open & Active Cases', value: data.kpis.openCases, sub: 'Across 50 ingested FIRs', link: '/cases' },
    { label: 'Active Pattern Alerts', value: data.kpis.activeAlerts, sub: 'Rules & ML outlier triggers', link: '/patterns' },
    { label: 'Syndicate Networks Mapped', value: data.kpis.networksFound, sub: 'Active multi-district rings', link: '/graph' },
    { label: 'Total Records Ingested', value: data.kpis.recordsIngested.toLocaleString('en-IN'), sub: 'Persons, CDRs, Txns & Intel', link: '/sources' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intelligence Command Dashboard"
        subtitle="Operational overview of active FIR caseloads, criminal syndicates, anomaly triggers, and regional hotspots."
        actions={
          <Link
            to="/graph"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors"
          >
            Open Network Graph
            <ArrowRight className="w-4 h-4" />
          </Link>
        }
      />

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Link key={k.label} to={k.link} className="block group">
            <Panel className="p-4 hover:border-slate-700 transition-colors">
              <div className="text-xs font-medium text-slate-400">{k.label}</div>
              <div className="mt-2 text-2xl font-semibold text-slate-50 font-mono tabular-nums">
                {k.value}
              </div>
              <div className="mt-1 text-xs text-slate-500 group-hover:text-slate-400">{k.sub}</div>
            </Panel>
          </Link>
        ))}
      </div>

      {/* Trends + Hotspot Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <Panel className="lg:col-span-7 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Monthly Crime Category Trends (2026)</h2>
              <p className="text-xs text-slate-400">Incidents correlated across ingested FIRs & intelligence feeds</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.crimeTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="month" stroke="#64748B" fontSize={12} />
                <YAxis stroke="#64748B" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', color: '#F1F5F9', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="cyberFraud" name="Cyber Fraud" stroke="#3B82F6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="narcotics" name="Narcotics" stroke="#F59E0B" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="extortion" name="Extortion" stroke="#EF4444" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="trafficking" name="Trafficking" stroke="#10B981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-5 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Regional Incident Hotspot Layer</h2>
              <p className="text-xs text-slate-400">Circle radius scaled by FIR volume across 8 districts</p>
            </div>
            <Link to="/map" className="text-xs text-blue-400 hover:text-blue-300 whitespace-nowrap">
              Full Map
            </Link>
          </div>
          <div ref={mapRef} className="h-72 w-full rounded-md overflow-hidden border border-slate-800" />
        </Panel>
      </div>

      {/* Top Risk Persons + Latest Alerts + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-4 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-100">Top-Risk Subjects</h2>
            <Link to="/criminals" className="text-xs text-blue-400 hover:text-blue-300">
              View All 500
            </Link>
          </div>
          <div className="divide-y divide-slate-800/80">
            {data.topRiskPersons.map((p) => (
              <Link
                key={p.id}
                to={`/criminals/${p.id}`}
                className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-800/30 -mx-2 px-2 rounded transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-100 truncate">{p.name}</div>
                  <div className="text-xs text-slate-400 truncate">
                    {p.gangOrganization} · {p.district}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-mono font-semibold text-red-400 tabular-nums">{p.riskScore}/100</div>
                  <div className="text-[11px] text-slate-500">{p.arrestBailStatus}</div>
                </div>
              </Link>
            ))}
          </div>
        </Panel>

        <Panel className="lg:col-span-4 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-100">Latest Pattern Alerts</h2>
            <Link to="/patterns" className="text-xs text-blue-400 hover:text-blue-300">
              Triage Queue
            </Link>
          </div>
          <div className="divide-y divide-slate-800/80">
            {data.latestAlerts.map((a) => (
              <div key={a.id} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <SemanticText level={a.severity} label={`${a.severity} · ${a.category}`} />
                  <span className="font-mono text-slate-400 tabular-nums">Score {a.score}</span>
                </div>
                <div className="text-sm text-slate-200 line-clamp-1">{a.title}</div>
                <div className="text-xs text-slate-500">{a.district} · Status: {a.status}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="lg:col-span-4 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-100">Recent Audit Activity</h2>
            <Link to="/admin" className="text-xs text-blue-400 hover:text-blue-300">
              Full Ledger
            </Link>
          </div>
          <div className="divide-y divide-slate-800/80">
            {data.recentAudit.map((log) => (
              <div key={log.id} className="py-2.5 space-y-0.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{log.action} · {log.resourceType}</span>
                  <span className="font-mono text-slate-500 tabular-nums">{log.hash.slice(0, 8)}</span>
                </div>
                <div className="text-xs text-slate-400 line-clamp-1">{log.detail}</div>
                <div className="text-[11px] text-slate-500">{log.actorRole} · {formatDateTime(log.timestamp)}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
