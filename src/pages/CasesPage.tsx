import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ActionButton, PageHeader, Panel, SelectInput, SemanticText, TextInput } from '../components/ui/Primitives';
import type { CaseRecord, CaseStatus, OfficerRecord, PersonRecord, VictimRecord } from '../types/domain';
import { formatDateTime } from '../lib/utils';

const STATUSES: CaseStatus[] = ['Open', 'Under Investigation', 'Chargesheeted', 'Closed'];

export function CasesPage() {
  const { apiFetch, user } = useAuth();
  const [searchParams] = useSearchParams();
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string>(searchParams.get('selected') || 'CASE-001');
  const [detail, setDetail] = useState<{
    caseObj: CaseRecord;
    accused: PersonRecord[];
    victims: VictimRecord[];
    assignedOfficer: OfficerRecord | null;
    linkedCases: CaseRecord[];
  } | null>(null);
  const [noteText, setNoteText] = useState('');

  const loadList = async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (q) params.set('q', q);
    const res = await apiFetch<{ items: CaseRecord[] }>(`/api/cases?${params.toString()}`);
    setCases(res.items);
  };

  const loadDetail = async (id: string) => {
    const res = await apiFetch<typeof detail>(`/api/cases/${id}`);
    setDetail(res);
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, q]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const handleStatusChange = async (newStatus: CaseStatus) => {
    if (!detail) return;
    await apiFetch(`/api/cases/${detail.caseObj.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
    await Promise.all([loadList(), loadDetail(detail.caseObj.id)]);
  };

  const handleToggleTask = async (taskId: string) => {
    if (!detail) return;
    await apiFetch(`/api/cases/${detail.caseObj.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ toggleTaskId: taskId }),
    });
    await loadDetail(detail.caseObj.id);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !noteText.trim()) return;
    await apiFetch(`/api/cases/${detail.caseObj.id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ text: noteText }),
    });
    setNoteText('');
    await loadDetail(detail.caseObj.id);
  };

  const canEdit = user?.role === 'Admin' || user?.role === 'Senior Officer' || user?.role === 'Investigator';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Case Management & FIR Dossiers"
        subtitle="50 active and closed FIR records with evidence lineage, tasks, linked cases, and officer assignment."
      />

      <Panel className="p-4 flex flex-wrap gap-3">
        <div className="w-72">
          <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search FIR, title, district..." className="text-xs" />
        </div>
        <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs">
          <option value="">All Workflow Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </SelectInput>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-4 divide-y divide-slate-800 max-h-[680px] overflow-y-auto">
          {cases.map((c) => (
            <div
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`p-3.5 cursor-pointer hover:bg-slate-800/40 ${
                selectedId === c.id ? 'bg-blue-950/30' : ''
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-blue-400">{c.firNumber}</span>
                <SemanticText level={c.severity} />
              </div>
              <div className="mt-1 text-sm font-medium text-slate-100 line-clamp-1">{c.title}</div>
              <div className="mt-1 text-xs text-slate-400">
                {c.district} · {c.status}
              </div>
            </div>
          ))}
        </Panel>

        <Panel className="lg:col-span-8 p-5 space-y-5">
          {detail ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <div className="text-xs font-mono text-blue-400">
                    {detail.caseObj.firNumber} · {detail.caseObj.crimeType} · Grade {detail.caseObj.reliabilityGrade}
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-slate-50">{detail.caseObj.title}</h2>
                  <div className="mt-1 text-xs text-slate-400">
                    {detail.caseObj.locationName} · Incident: {detail.caseObj.incidentDate}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <SelectInput
                    disabled={!canEdit}
                    value={detail.caseObj.status}
                    onChange={(e) => handleStatusChange(e.target.value as CaseStatus)}
                    className="text-xs"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </SelectInput>
                  <Link
                    to={`/officers?caseId=${detail.caseObj.id}`}
                    className="px-3 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white whitespace-nowrap"
                  >
                    Suggest Best Officer
                  </Link>
                </div>
              </div>

              <div className="p-3.5 rounded bg-[#0B1120] border border-slate-800 text-sm text-slate-300 leading-relaxed">
                {detail.caseObj.firSummary}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded bg-[#0B1120] border border-slate-800 space-y-2">
                  <div className="font-semibold text-slate-200">Accused Suspects ({detail.accused.length})</div>
                  {detail.accused.map((acc) => (
                    <div key={acc.id} className="flex justify-between">
                      <Link to={`/criminals/${acc.id}`} className="text-blue-400 hover:underline">
                        {acc.name}
                      </Link>
                      <span className="font-mono text-red-400">Risk {acc.riskScore}</span>
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded bg-[#0B1120] border border-slate-800 space-y-2">
                  <div className="font-semibold text-slate-200">Assigned Command & Team</div>
                  {detail.assignedOfficer ? (
                    <div className="text-slate-200">
                      Lead: {detail.assignedOfficer.name} ({detail.assignedOfficer.badgeNo})
                    </div>
                  ) : (
                    <div className="text-amber-400">No lead officer assigned yet</div>
                  )}
                  <div className="text-slate-400">
                    Victims Linked: {detail.victims.length} ({detail.victims.map((v) => v.displayCode).join(', ')})
                  </div>
                </div>
              </div>

              {/* Evidence & Tasks */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold text-slate-300">Evidence Lineage</div>
                  {detail.caseObj.evidence.map((ev) => (
                    <div key={ev.id} className="p-2.5 rounded bg-[#0B1120] border border-slate-800">
                      <div className="font-medium text-slate-200">{ev.type} · Grade {ev.reliabilityGrade}</div>
                      <div className="text-slate-400">{ev.description}</div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-slate-300">Investigative Tasks</div>
                  {detail.caseObj.tasks.map((tsk) => (
                    <label key={tsk.id} className="flex items-start gap-2 p-2.5 rounded bg-[#0B1120] border border-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tsk.done}
                        disabled={!canEdit}
                        onChange={() => handleToggleTask(tsk.id)}
                        className="mt-0.5 accent-blue-500"
                      />
                      <span className={tsk.done ? 'line-through text-slate-500' : 'text-slate-200'}>{tsk.title}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div className="text-xs font-semibold text-slate-300">Case Notes</div>
                {user?.role !== 'Viewer' && (
                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <TextInput
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add investigative note..."
                      className="text-xs"
                    />
                    <ActionButton type="submit" size="sm" variant="primary">
                      Add Note
                    </ActionButton>
                  </form>
                )}
                <div className="space-y-2 text-xs">
                  {detail.caseObj.notes.map((n) => (
                    <div key={n.id} className="p-2.5 rounded bg-[#0B1120] border border-slate-800">
                      <div className="flex justify-between text-slate-400 mb-1">
                        <span className="font-medium text-slate-200">{n.author}</span>
                        <span className="font-mono">{formatDateTime(n.timestamp)}</span>
                      </div>
                      <div className="text-slate-300">{n.text}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-400">Select a case from the left queue.</div>
          )}
        </Panel>
      </div>
    </div>
  );
}
