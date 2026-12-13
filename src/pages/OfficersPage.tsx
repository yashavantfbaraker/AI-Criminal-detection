import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActionButton, PageHeader, Panel, SelectInput } from '../components/ui/Primitives';
import type { CaseRecord, OfficerRecord, OfficerRecommendation } from '../types/domain';

export function OfficersPage() {
  const { apiFetch, user } = useAuth();
  const [searchParams] = useSearchParams();
  const [officers, setOfficers] = useState<OfficerRecord[]>([]);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState(searchParams.get('caseId') || 'CASE-001');
  const [recData, setRecData] = useState<{
    caseObj: CaseRecord;
    recommendations: OfficerRecommendation[];
    suggestedTeam: { role: string; officer: OfficerRecord; rationale: string }[];
  } | null>(null);
  const [selectedOfficer, setSelectedOfficer] = useState<OfficerRecord | null>(null);
  const [assignMsg, setAssignMsg] = useState('');

  useEffect(() => {
    Promise.all([
      apiFetch<{ items: OfficerRecord[] }>('/api/officers'),
      apiFetch<{ items: CaseRecord[] }>('/api/cases'),
    ]).then(([oRes, cRes]) => {
      setOfficers(oRes.items);
      setCases(cRes.items);
      if (oRes.items.length > 0) setSelectedOfficer(oRes.items[0]);
    });
  }, [apiFetch]);

  useEffect(() => {
    if (!selectedCaseId) return;
    apiFetch<typeof recData>(`/api/officers/recommend/${selectedCaseId}`).then(setRecData);
  }, [apiFetch, selectedCaseId]);

  const handleAssign = async (officerId: string, officerName: string) => {
    setAssignMsg('');
    try {
      await apiFetch(`/api/cases/${selectedCaseId}`, {
        method: 'PATCH',
        body: JSON.stringify({ assignedOfficerId: officerId }),
      });
      setAssignMsg(`Assigned ${officerName} as Lead Investigator for ${recData?.caseObj.firNumber}. Logged to audit ledger.`);
      const [oRes, rRes] = await Promise.all([
        apiFetch<{ items: OfficerRecord[] }>('/api/officers'),
        apiFetch<typeof recData>(`/api/officers/recommend/${selectedCaseId}`),
      ]);
      setOfficers(oRes.items);
      setRecData(rRes);
    } catch (e) {
      setAssignMsg(e instanceof Error ? e.message : 'Assignment failed');
    }
  };

  const canAssign = user?.role === 'Admin' || user?.role === 'Senior Officer' || user?.role === 'Investigator';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Officer Directory & Case Match Engine"
        subtitle="40 synthetic officers scored by specialization, MO closure success, regional knowledge, language, and live workload."
      />

      {/* Fairness Governance Notice */}
      <Panel className="p-4 flex items-start gap-3 text-xs text-slate-300">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-100">Fairness & Decision-Support Notice:</strong> Officer recommendations are strictly advisory and computed solely from professional performance factors (specialization match, historical MO closure rate, regional familiarity, language, capacity, and availability)—never from personal attributes such as religion, caste, or gender. Supervising officers make the final assignment decision.
        </div>
      </Panel>

      {assignMsg && (
        <div className="p-3 rounded bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {assignMsg}
        </div>
      )}

      {/* Suggest Best Officer Engine */}
      <Panel className="p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Suggest Best Officer & Team for Case</h2>
            <p className="text-xs text-slate-400">Select an active FIR to evaluate all 40 officers and view top 5 matches.</p>
          </div>
          <SelectInput
            value={selectedCaseId}
            onChange={(e) => setSelectedCaseId(e.target.value)}
            className="text-xs min-w-[280px]"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.firNumber} — {c.title}
              </option>
            ))}
          </SelectInput>
        </div>

        {recData && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-3">
              {recData.recommendations.map((rec, idx) => (
                <div
                  key={rec.officer.id}
                  onClick={() => setSelectedOfficer(rec.officer)}
                  className="p-4 rounded-md bg-[#0B1120] border border-slate-800 hover:border-slate-700 cursor-pointer space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-blue-400 font-mono">
                        Rank #{idx + 1} · {rec.officer.badgeNo} · {rec.officer.unit}
                      </div>
                      <div className="text-sm font-semibold text-slate-100">{rec.officer.name}</div>
                      <div className="text-xs text-slate-400">{rec.explanation}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-lg font-mono font-semibold text-emerald-400 tabular-nums">
                          {rec.matchPercentage}%
                        </div>
                        <div className="text-[11px] text-slate-500">Match Score</div>
                      </div>
                      {canAssign && (
                        <ActionButton
                          size="sm"
                          variant="primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAssign(rec.officer.id, rec.officer.name);
                          }}
                        >
                          Assign
                        </ActionButton>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-[11px] pt-2 border-t border-slate-800/80 tabular-nums">
                    <div><span className="text-slate-500">Spec:</span> <span className="font-mono">{rec.factors.specialization}%</span></div>
                    <div><span className="text-slate-500">MO Hist:</span> <span className="font-mono">{rec.factors.moHistory}%</span></div>
                    <div><span className="text-slate-500">Region:</span> <span className="font-mono">{rec.factors.region}%</span></div>
                    <div><span className="text-slate-500">Lang:</span> <span className="font-mono">{rec.factors.language}%</span></div>
                    <div><span className="text-slate-500">Capacity:</span> <span className="font-mono">{rec.factors.workload}%</span></div>
                    <div><span className="text-slate-500">Avail:</span> <span className="font-mono">{rec.factors.availabilitySeniority}%</span></div>
                  </div>
                </div>
              ))}
            </div>

            {/* Suggested 3-Officer Task Team */}
            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-md bg-[#0B1120] border border-slate-800 space-y-3">
                <h3 className="text-xs font-semibold text-slate-200">Recommended 3-Member Task Team</h3>
                {recData.suggestedTeam.map((member) => (
                  <div key={member.role} className="pt-2 border-t border-slate-800/80 text-xs space-y-0.5">
                    <div className="text-blue-400 font-medium">{member.role}</div>
                    <div className="text-slate-100 font-medium">{member.officer.name}</div>
                    <div className="text-slate-400">{member.rationale}</div>
                  </div>
                ))}
              </div>

              {selectedOfficer && (
                <div className="p-4 rounded-md bg-[#0B1120] border border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-200">
                    Case-Type Strengths — {selectedOfficer.name}
                  </div>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={selectedOfficer.caseTypeStrengths}>
                        <PolarGrid stroke="#1E293B" />
                        <PolarAngleAxis dataKey="category" stroke="#94A3B8" fontSize={10} />
                        <Radar dataKey="score" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.35} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Panel>

      {/* Officer Performance & Workload Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-5 p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-3">Top 10 Officers — Active Caseload vs Capacity</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={officers.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="badgeNo" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', fontSize: '12px' }} />
                <Bar dataKey="currentWorkload" name="Active Cases" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="maxCapacity" name="Max Capacity" fill="#334155" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-7 overflow-hidden">
          <div className="p-4 border-b border-slate-800 text-sm font-semibold text-slate-100">
            Complete Officer Directory ({officers.length})
          </div>
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0D1526] border-b border-slate-800 text-slate-400">
                  <th className="px-3 py-2.5">Officer</th>
                  <th className="px-3 py-2.5">Specializations</th>
                  <th className="px-3 py-2.5 text-right">Closure %</th>
                  <th className="px-3 py-2.5 text-right">Avg Days</th>
                  <th className="px-3 py-2.5 text-right">Workload</th>
                  <th className="px-3 py-2.5">Availability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {officers.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setSelectedOfficer(o)}
                    className="hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-100 flex items-center gap-1.5">
                        {o.name}
                        {o.awards.length > 0 && <Award className="w-3 h-3 text-amber-400" />}
                      </div>
                      <div className="text-slate-500">{o.badgeNo} · {o.yearsOfService}y exp</div>
                    </td>
                    <td className="px-3 py-2 text-slate-300">{o.specializations.join(', ')}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{Math.round(o.closureRate * 100)}%</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{o.avgDaysToClose}d</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{o.currentWorkload}/{o.maxCapacity}</td>
                    <td className="px-3 py-2 text-slate-300">{o.availability}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
