import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Plus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ActionButton,
  DataTable,
  type DataTableColumnDef,
  PageHeader,
  Panel,
  SelectInput,
  TextInput,
} from '../components/ui/Primitives';
import type { CaseRecord, CdrRecord, PersonRecord, TransactionRecord } from '../types/domain';
import { formatDateTime, formatINR } from '../lib/utils';

export function CriminalsListPage() {
  const { apiFetch, user } = useAuth();
  const navigate = useNavigate();
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [q, setQ] = useState('');
  const [gang, setGang] = useState('');
  const [status, setStatus] = useState('');
  const [showModal, setShowModal] = useState(false);

  // Add/Edit form state
  const [formName, setFormName] = useState('');
  const [formDistrict, setFormDistrict] = useState('Mumbai Metro');
  const [formAge, setFormAge] = useState('34');
  const [formPhone, setFormPhone] = useState('');
  const [formVehicle, setFormVehicle] = useState('');
  const [formGang, setFormGang] = useState('Western Corridor Cyber Syndicate');
  const [formStatus, setFormStatus] = useState<PersonRecord['arrestBailStatus']>('Suspect');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  const load = async () => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (gang) params.set('gang', gang);
    if (status) params.set('status', status);
    const res = await apiFetch<{ items: PersonRecord[] }>(`/api/persons?${params.toString()}`);
    setPersons(res.items);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, gang, status]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formName.trim()) {
      setFormError('Full name is required.');
      return;
    }
    try {
      const created = await apiFetch<PersonRecord>('/api/persons', {
        method: 'POST',
        body: JSON.stringify({
          name: formName,
          district: formDistrict,
          age: Number(formAge),
          phones: formPhone ? [formPhone] : [],
          vehicles: formVehicle ? [formVehicle] : [],
          gangOrganization: formGang,
          arrestBailStatus: formStatus,
          notes: formNotes,
        }),
      });
      setShowModal(false);
      setFormName('');
      setFormPhone('');
      setFormVehicle('');
      setFormNotes('');
      navigate(`/criminals/${created.id}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const columns = useMemo<DataTableColumnDef<PersonRecord>[]>(
    () => [
      {
        accessorKey: 'id',
        header: 'ID',
        cell: (info) => <span className="font-mono text-xs text-blue-400">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'name',
        header: 'Name & Aliases',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-slate-100">{row.original.name}</div>
            <div className="text-xs text-slate-500">{row.original.aliases.join(', ') || 'No alias'}</div>
          </div>
        ),
      },
      {
        accessorKey: 'district',
        header: 'District',
        cell: (info) => <span className="text-xs text-slate-300">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'phones',
        header: 'Primary Phone',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-300">{row.original.phones[0] || '—'}</span>
        ),
      },
      {
        accessorKey: 'gangOrganization',
        header: 'Gang / Organization',
        cell: (info) => <span className="text-xs text-slate-300">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'arrestBailStatus',
        header: 'Status',
        cell: (info) => <span className="text-xs text-slate-200">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'pastCasesCount',
        header: 'Cases',
        cell: (info) => <span className="font-mono text-xs tabular-nums">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'riskScore',
        header: 'Risk Score',
        cell: ({ row }) => {
          const score = row.original.riskScore;
          const color = score >= 80 ? 'text-red-400' : score >= 60 ? 'text-amber-400' : 'text-emerald-400';
          return <span className={`font-mono font-semibold tabular-nums ${color}`}>{score}/100</span>;
        },
      },
    ],
    []
  );

  const canCreate = user?.role === 'Admin' || user?.role === 'Senior Officer' || user?.role === 'Investigator';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Criminal Records Registry"
        subtitle="500 synthetic suspect profiles with criminal history patterns, MO clustering, and transparent risk scoring."
        actions={
          canCreate && (
            <ActionButton variant="primary" size="sm" onClick={() => setShowModal(true)}>
              <Plus className="w-3.5 h-3.5" />
              Add Criminal Record
            </ActionButton>
          )
        }
      />

      <Panel className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <TextInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, ID, phone, vehicle, crime..."
          className="text-xs"
        />
        <SelectInput value={gang} onChange={(e) => setGang(e.target.value)} className="text-xs">
          <option value="">All Gangs / Organizations</option>
          <option value="Western Corridor Cyber Syndicate">Western Corridor Cyber Syndicate</option>
          <option value="Deccan Mule Clearing Ring">Deccan Mule Clearing Ring</option>
          <option value="Konkan Coastal Logistics Cartel">Konkan Coastal Logistics Cartel</option>
          <option value="Metro Transit Narcotics Cell">Metro Transit Narcotics Cell</option>
          <option value="Vindhya Hawala & Extortion Group">Vindhya Hawala & Extortion Group</option>
          <option value="Independent / Unaffiliated">Independent / Unaffiliated</option>
        </SelectInput>
        <SelectInput value={status} onChange={(e) => setStatus(e.target.value)} className="text-xs">
          <option value="">All Arrest / Bail Statuses</option>
          <option value="In Custody">In Custody</option>
          <option value="On Bail">On Bail</option>
          <option value="Wanted / Absconding">Wanted / Absconding</option>
          <option value="Chargesheeted">Chargesheeted</option>
          <option value="Suspect">Suspect</option>
        </SelectInput>
      </Panel>

      <DataTable
        data={persons}
        columns={columns}
        pageSize={15}
        onRowClick={(row) => navigate(`/criminals/${row.id}`)}
      />

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <Panel className="w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-50">New Criminal Record Entry</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && (
              <div className="p-2.5 rounded bg-red-950/60 border border-red-800 text-xs text-red-200">{formError}</div>
            )}
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Full Name *</label>
                  <TextInput value={formName} onChange={(e) => setFormName(e.target.value)} required />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Age</label>
                  <TextInput type="number" min={18} max={90} value={formAge} onChange={(e) => setFormAge(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">District</label>
                  <SelectInput value={formDistrict} onChange={(e) => setFormDistrict(e.target.value)} className="w-full">
                    <option value="Mumbai Metro">Mumbai Metro</option>
                    <option value="Pune Urban">Pune Urban</option>
                    <option value="Thane Corridor">Thane Corridor</option>
                    <option value="Bengaluru South">Bengaluru South</option>
                    <option value="Delhi NCR">Delhi NCR</option>
                  </SelectInput>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Status</label>
                  <SelectInput
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as PersonRecord['arrestBailStatus'])}
                    className="w-full"
                  >
                    <option value="Suspect">Suspect</option>
                    <option value="Wanted / Absconding">Wanted / Absconding</option>
                    <option value="On Bail">On Bail</option>
                    <option value="In Custody">In Custody</option>
                  </SelectInput>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Phone Number</label>
                  <TextInput value={formPhone} onChange={(e) => setFormPhone(e.target.value)} placeholder="+91-98XX-XXXXXX" />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Vehicle Plate</label>
                  <TextInput value={formVehicle} onChange={(e) => setFormVehicle(e.target.value)} placeholder="MH-02-ZZ-1234" />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Gang / Organization</label>
                <TextInput value={formGang} onChange={(e) => setFormGang(e.target.value)} />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Intelligence Notes</label>
                <TextInput value={formNotes} onChange={(e) => setFormNotes(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <ActionButton type="button" variant="secondary" size="sm" onClick={() => setShowModal(false)}>
                  Cancel
                </ActionButton>
                <ActionButton type="submit" variant="primary" size="sm">
                  Save & Log Audit Entry
                </ActionButton>
              </div>
            </form>
          </Panel>
        </div>
      )}
    </div>
  );
}

const PROFILE_TABS = [
  'Overview',
  'Cases',
  'Associates',
  'Phones',
  'Vehicles',
  'Financials',
  'Locations',
  'Timeline',
  'Source Evidence',
] as const;

export function CriminalProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { apiFetch, user } = useAuth();
  const [tab, setTab] = useState<(typeof PROFILE_TABS)[number]>('Overview');
  const [detail, setDetail] = useState<{
    person: PersonRecord;
    linkedCases: CaseRecord[];
    cdrs: CdrRecord[];
    transactions: TransactionRecord[];
    associates: { edge: { id: string; type: string; label: string; weight: number }; targetId: string; targetName: string }[];
  } | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editStatus, setEditStatus] = useState<PersonRecord['arrestBailStatus']>('Suspect');
  const [editNotes, setEditNotes] = useState('');

  useEffect(() => {
    if (!id) return;
    apiFetch<typeof detail>(`/api/persons/${id}`).then((res) => {
      setDetail(res);
      if (res) {
        setEditStatus(res.person.arrestBailStatus);
        setEditNotes(res.person.notes);
      }
    });
  }, [apiFetch, id]);

  if (!detail) {
    return <div className="p-6 text-sm text-slate-400">Loading subject dossier...</div>;
  }

  const { person, linkedCases, cdrs, transactions, associates } = detail;
  const canEdit = user?.role === 'Admin' || user?.role === 'Senior Officer' || user?.role === 'Investigator';

  const handleSaveEdit = async () => {
    const updated = await apiFetch<PersonRecord>(`/api/persons/${person.id}`, {
      method: 'PUT',
      body: JSON.stringify({ arrestBailStatus: editStatus, notes: editNotes }),
    });
    setDetail({ ...detail, person: updated });
    setEditMode(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link to="/criminals" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Criminal Registry
        </Link>
        {canEdit && (
          <ActionButton size="sm" variant="secondary" onClick={() => setEditMode(!editMode)}>
            {editMode ? 'Cancel Edit' : 'Edit Status / Notes'}
          </ActionButton>
        )}
      </div>

      {/* Identity Header */}
      <Panel className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-blue-400">
            {person.id} · {person.govId} · Source Grade {person.reliabilityGrade}
          </div>
          <h1 className="mt-1 text-xl font-semibold text-slate-50">{person.name}</h1>
          <div className="mt-1 text-xs text-slate-400">
            Aliases: {person.aliases.join(', ') || 'None'} · {person.age} yrs · {person.gender} · {person.gangOrganization}
          </div>
        </div>
        <div className="flex items-center gap-6 shrink-0">
          <div>
            <div className="text-xs text-slate-500">Status</div>
            <div className="text-sm font-medium text-slate-100">{person.arrestBailStatus}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Composite Risk Score</div>
            <div className="text-2xl font-mono font-semibold text-red-400 tabular-nums">{person.riskScore}/100</div>
          </div>
        </div>
      </Panel>

      {editMode && (
        <Panel className="p-4 flex flex-col sm:flex-row gap-3 items-end">
          <div className="w-full sm:w-56">
            <label className="block text-xs text-slate-400 mb-1">Arrest / Bail Status</label>
            <SelectInput
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as PersonRecord['arrestBailStatus'])}
              className="w-full text-xs"
            >
              <option value="In Custody">In Custody</option>
              <option value="On Bail">On Bail</option>
              <option value="Wanted / Absconding">Wanted / Absconding</option>
              <option value="Chargesheeted">Chargesheeted</option>
              <option value="Suspect">Suspect</option>
            </SelectInput>
          </div>
          <div className="flex-1 w-full">
            <label className="block text-xs text-slate-400 mb-1">Investigator Notes</label>
            <TextInput value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className="text-xs" />
          </div>
          <ActionButton size="sm" variant="primary" onClick={handleSaveEdit}>
            Save Changes
          </ActionButton>
        </Panel>
      )}

      {/* 9 Profile Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-800">
        {PROFILE_TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-xs font-medium rounded-t-md whitespace-nowrap cursor-pointer transition-colors ${
              tab === t
                ? 'bg-[#111A2E] text-blue-300 border border-slate-800 border-b-0'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'Overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Risk Score Factor Breakdown */}
          <Panel className="lg:col-span-6 p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Transparent Risk Score Breakdown ({person.riskScore}/100)</h2>
              <p className="text-xs text-slate-400">Investigative lead score only — weighted across four explainable dimensions.</p>
            </div>
            <div className="space-y-3">
              {person.riskFactors.map((rf) => (
                <div key={rf.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-200 font-medium">{rf.label}</span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      {rf.points} / {rf.maxPoints}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded overflow-hidden">
                    <div
                      className="h-full bg-blue-500"
                      style={{ width: `${Math.round((rf.points / rf.maxPoints) * 100)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500">{rf.detail}</div>
                </div>
              ))}
            </div>
          </Panel>

          {/* Criminal History & Escalation */}
          <Panel className="lg:col-span-6 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Criminal History & Escalation Pattern</h2>
              <span className={`text-xs font-medium ${person.pattern.escalationDetected ? 'text-red-400' : 'text-emerald-400'}`}>
                {person.pattern.escalationDetected ? 'Escalation Detected' : 'Stable Severity'}
              </span>
            </div>
            <p className="text-xs text-slate-300">{person.pattern.escalationSummary}</p>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={person.pattern.historyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="year" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', fontSize: '12px' }} />
                  <Bar dataKey="count" name="Offenses" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-800">
              <div>
                <span className="text-slate-500">Repeat Offense Gap:</span>{' '}
                <span className="font-mono text-slate-200">
                  {person.pattern.repeatOffenseFrequencyDays ? `${person.pattern.repeatOffenseFrequencyDays} days avg` : 'Single incident'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Crime Types:</span>{' '}
                <span className="text-slate-200">{person.pattern.crimeTypeSwitching.join(', ')}</span>
              </div>
            </div>
          </Panel>

          {/* MO Similarity, Time, Geo, Associate Patterns */}
          <Panel className="lg:col-span-12 p-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-slate-200">Modus Operandi (MO) Clustering</div>
              {person.pattern.moClusters.map((m) => (
                <div key={m.clusterName} className="p-3 rounded bg-[#0B1120] border border-slate-800 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-blue-400 font-mono">{m.clusterName}</span>
                    <span className="font-mono text-emerald-400">{Math.round(m.similarity * 100)}% similarity</span>
                  </div>
                  <div className="text-slate-300">{m.method}</div>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <div className="font-semibold text-slate-200">Geographic & Time Pattern</div>
              <div className="p-3 rounded bg-[#0B1120] border border-slate-800 space-y-1.5">
                <div><span className="text-slate-500">Primary Areas:</span> {person.pattern.geographicPattern.primaryAreas.join(', ')}</div>
                <div><span className="text-slate-500">Travel Radius:</span> <span className="font-mono">{person.pattern.geographicPattern.travelRadiusKm} km</span></div>
                <div><span className="text-slate-500">Peak Time Window:</span> {person.pattern.timePattern.peakWindow}</div>
                <div><span className="text-slate-500">Day Distribution:</span> {person.pattern.timePattern.weekdayVsWeekend}</div>
                <div><span className="text-slate-500">Festival / Holiday Spike:</span> {person.pattern.timePattern.festivalSpike ? 'Yes (Elevated)' : 'No'}</div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="font-semibold text-slate-200">Associate & Bail-Surety Pattern</div>
              <div className="p-3 rounded bg-[#0B1120] border border-slate-800 space-y-1.5">
                <div><span className="text-slate-500">Gang / Cell:</span> {person.pattern.associatePattern.gangName}</div>
                <div><span className="text-slate-500">Repeat Co-Accused:</span> <span className="font-mono">{person.pattern.associatePattern.repeatCoAccusedCount}</span></div>
                <div><span className="text-slate-500">Bail Surety Links:</span> {person.pattern.associatePattern.bailSuretyLinks.join(', ') || 'None recorded'}</div>
                <div><span className="text-slate-500">Address:</span> {person.address}</div>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {tab === 'Cases' && (
        <Panel className="p-5 divide-y divide-slate-800">
          {linkedCases.length === 0 ? (
            <div className="text-xs text-slate-400">No linked FIR cases.</div>
          ) : (
            linkedCases.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between">
                <div>
                  <Link to={`/cases?selected=${c.id}`} className="text-sm font-medium text-blue-400 hover:underline">
                    {c.firNumber} — {c.title}
                  </Link>
                  <div className="text-xs text-slate-400">{c.moSignature}</div>
                </div>
                <span className="text-xs font-mono text-slate-300">{c.status}</span>
              </div>
            ))
          )}
        </Panel>
      )}

      {tab === 'Associates' && (
        <Panel className="p-5 divide-y divide-slate-800">
          {associates.map((a) => (
            <div key={a.edge.id} className="py-2.5 flex items-center justify-between text-xs">
              <div>
                <span className="font-medium text-slate-100">{a.targetName}</span>
                <span className="ml-2 font-mono text-slate-500">{a.targetId}</span>
              </div>
              <span className="text-slate-300">{a.edge.type} · {a.edge.label}</span>
            </div>
          ))}
        </Panel>
      )}

      {tab === 'Phones' && (
        <Panel className="p-5 space-y-4">
          <div className="text-xs text-slate-400">
            Registered / Intercepted Numbers: <span className="font-mono text-slate-100">{person.phones.join(', ') || 'None'}</span>
          </div>
          <div className="divide-y divide-slate-800 text-xs">
            {cdrs.slice(0, 15).map((c) => (
              <div key={c.id} className="py-2 flex justify-between gap-2">
                <span className="font-mono text-slate-200">{c.callerPhone} → {c.receiverPhone}</span>
                <span className="text-slate-400">{c.towerArea} ({c.durationSec}s)</span>
                <span className="font-mono text-slate-500">{formatDateTime(c.timestamp)}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === 'Vehicles' && (
        <Panel className="p-5 text-sm space-y-2">
          <div className="text-xs text-slate-400">Linked Vehicle Registrations</div>
          {person.vehicles.length ? (
            person.vehicles.map((v) => <div key={v} className="font-mono text-slate-100">{v} · District: {person.district}</div>)
          ) : (
            <div className="text-xs text-slate-500">No vehicles linked.</div>
          )}
        </Panel>
      )}

      {tab === 'Financials' && (
        <Panel className="p-5 space-y-4">
          <div className="text-xs text-slate-400">
            Accounts: <span className="font-mono text-slate-100">{person.bankAccounts.join(', ') || 'None'}</span>
          </div>
          <div className="divide-y divide-slate-800 text-xs">
            {transactions.slice(0, 15).map((t) => (
              <div key={t.id} className="py-2 flex justify-between gap-2">
                <span className="font-mono text-slate-200">{t.fromAccount} → {t.toAccount}</span>
                <span className="font-mono text-amber-300 tabular-nums">{formatINR(t.amountINR)} ({t.channel})</span>
                <span className="text-slate-500">{t.flagReason || 'Normal'}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === 'Locations' && (
        <Panel className="p-5 space-y-2 text-xs">
          <div className="text-slate-400">Recorded Address & District Hotspots</div>
          <div className="text-slate-100">{person.address}</div>
          <div className="font-mono text-slate-400">Coordinates: {person.lat}, {person.lng}</div>
          {person.pattern.geographicPattern.hotspots.map((h) => (
            <div key={h.area} className="py-1.5 border-t border-slate-800 flex justify-between">
              <span>{h.area}</span>
              <span className="font-mono text-slate-300">{h.count} sightings</span>
            </div>
          ))}
        </Panel>
      )}

      {tab === 'Timeline' && (
        <Panel className="p-5 space-y-3 text-xs">
          <div className="flex justify-between items-center">
            <span className="text-slate-300">Recent Combined Events</span>
            <Link to={`/timeline?type=person&id=${person.id}`} className="text-blue-400 hover:underline">
              Open Full Chronological Timeline
            </Link>
          </div>
          {cdrs.slice(0, 8).map((c) => (
            <div key={c.id} className="py-1.5 border-t border-slate-800 flex justify-between">
              <span>CDR: {c.callerPhone} → {c.receiverPhone}</span>
              <span className="font-mono text-slate-500">{formatDateTime(c.timestamp)}</span>
            </div>
          ))}
        </Panel>
      )}

      {tab === 'Source Evidence' && (
        <Panel className="p-5 space-y-2 text-xs">
          <div><span className="text-slate-500">Primary Ingestion Source:</span> <span className="text-slate-100">{person.sourceName}</span></div>
          <div><span className="text-slate-500">Date Collected:</span> <span className="font-mono text-slate-200">{person.dateCollected}</span></div>
          <div><span className="text-slate-500">Reliability Grade:</span> <span className="font-mono text-emerald-400">Grade {person.reliabilityGrade}</span></div>
          <div><span className="text-slate-500">Notes:</span> <span className="text-slate-300">{person.notes}</span></div>
        </Panel>
      )}
    </div>
  );
}
