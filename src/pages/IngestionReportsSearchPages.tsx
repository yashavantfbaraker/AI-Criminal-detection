import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import { CheckCircle2, FileDown, Search, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActionButton, PageHeader, Panel, SelectInput, SemanticText, TextInput } from '../components/ui/Primitives';
import type {
  CaseRecord,
  DataSourceRecord,
  DuplicateCandidate,
  OfficerRecord,
  PersonRecord,
  SuspiciousAlert,
  VictimRecord,
} from '../types/domain';
import { formatDateTime } from '../lib/utils';

// 3. Data Sources / Ingestion Center
export function DataSourcesPage() {
  const { apiFetch, user } = useAuth();
  const [sources, setSources] = useState<DataSourceRecord[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState('SRC-02');
  const [payloadText, setPayloadText] = useState('Vikram Deshmukh,+91-9801-107919,MH-02-ZZ-4812,Mumbai Metro\nRohan Kulkarni,+91-9808-115838,AC-MH-40000193,Thane Corridor');
  const [ingestReport, setIngestReport] = useState<string>('');

  const load = async () => {
    const res = await apiFetch<{ sources: DataSourceRecord[]; duplicates: DuplicateCandidate[] }>('/api/sources');
    setSources(res.sources);
    setDuplicates(res.duplicates);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleIngest = async () => {
    setIngestReport('');
    try {
      const res = await apiFetch<{
        validation: { rowsProcessed: number; normalizedPhones: number; entitiesExtracted: number; duplicateMatchesFound: number };
      }>('/api/sources/ingest', {
        method: 'POST',
        body: JSON.stringify({ sourceId: selectedSourceId, samplePayload: payloadText }),
      });
      setIngestReport(
        `Pipeline completed: ${res.validation.rowsProcessed} rows validated, ${res.validation.normalizedPhones} phones normalized, ${res.validation.entitiesExtracted} entities extracted, ${res.validation.duplicateMatchesFound} registry matches resolved.`
      );
      await load();
    } catch (e) {
      setIngestReport(e instanceof Error ? e.message : 'Ingestion failed');
    }
  };

  const handleDuplicate = async (id: string, decision: 'Merged' | 'Split / Distinct') => {
    await apiFetch(`/api/duplicates/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    await load();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPayloadText(reader.result.slice(0, 6000));
    };
    reader.readAsText(file);
  };

  const totalRecords = sources.reduce((s, x) => s + x.recordCount, 0);
  const avgPassRate = sources.length ? (sources.reduce((s, x) => s + x.validationPassRate, 0) / sources.length).toFixed(1) : '0';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Sources & Ingestion Pipeline"
        subtitle="Modular connectors with schema validation, phone/date normalization, entity extraction, duplicate resolution, and source reliability grading (A–D)."
      />

      {/* Data Quality Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Total Ingested Records</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-slate-50 tabular-nums">{totalRecords.toLocaleString()}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Mean Validation Pass Rate</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-emerald-400 tabular-nums">{avgPassRate}%</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Pending Duplicate Reviews</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-amber-400 tabular-nums">
            {duplicates.filter((d) => d.status === 'Pending Review').length}
          </div>
        </Panel>
      </div>

      {/* Interactive Upload & Run Pipeline */}
      <Panel className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Run Ingestion Batch</h2>
            <p className="text-xs text-slate-400">Upload CSV/TXT or paste structured intel rows to execute the 5-stage normalization & graph pipeline.</p>
          </div>
          <div className="flex items-center gap-2">
            <SelectInput value={selectedSourceId} onChange={(e) => setSelectedSourceId(e.target.value)} className="text-xs">
              {sources.map((s) => (
                <option key={s.id} value={s.id}>{s.name} (Grade {s.reliabilityGrade})</option>
              ))}
            </SelectInput>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Load File
              <input type="file" accept=".csv,.txt,.json" onChange={handleFileUpload} className="hidden" />
            </label>
            <ActionButton size="sm" variant="primary" disabled={user?.role === 'Viewer'} onClick={handleIngest}>
              Execute Pipeline
            </ActionButton>
          </div>
        </div>
        <textarea
          value={payloadText}
          onChange={(e) => setPayloadText(e.target.value)}
          rows={3}
          className="w-full bg-[#0B1120] border border-slate-800 rounded p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
        />
        {ingestReport && (
          <div className="p-3 rounded bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {ingestReport}
          </div>
        )}
      </Panel>

      {/* Connector Status Table */}
      <Panel className="overflow-hidden">
        <div className="p-4 border-b border-slate-800 text-sm font-semibold text-slate-100">Configured Source Connectors & Lineage</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0D1526] border-b border-slate-800 text-slate-400">
                <th className="px-4 py-2.5">Source</th>
                <th className="px-4 py-2.5">Connector</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Records</th>
                <th className="px-4 py-2.5 text-right">Pass Rate</th>
                <th className="px-4 py-2.5">Grade</th>
                <th className="px-4 py-2.5">Legal Authorization</th>
                <th className="px-4 py-2.5">Last Sync</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sources.map((s) => (
                <tr key={s.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-2.5 font-medium text-slate-100">{s.name}</td>
                  <td className="px-4 py-2.5 text-slate-400">{s.connectorType}</td>
                  <td className="px-4 py-2.5"><SemanticText level={s.status} /></td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{s.recordCount.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{s.validationPassRate}%</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-400">Grade {s.reliabilityGrade}</td>
                  <td className="px-4 py-2.5 text-slate-400">{s.legalAuthorization}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-500">{formatDateTime(s.lastSync)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Duplicate Merge / Split Resolution */}
      <Panel className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-100">Entity Resolution Queue (Fuzzy + Phonetic + Embedding)</h2>
        <div className="divide-y divide-slate-800 text-xs">
          {duplicates.map((d) => (
            <div key={d.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-medium text-slate-100">
                  {d.primaryName} ({d.primaryPersonId}) ↔ {d.candidateName}
                </div>
                <div className="text-slate-400">
                  Source: {d.candidateSource} · Fuzzy {(d.fuzzyScore * 100).toFixed(0)}% · Phonetic: {d.phoneticMatch ? 'Match' : 'Diff'} · Embedding {(d.embeddingScore * 100).toFixed(0)}% · Combined <strong className="text-amber-300">{(d.combinedConfidence * 100).toFixed(0)}%</strong>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {d.status === 'Pending Review' && user?.role !== 'Viewer' ? (
                  <>
                    <ActionButton size="sm" variant="primary" onClick={() => handleDuplicate(d.id, 'Merged')}>
                      Merge
                    </ActionButton>
                    <ActionButton size="sm" variant="secondary" onClick={() => handleDuplicate(d.id, 'Split / Distinct')}>
                      Keep Split
                    </ActionButton>
                  </>
                ) : (
                  <span className="font-mono text-emerald-400">{d.status}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

// 16. Reports
export function ReportsPage() {
  const { apiFetch } = useAuth();
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState('CASE-001');
  const [schedules, setSchedules] = useState<{ id: string; title: string; cadence: string; scope: string; recipientUnit: string; lastGenerated: string }[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newCadence, setNewCadence] = useState('Weekly Monday 07:00 IST');

  useEffect(() => {
    Promise.all([
      apiFetch<{ items: CaseRecord[] }>('/api/cases'),
      apiFetch<{ items: typeof schedules }>('/api/reports/schedules'),
    ]).then(([cRes, sRes]) => {
      setCases(cRes.items);
      setSchedules(sRes.items);
    });
  }, [apiFetch]);

  const generateCasePdf = async () => {
    const detail = await apiFetch<{
      caseObj: CaseRecord;
      accused: PersonRecord[];
      victims: VictimRecord[];
    }>(`/api/cases/${selectedCaseId}`);
    const doc = new jsPDF();
    doc.setFontSize(15);
    doc.text('NetraGraph — Case Intelligence Dossier', 14, 18);
    doc.setFontSize(10);
    doc.text(`FIR: ${detail.caseObj.firNumber} | Status: ${detail.caseObj.status} | Severity: ${detail.caseObj.severity}`, 14, 26);
    doc.text(`Title: ${detail.caseObj.title}`, 14, 32);
    doc.text(`Location: ${detail.caseObj.locationName} (${detail.caseObj.incidentDate})`, 14, 38);
    doc.text('Summary:', 14, 46);
    const lines = doc.splitTextToSize(detail.caseObj.firSummary, 180);
    doc.text(lines, 14, 52);

    let y = 72;
    doc.text('Key Linked Accused Subjects:', 14, y);
    y += 6;
    for (const acc of detail.accused) {
      doc.text(`- ${acc.name} (${acc.id}) | Gang: ${acc.gangOrganization} | Risk: ${acc.riskScore}/100`, 16, y);
      y += 6;
    }

    y += 4;
    doc.text('Evidence Items:', 14, y);
    y += 6;
    for (const ev of detail.caseObj.evidence) {
      doc.text(`- [${ev.type} / Grade ${ev.reliabilityGrade}] ${ev.description}`, 16, y);
      y += 6;
    }

    y += 8;
    doc.setFontSize(8);
    doc.text('DISCLAIMER: Generated for investigative decision support only. Scores represent analytical leads, not legal proof.', 14, y);
    doc.save(`${detail.caseObj.id}-intelligence-report.pdf`);

    await apiFetch('/api/reports/audit-export', {
      method: 'POST',
      body: JSON.stringify({ reportType: 'CaseDossierPDF', targetId: detail.caseObj.id }),
    });
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item = await apiFetch<(typeof schedules)[0]>('/api/reports/schedules', {
      method: 'POST',
      body: JSON.stringify({ title: newTitle, cadence: newCadence, scope: selectedCaseId }),
    });
    setSchedules((prev) => [item, ...prev]);
    setNewTitle('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intelligence Reports & Scheduled Exports"
        subtitle="Generate audited PDF case intelligence dossiers with accused profiles, evidence lineage, and automated schedules."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-6 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Generate Case Intelligence PDF</h2>
          <SelectInput value={selectedCaseId} onChange={(e) => setSelectedCaseId(e.target.value)} className="w-full text-xs">
            {cases.map((c) => (
              <option key={c.id} value={c.id}>{c.firNumber} — {c.title}</option>
            ))}
          </SelectInput>
          <ActionButton variant="primary" size="sm" onClick={generateCasePdf}>
            <FileDown className="w-3.5 h-3.5" />
            Export Case Intelligence PDF
          </ActionButton>
        </Panel>

        <Panel className="lg:col-span-6 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Schedule Automated Intelligence Digest</h2>
          <form onSubmit={handleSchedule} className="space-y-3 text-xs">
            <TextInput value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Report title..." required />
            <SelectInput value={newCadence} onChange={(e) => setNewCadence(e.target.value)} className="w-full">
              <option value="Daily 18:00 IST">Daily 18:00 IST</option>
              <option value="Weekly Monday 07:00 IST">Weekly Monday 07:00 IST</option>
              <option value="Monthly 1st 08:00 IST">Monthly 1st 08:00 IST</option>
            </SelectInput>
            <ActionButton type="submit" size="sm" variant="secondary">
              Save Schedule
            </ActionButton>
          </form>
        </Panel>
      </div>

      <Panel className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-100">Active Report Schedules</h2>
        <div className="divide-y divide-slate-800 text-xs">
          {schedules.map((s) => (
            <div key={s.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-medium text-slate-100">{s.title}</div>
                <div className="text-slate-400">{s.cadence} · Scope: {s.scope} · Unit: {s.recipientUnit}</div>
              </div>
              <span className="font-mono text-slate-500">Last: {formatDateTime(s.lastGenerated)}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

// 17. Global Search
export function SearchPage() {
  const { apiFetch } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || 'Vikram');
  const [typeFilter, setTypeFilter] = useState('all');
  const [results, setResults] = useState<{
    persons: PersonRecord[];
    cases: CaseRecord[];
    victims: VictimRecord[];
    officers: OfficerRecord[];
    alerts: SuspiciousAlert[];
  } | null>(null);

  const runSearch = async (qVal: string, tVal: string) => {
    if (!qVal.trim()) return;
    const res = await apiFetch<typeof results>(`/api/search?q=${encodeURIComponent(qVal)}&type=${tVal}`);
    setResults(res);
  };

  useEffect(() => {
    const initialQ = searchParams.get('q');
    if (initialQ) setQuery(initialQ);
    runSearch(initialQ || query, typeFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams({ q: query });
    runSearch(query, typeFilter);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Intelligence Search"
        subtitle="Cross-entity search across 500 persons, aliases, phones, vehicles, accounts, 50 FIRs, victims, officers, and alerts."
      />

      <Panel className="p-4">
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[240px]">
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, phone, vehicle, FIR, bank account..." />
          </div>
          <SelectInput value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="text-xs">
            <option value="all">All Entity Types</option>
            <option value="person">Criminals / Suspects</option>
            <option value="case">FIR Cases</option>
            <option value="victim">Victims</option>
            <option value="officer">Officers</option>
            <option value="alert">Alerts</option>
          </SelectInput>
          <ActionButton type="submit" variant="primary" size="sm">
            <Search className="w-3.5 h-3.5" />
            Search
          </ActionButton>
        </form>
      </Panel>

      {results && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Panel className="p-5 space-y-2">
            <h2 className="text-sm font-semibold text-slate-100">Persons ({results.persons.length})</h2>
            <div className="divide-y divide-slate-800 text-xs">
              {results.persons.map((p) => (
                <Link key={p.id} to={`/criminals/${p.id}`} className="py-2 flex justify-between hover:text-blue-300">
                  <span>{p.name} ({p.id}) · {p.phones[0]}</span>
                  <span className="font-mono text-red-400">Risk {p.riskScore}</span>
                </Link>
              ))}
              {results.persons.length === 0 && <div className="py-4 text-slate-500">No matching persons.</div>}
            </div>
          </Panel>

          <Panel className="p-5 space-y-2">
            <h2 className="text-sm font-semibold text-slate-100">FIR Cases ({results.cases.length})</h2>
            <div className="divide-y divide-slate-800 text-xs">
              {results.cases.map((c) => (
                <Link key={c.id} to={`/cases?selected=${c.id}`} className="py-2 flex justify-between hover:text-blue-300">
                  <span>{c.firNumber} — {c.title}</span>
                  <span className="text-slate-400">{c.status}</span>
                </Link>
              ))}
              {results.cases.length === 0 && <div className="py-4 text-slate-500">No matching cases.</div>}
            </div>
          </Panel>

          <Panel className="p-5 space-y-2">
            <h2 className="text-sm font-semibold text-slate-100">Officers ({results.officers.length})</h2>
            <div className="divide-y divide-slate-800 text-xs">
              {results.officers.map((o) => (
                <div key={o.id} className="py-2 flex justify-between">
                  <span>{o.name} ({o.badgeNo})</span>
                  <span className="text-slate-400">{o.specializations.join(', ')}</span>
                </div>
              ))}
              {results.officers.length === 0 && <div className="py-4 text-slate-500">No matching officers.</div>}
            </div>
          </Panel>

          <Panel className="p-5 space-y-2">
            <h2 className="text-sm font-semibold text-slate-100">Alerts & Victims ({results.alerts.length + results.victims.length})</h2>
            <div className="divide-y divide-slate-800 text-xs">
              {results.alerts.map((a) => (
                <Link key={a.id} to="/patterns" className="py-2 flex justify-between hover:text-blue-300">
                  <span>{a.title}</span>
                  <SemanticText level={a.severity} />
                </Link>
              ))}
              {results.victims.map((v) => (
                <div key={v.id} className="py-2 flex justify-between text-slate-300">
                  <span>{v.displayCode} · {v.name}</span>
                  <span>{v.firNumber}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}

// 18. Alerts & Notifications Center
export function AlertsCenterPage() {
  const { apiFetch } = useAuth();
  const [alerts, setAlerts] = useState<SuspiciousAlert[]>([]);
  const [severityFilter, setSeverityFilter] = useState('');

  useEffect(() => {
    const q = severityFilter ? `?severity=${severityFilter}` : '';
    apiFetch<{ items: SuspiciousAlert[] }>(`/api/alerts${q}`).then((r) => setAlerts(r.items));
  }, [apiFetch, severityFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts & Notifications Center"
        subtitle="Real-time operational queue of ML outliers, financial structuring, CDR bursts, and bridge-node detections."
        actions={
          <SelectInput value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="text-xs">
            <option value="">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
          </SelectInput>
        }
      />

      <Panel className="divide-y divide-slate-800">
        {alerts.map((a) => (
          <div key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono text-blue-400">{a.id}</span>
                <span className="text-slate-600">·</span>
                <SemanticText level={a.severity} />
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">{a.category}</span>
              </div>
              <div className="text-sm font-medium text-slate-100">{a.title}</div>
              <div className="text-xs text-slate-400">{a.recommendedNextStep}</div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <SemanticText level={a.status} />
              <Link
                to="/patterns"
                className="px-3 py-1.5 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                Inspect & Triage
              </Link>
            </div>
          </div>
        ))}
      </Panel>
    </div>
  );
}
