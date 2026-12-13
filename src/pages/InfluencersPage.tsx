import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActionButton, PageHeader, Panel } from '../components/ui/Primitives';
import type { InfluencerMetric } from '../types/domain';

interface DisruptionResult {
  removedIds: string[];
  baselineComponents: number;
  postComponents: number;
  baselineLargestComponent: number;
  postLargestComponent: number;
  largestComponentDropPct: number;
  isolatedNodes: number;
  severedEdges: number;
  remainingEdges: number;
}

export function InfluencersPage() {
  const { apiFetch } = useAuth();
  const [influencers, setInfluencers] = useState<InfluencerMetric[]>([]);
  const [selected, setSelected] = useState<InfluencerMetric | null>(null);
  const [disruptIds, setDisruptIds] = useState<string[]>([]);
  const [disruption, setDisruption] = useState<DisruptionResult | null>(null);

  useEffect(() => {
    apiFetch<{ items: InfluencerMetric[] }>('/api/influencers').then((res) => {
      setInfluencers(res.items);
      if (res.items.length > 0) {
        setSelected(res.items[0]);
        setDisruptIds([res.items[0].personId]);
      }
    });
  }, [apiFetch]);

  useEffect(() => {
    if (disruptIds.length === 0) {
      setDisruption(null);
      return;
    }
    apiFetch<DisruptionResult>('/api/influencers/disrupt', {
      method: 'POST',
      body: JSON.stringify({ removedIds: disruptIds }),
    }).then(setDisruption);
  }, [apiFetch, disruptIds]);

  const toggleDisrupt = (id: string) => {
    setDisruptIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Key Influencers & Disruption Simulation"
        subtitle="Centrality ranking (Degree, Betweenness, Closeness, PageRank) with counterfactual node-removal fragmentation modeling."
      />

      {/* Disruption Simulator */}
      <Panel className="p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              Network Disruption Simulation
            </h2>
            <p className="text-xs text-slate-400">
              Select target nodes below to simulate arrest/interdiction and measure syndicate fragmentation.
            </p>
          </div>
          {disruptIds.length > 0 && (
            <ActionButton size="sm" variant="secondary" onClick={() => setDisruptIds([])}>
              Clear Selected ({disruptIds.length})
            </ActionButton>
          )}
        </div>

        {disruption ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3 rounded bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">Largest Cell Drop</div>
                <div className="mt-1 text-xl font-mono font-semibold text-amber-400 tabular-nums">
                  -{disruption.largestComponentDropPct}%
                </div>
                <div className="text-[11px] text-slate-500">
                  {disruption.baselineLargestComponent} → {disruption.postLargestComponent} nodes
                </div>
              </div>
              <div className="p-3 rounded bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">Components Split</div>
                <div className="mt-1 text-xl font-mono font-semibold text-slate-100 tabular-nums">
                  {disruption.baselineComponents} → {disruption.postComponents}
                </div>
                <div className="text-[11px] text-slate-500">Disconnected subgraphs</div>
              </div>
              <div className="p-3 rounded bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">Isolated Operatives</div>
                <div className="mt-1 text-xl font-mono font-semibold text-emerald-400 tabular-nums">
                  {disruption.isolatedNodes}
                </div>
                <div className="text-[11px] text-slate-500">Cut off from command</div>
              </div>
              <div className="p-3 rounded bg-[#0B1120] border border-slate-800">
                <div className="text-xs text-slate-400">Edges Severed</div>
                <div className="mt-1 text-xl font-mono font-semibold text-red-400 tabular-nums">
                  {disruption.severedEdges}
                </div>
                <div className="text-[11px] text-slate-500">{disruption.remainingEdges} ties remain</div>
              </div>
            </div>

            <div className="lg:col-span-5 h-36">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { metric: 'Largest Cluster', Before: disruption.baselineLargestComponent, After: disruption.postLargestComponent },
                    { metric: 'Active Edges', Before: disruption.remainingEdges + disruption.severedEdges, After: disruption.remainingEdges },
                  ]}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="metric" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', fontSize: '12px' }} />
                  <Bar dataKey="Before" fill="#475569" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="After" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-400">Check one or more persons in the table below to run disruption simulation.</div>
        )}
      </Panel>

      {/* Ranked Table + Explain Why Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-8 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0D1526] text-xs text-slate-400">
                  <th className="px-3 py-3">Simulate</th>
                  <th className="px-3 py-3">Subject</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3 text-right">Degree</th>
                  <th className="px-3 py-3 text-right">Betweenness</th>
                  <th className="px-3 py-3 text-right">Closeness</th>
                  <th className="px-3 py-3 text-right">PageRank</th>
                  <th className="px-3 py-3 text-right">Composite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {influencers.slice(0, 25).map((inf) => (
                  <tr
                    key={inf.personId}
                    onClick={() => setSelected(inf)}
                    className={`cursor-pointer hover:bg-slate-800/40 ${
                      selected?.personId === inf.personId ? 'bg-blue-950/30' : ''
                    }`}
                  >
                    <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={disruptIds.includes(inf.personId)}
                        onChange={() => toggleDisrupt(inf.personId)}
                        className="accent-amber-500 cursor-pointer"
                        aria-label={`Include ${inf.name} in disruption simulation`}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-100">{inf.name}</div>
                      <div className="text-xs text-slate-400">{inf.gang}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs font-medium text-amber-300">{inf.roleLabel}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{inf.degree}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{inf.betweenness.toFixed(3)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{inf.closeness.toFixed(3)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{inf.pageRank.toFixed(3)}</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-blue-400 tabular-nums">
                      {inf.compositeScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="lg:col-span-4 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Explain Why Panel</h2>
          {selected ? (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-blue-400 font-mono">{selected.personId} · {selected.roleLabel}</div>
                <div className="text-base font-semibold text-slate-50 mt-0.5">{selected.name}</div>
                <div className="text-xs text-slate-400">{selected.gang}</div>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{selected.explanation}</p>
              <div className="space-y-2 pt-3 border-t border-slate-800 text-xs">
                <div className="text-slate-400 font-medium">Metric Decomposition</div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Betweenness (35% weight)</span>
                  <span className="font-mono text-slate-200 tabular-nums">{(selected.betweenness * 100).toFixed(1)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">PageRank (25% weight)</span>
                  <span className="font-mono text-slate-200 tabular-nums">{(selected.pageRank * 100).toFixed(1)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Degree Ties (25% weight)</span>
                  <span className="font-mono text-slate-200 tabular-nums">{selected.degree} direct links</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Closeness (15% weight)</span>
                  <span className="font-mono text-slate-200 tabular-nums">{(selected.closeness * 100).toFixed(1)}%</span>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-800">
                <Link
                  to={`/criminals/${selected.personId}`}
                  className="block w-full text-center px-3 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white"
                >
                  Open Full Criminal Dossier
                </Link>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">Select any influencer row to inspect explanation.</div>
          )}
        </Panel>
      </div>
    </div>
  );
}
