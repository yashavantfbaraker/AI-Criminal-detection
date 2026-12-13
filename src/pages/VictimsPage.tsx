import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Eye, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActionButton, DataTable, type DataTableColumnDef, PageHeader, Panel, TextInput } from '../components/ui/Primitives';
import type { VictimRecord } from '../types/domain';
import { formatINR } from '../lib/utils';

interface VictimAnalytics {
  totalVictims: number;
  repeatVictimsCount: number;
  targetingProfiles: { profile: string; count: number; totalLoss: number }[];
  districtClusters: { district: string; count: number; repeatCount: number; underReportingIndex: string }[];
  relationBreakdown: { relation: string; count: number }[];
  serialOffenders: { personId: string; name: string; victimCount: number }[];
}

export function VictimsPage() {
  const { apiFetch, user } = useAuth();
  const [victims, setVictims] = useState<VictimRecord[]>([]);
  const [analytics, setAnalytics] = useState<VictimAnalytics | null>(null);
  const [selected, setSelected] = useState<VictimRecord | null>(null);
  const [q, setQ] = useState('');
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'records' | 'analytics'>('records');
  const [auditNotice, setAuditNotice] = useState('');

  const load = async () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (repeatOnly) params.set('repeatOnly', 'true');
    const [vRes, aRes] = await Promise.all([
      apiFetch<{ items: VictimRecord[] }>(`/api/victims?${params.toString()}`),
      apiFetch<VictimAnalytics>('/api/victims/analytics/summary'),
    ]);
    setVictims(vRes.items);
    setAnalytics(aRes);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, repeatOnly, user?.role]);

  const handleUnmask = async (victimId: string) => {
    setAuditNotice('');
    try {
      const unmasked = await apiFetch<VictimRecord>(`/api/victims/${victimId}/unmask`, { method: 'POST' });
      setSelected(unmasked);
      setVictims((prev) => prev.map((v) => (v.id === victimId ? unmasked : v)));
      setAuditNotice(`Unmask action logged to immutable SHA-256 audit ledger for ${unmasked.displayCode}.`);
    } catch (e) {
      setAuditNotice(e instanceof Error ? e.message : 'Unmask denied');
    }
  };

  const columns = useMemo<DataTableColumnDef<VictimRecord>[]>(
    () => [
      {
        accessorKey: 'displayCode',
        header: 'Victim ID',
        cell: (info) => <span className="font-mono text-xs text-blue-400">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'name',
        header: 'Identity (Role-Masked)',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-slate-100">{row.original.name}</div>
            <div className="text-xs text-slate-500">
              {row.original.age} yrs · {row.original.occupation}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'firNumber',
        header: 'Case / Crime',
        cell: ({ row }) => (
          <div>
            <div className="font-mono text-xs text-slate-200">{row.original.firNumber}</div>
            <div className="text-xs text-slate-400">{row.original.crimeType}</div>
          </div>
        ),
      },
      {
        accessorKey: 'targetingProfile',
        header: 'Targeting Profile',
        cell: (info) => <span className="text-xs text-slate-300">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'lossAmountINR',
        header: 'Loss',
        cell: (info) => <span className="font-mono text-xs tabular-nums">{formatINR(Number(info.getValue()))}</span>,
      },
      {
        accessorKey: 'repeatVictim',
        header: 'Repeat Flag',
        cell: ({ row }) =>
          row.original.repeatVictim ? (
            <span className="text-xs font-semibold text-amber-400">Repeat ({row.original.priorIncidentsCount}x)</span>
          ) : (
            <span className="text-xs text-slate-500">Single</span>
          ),
      },
      {
        accessorKey: 'protectionStatus',
        header: 'Protection',
        cell: (info) => <span className="text-xs text-slate-300">{String(info.getValue())}</span>,
      },
    ],
    []
  );

  const canUnmask = user?.role === 'Admin' || user?.role === 'Senior Officer' || user?.role === 'Investigator';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Victim Records & Protection Analytics"
        subtitle="Role-masked victim registry with repeat-victimization detection, targeting profiles, and under-reporting indicators."
        actions={
          <div className="flex items-center gap-1 p-1 bg-[#0D1526] border border-slate-800 rounded-md">
            <button
              onClick={() => setViewMode('records')}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                viewMode === 'records' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Victim Registry
            </button>
            <button
              onClick={() => setViewMode('analytics')}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                viewMode === 'analytics' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Victim Analytics
            </button>
          </div>
        }
      />

      {auditNotice && (
        <div className="p-3 rounded bg-amber-950/50 border border-amber-800/70 text-xs text-amber-200">
          {auditNotice}
        </div>
      )}

      {viewMode === 'records' ? (
        <div className="space-y-4">
          <Panel className="p-4 flex flex-wrap items-center gap-4">
            <div className="w-72">
              <TextInput
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search Victim ID, FIR, crime, profile..."
                className="text-xs"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={repeatOnly}
                onChange={(e) => setRepeatOnly(e.target.checked)}
                className="accent-amber-500"
              />
              Repeat Victims Only
            </label>
            <span className="text-xs text-slate-500 ml-auto">
              Active Role: <strong className="text-slate-300">{user?.role}</strong>{' '}
              {canUnmask ? '(Unmask Authorized)' : '(PII Masked by Policy)'}
            </span>
          </Panel>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className={selected ? 'lg:col-span-8' : 'lg:col-span-12'}>
              <DataTable data={victims} columns={columns} pageSize={12} onRowClick={setSelected} />
            </div>

            {selected && (
              <Panel className="lg:col-span-4 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-blue-400">{selected.displayCode}</span>
                  <button onClick={() => setSelected(null)} className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer">
                    Close
                  </button>
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-50">{selected.name}</h2>
                  <div className="text-xs text-slate-400">
                    {selected.gender} · {selected.age} yrs · {selected.occupation}
                  </div>
                </div>
                <div className="space-y-2 text-xs border-y border-slate-800 py-3">
                  <div className="flex justify-between"><span className="text-slate-500">Phone:</span><span className="font-mono">{selected.phone}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Gov ID:</span><span className="font-mono">{selected.govId}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-slate-500">Address:</span><span className="text-right">{selected.address}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Relation to Accused:</span><span>{selected.relationToAccused}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Injury Severity:</span><span>{selected.injurySeverity}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Protection:</span><span className="text-emerald-400">{selected.protectionStatus}</span></div>
                </div>
                <div className="text-xs text-slate-300">{selected.followUpNotes}</div>
                {selected.masked && (
                  <ActionButton size="sm" variant="secondary" className="w-full" onClick={() => handleUnmask(selected.id)}>
                    <Eye className="w-3.5 h-3.5" />
                    Request Audited Unmask
                  </ActionButton>
                )}
              </Panel>
            )}
          </div>
        </div>
      ) : (
        analytics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Panel className="p-4">
                <div className="text-xs text-slate-400">Total Victims Logged</div>
                <div className="mt-1 text-2xl font-mono font-semibold text-slate-50 tabular-nums">{analytics.totalVictims}</div>
              </Panel>
              <Panel className="p-4">
                <div className="text-xs text-slate-400">Repeat Victims Detected</div>
                <div className="mt-1 text-2xl font-mono font-semibold text-amber-400 tabular-nums">{analytics.repeatVictimsCount}</div>
              </Panel>
              <Panel className="p-4">
                <div className="text-xs text-slate-400">Top Serial Suspect Overlap</div>
                <div className="mt-1 text-sm font-semibold text-red-400">{analytics.serialOffenders[0]?.name} ({analytics.serialOffenders[0]?.victimCount} victims)</div>
              </Panel>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Panel className="lg:col-span-6 p-5">
                <h2 className="text-sm font-semibold text-slate-100 mb-3">Common Targeting Profiles</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.targetingProfiles} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis type="number" stroke="#64748B" fontSize={11} />
                      <YAxis dataKey="profile" type="category" stroke="#94A3B8" fontSize={11} width={150} />
                      <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', fontSize: '12px' }} />
                      <Bar dataKey="count" name="Victims" fill="#3B82F6" radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Panel>

              <Panel className="lg:col-span-6 p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  District Under-Reporting & Repeat Clusters
                </h2>
                <div className="divide-y divide-slate-800 text-xs">
                  {analytics.districtClusters.map((d) => (
                    <div key={d.district} className="py-2 flex items-center justify-between">
                      <div>
                        <span className="font-medium text-slate-200">{d.district}</span>
                        <span className="ml-2 text-slate-500">{d.count} victims · {d.repeatCount} repeat</span>
                      </div>
                      <span className={d.underReportingIndex.includes('High') ? 'text-amber-400' : 'text-emerald-400'}>
                        {d.underReportingIndex}
                      </span>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          </div>
        )
      )}
    </div>
  );
}
