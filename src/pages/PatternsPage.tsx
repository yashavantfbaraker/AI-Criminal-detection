import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ActionButton, PageHeader, Panel, SelectInput, SemanticText, TextInput } from '../components/ui/Primitives';
import type { AlertCategory, AlertStatus, OfficerRecord, SuspiciousAlert } from '../types/domain';
import { formatDateTime } from '../lib/utils';

export function PatternsPage() {
  const { apiFetch, user } = useAuth();
  const [alerts, setAlerts] = useState<SuspiciousAlert[]>([]);
  const [officers, setOfficers] = useState<OfficerRecord[]>([]);
  const [selected, setSelected] = useState<SuspiciousAlert | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [feedbackNote, setFeedbackNote] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const params = new URLSearchParams();
    if (categoryFilter) params.set('category', categoryFilter);
    if (statusFilter) params.set('status', statusFilter);
    const [aRes, oRes] = await Promise.all([
      apiFetch<{ items: SuspiciousAlert[] }>(`/api/alerts?${params.toString()}`),
      apiFetch<{ items: OfficerRecord[] }>('/api/officers'),
    ]);
    setAlerts(aRes.items);
    setOfficers(oRes.items);
    if (!selected && aRes.items.length > 0) setSelected(aRes.items[0]);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryFilter, statusFilter]);

  const updateAlert = async (id: string, patch: { status?: AlertStatus; assignedOfficerId?: string | null }) => {
    setMsg('');
    try {
      const updated = await apiFetch<SuspiciousAlert>(`/api/alerts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
      if (selected?.id === id) setSelected(updated);
      setMsg('Alert triage updated and recorded in audit log.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Update failed');
    }
  };

  const submitFeedback = async (verdict: 'Confirmed' | 'False positive') => {
    if (!selected) return;
    setMsg('');
    try {
      const updated = await apiFetch<SuspiciousAlert>(`/api/alerts/${selected.id}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ verdict, note: feedbackNote }),
      });
      setAlerts((prev) => prev.map((a) => (a.id === selected.id ? updated : a)));
      setSelected(updated);
      setFeedbackNote('');
      setMsg(`Investigator feedback (${verdict}) recorded for model calibration.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Feedback failed');
    }
  };

  const categories: AlertCategory[] = ['Financial', 'Communication', 'Behavioral/Network', 'Case-Based', 'ML Outlier'];
  const statuses: AlertStatus[] = ['New', 'Reviewing', 'Confirmed', 'False positive'];
  const canEdit = user?.role !== 'Viewer';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suspicious Pattern Detection"
        subtitle="Explainable rule-based and Isolation Forest / DBSCAN outlier alerts across financial, telecom, network, and case data."
      />

      <Panel className="p-4 flex flex-wrap items-center gap-3">
        <SelectInput value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="text-xs">
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </SelectInput>
        <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
          <option value="">All Statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </SelectInput>
        {msg && <span className="text-xs text-emerald-400 ml-auto">{msg}</span>}
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-7 divide-y divide-slate-800/80 overflow-hidden">
          {alerts.map((a) => (
            <div
              key={a.id}
              onClick={() => setSelected(a)}
              className={`p-4 cursor-pointer hover:bg-slate-800/40 transition-colors ${
                selected?.id === a.id ? 'bg-blue-950/30' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-400">{a.id}</span>
                  <span className="text-slate-600">·</span>
                  <SemanticText level={a.severity} />
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-300">{a.category}</span>
                </div>
                <div className="flex items-center gap-3">
                  <SemanticText level={a.status} />
                  <span className="font-mono text-slate-300 tabular-nums">Score {a.score}</span>
                </div>
              </div>
              <div className="mt-1.5 text-sm font-medium text-slate-100">{a.title}</div>
              <div className="mt-1 text-xs text-slate-400 line-clamp-2">{a.explanation}</div>
            </div>
          ))}
        </Panel>

        <Panel className="lg:col-span-5 p-5 space-y-4">
          {selected ? (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-blue-400">{selected.id} · {selected.category}</span>
                <span className="text-slate-500">{formatDateTime(selected.createdAt)}</span>
              </div>
              <h2 className="text-base font-semibold text-slate-50">{selected.title}</h2>
              <div className="p-3 rounded bg-[#0B1120] border border-slate-800 text-xs space-y-1">
                <div className="text-slate-400">Rule / ML Model Triggered</div>
                <div className="font-mono text-amber-300">{selected.ruleOrModel}</div>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{selected.explanation}</p>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">Supporting Evidence Records</div>
                <div className="divide-y divide-slate-800/80 border border-slate-800 rounded bg-[#0B1120]">
                  {selected.supportingRecords.map((sr) => (
                    <div key={sr.id} className="px-3 py-2 text-xs flex justify-between gap-2">
                      <span className="font-mono text-blue-400 shrink-0">{sr.id}</span>
                      <span className="text-slate-300 text-right">{sr.summary}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded bg-[#0B1120] border border-slate-800 text-xs space-y-1">
                <div className="text-slate-400 font-medium">Recommended Next Step (Human Review Required)</div>
                <div className="text-slate-200">{selected.recommendedNextStep}</div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Triage Status</label>
                  <SelectInput
                    disabled={!canEdit}
                    value={selected.status}
                    onChange={(e) => updateAlert(selected.id, { status: e.target.value as AlertStatus })}
                    className="w-full text-xs"
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </SelectInput>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Assigned Officer</label>
                  <SelectInput
                    disabled={!canEdit}
                    value={selected.assignedOfficerId || ''}
                    onChange={(e) => updateAlert(selected.id, { assignedOfficerId: e.target.value || null })}
                    className="w-full text-xs"
                  >
                    <option value="">Unassigned</option>
                    {officers.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </SelectInput>
                </div>
              </div>

              {canEdit && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="text-xs font-medium text-slate-400">Model Feedback Loop</div>
                  <TextInput
                    value={feedbackNote}
                    onChange={(e) => setFeedbackNote(e.target.value)}
                    placeholder="Optional analyst rationale for training feedback..."
                    className="text-xs"
                  />
                  <div className="flex gap-2">
                    <ActionButton size="sm" variant="primary" className="flex-1" onClick={() => submitFeedback('Confirmed')}>
                      Confirm Lead
                    </ActionButton>
                    <ActionButton size="sm" variant="secondary" className="flex-1" onClick={() => submitFeedback('False positive')}>
                      Mark False Positive
                    </ActionButton>
                  </div>
                </div>
              )}

              {selected.entityIds.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-2 text-xs">
                  <span className="text-slate-500">Linked Subjects:</span>
                  {selected.entityIds.map((eid) => (
                    <Link key={eid} to={`/criminals/${eid}`} className="font-mono text-blue-400 hover:underline">
                      {eid}
                    </Link>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-slate-400">Select an alert to inspect supporting evidence.</div>
          )}
        </Panel>
      </div>
    </div>
  );
}
