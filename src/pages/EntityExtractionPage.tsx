import React, { useState } from 'react';
import { Cpu, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActionButton, PageHeader, Panel, SelectInput, TextInput } from '../components/ui/Primitives';
import type { ExtractedEntity } from '../types/domain';

const SAMPLE_FIR = `First Information Report Summary (FIR/2026/1099):
On 2026-11-18, complainant reported that Vikram Deshmukh and Rohan Kulkarni operating with Western Corridor Cyber Syndicate contacted victims from +91-9801-107919 and +91-9808-115838 near Andheri West, Mumbai Metro. Proceeds totaling ₹4,90,000 were routed into bank account AC-MH-40000193 and transferred via mule couriers using vehicle MH-02-ZZ-4812. During field interception at Thane Corridor, a switchblade was recovered from suspect luggage.`;

const LABEL_COLORS: Record<ExtractedEntity['label'], string> = {
  PERSON: 'bg-blue-950/80 text-blue-300 border-blue-700/70',
  PHONE: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/70',
  VEHICLE: 'bg-purple-950/80 text-purple-300 border-purple-700/70',
  LOCATION: 'bg-pink-950/80 text-pink-300 border-pink-700/70',
  ORG: 'bg-red-950/80 text-red-300 border-red-700/70',
  ACCOUNT: 'bg-amber-950/80 text-amber-300 border-amber-700/70',
  WEAPON: 'bg-orange-950/80 text-orange-300 border-orange-700/70',
  DATE: 'bg-cyan-950/80 text-cyan-300 border-cyan-700/70',
};

export function EntityExtractionPage() {
  const { apiFetch, user } = useAuth();
  const [text, setText] = useState(SAMPLE_FIR);
  const [entities, setEntities] = useState<ExtractedEntity[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleExtract = async () => {
    setLoading(true);
    setStatusMsg('');
    try {
      const res = await apiFetch<{ entities: ExtractedEntity[] }>('/api/nlp/extract', {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setEntities(res.entities);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Extraction failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAddToGraph = async () => {
    if (entities.length === 0) return;
    setStatusMsg('');
    try {
      const res = await apiFetch<{ addedNodes: number; addedEdges: number; anchorId: string }>('/api/graph/add-entities', {
        method: 'POST',
        body: JSON.stringify({ entities, sourceLabel: 'FIR NLP Studio Import' }),
      });
      setStatusMsg(`Added ${res.addedNodes} nodes and ${res.addedEdges} edges to live Knowledge Graph (Event ${res.anchorId}).`);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Graph import failed');
    }
  };

  const renderHighlighted = () => {
    if (entities.length === 0) {
      return <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">{text}</p>;
    }
    const sorted = [...entities].sort((a, b) => a.start - b.start);
    const parts: React.ReactNode[] = [];
    let cursor = 0;
    for (const ent of sorted) {
      if (ent.start < cursor) continue;
      if (ent.start > cursor) {
        parts.push(<span key={`txt-${cursor}`}>{text.slice(cursor, ent.start)}</span>);
      }
      parts.push(
        <mark
          key={ent.id}
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded border text-xs font-medium ${LABEL_COLORS[ent.label]}`}
        >
          <span>{text.slice(ent.start, ent.end)}</span>
          <span className="opacity-75 text-[10px] font-mono">{ent.label}</span>
        </mark>
      );
      cursor = ent.end;
    }
    if (cursor < text.length) {
      parts.push(<span key="tail">{text.slice(cursor)}</span>);
    }
    return <div className="text-sm text-slate-200 whitespace-pre-wrap leading-7">{parts}</div>;
  };

  const updateEntity = (id: string, patch: Partial<ExtractedEntity>) => {
    setEntities((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const removeEntity = (id: string) => {
    setEntities((prev) => prev.filter((e) => e.id !== id));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setText(reader.result);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Entity Extraction Studio (NLP)"
        subtitle="Extract PERSON, PHONE, VEHICLE, LOCATION, ORG, ACCOUNT, WEAPON, and DATE entities with confidence scoring and fuzzy duplicate resolution."
        actions={
          <>
            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer">
              Upload Text / FIR
              <input type="file" accept=".txt,.csv,.log" onChange={handleFileUpload} className="hidden" />
            </label>
            <ActionButton variant="primary" size="sm" onClick={handleExtract} disabled={loading}>
              <Cpu className="w-3.5 h-3.5" />
              {loading ? 'Extracting...' : 'Run NLP Extraction'}
            </ActionButton>
          </>
        }
      />

      {statusMsg && (
        <div className="p-3 rounded-md bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Panel className="lg:col-span-6 p-5 space-y-3">
          <div className="text-xs font-semibold text-slate-300">Raw FIR / Surveillance Narrative Input</div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={11}
            className="w-full bg-[#0B1120] border border-slate-800 rounded-md p-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500 font-sans leading-relaxed"
          />
        </Panel>

        <Panel className="lg:col-span-6 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-slate-300">NLP-Highlighted Entities</div>
            <span className="text-xs text-slate-400 font-mono tabular-nums">{entities.length} spans detected</span>
          </div>
          <div className="p-4 rounded-md bg-[#0B1120] border border-slate-800 min-h-[260px]">
            {renderHighlighted()}
          </div>
        </Panel>
      </div>

      {/* Editable Entity Table */}
      <Panel className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Extracted Entity Review & Graph Commit</h2>
            <p className="text-xs text-slate-400">Edit entity text or classification before committing nodes and edges to the live graph.</p>
          </div>
          <ActionButton
            variant="primary"
            size="sm"
            disabled={entities.length === 0 || user?.role === 'Viewer'}
            onClick={handleAddToGraph}
          >
            <Plus className="w-3.5 h-3.5" />
            Add {entities.length} Entities to Graph
          </ActionButton>
        </div>

        {entities.length > 0 ? (
          <div className="overflow-x-auto border border-slate-800 rounded-md">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#0D1526] border-b border-slate-800 text-xs text-slate-400">
                  <th className="px-3 py-2.5">Extracted Text</th>
                  <th className="px-3 py-2.5">Entity Label</th>
                  <th className="px-3 py-2.5 text-right">Confidence</th>
                  <th className="px-3 py-2.5">Registry Match (Fuzzy/Phone)</th>
                  <th className="px-3 py-2.5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {entities.map((ent) => (
                  <tr key={ent.id}>
                    <td className="px-3 py-2">
                      <TextInput
                        value={ent.text}
                        onChange={(e) => updateEntity(ent.id, { text: e.target.value })}
                        className="py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <SelectInput
                        value={ent.label}
                        onChange={(e) => updateEntity(ent.id, { label: e.target.value as ExtractedEntity['label'] })}
                        className="py-1 text-xs"
                      >
                        {Object.keys(LABEL_COLORS).map((lbl) => (
                          <option key={lbl} value={lbl}>{lbl}</option>
                        ))}
                      </SelectInput>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-emerald-400 tabular-nums">
                      {(ent.confidence * 100).toFixed(0)}%
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {ent.matchedPersonId ? (
                        <span className="text-blue-400 font-mono">
                          Matched {ent.matchedPersonId} ({ent.matchedName})
                        </span>
                      ) : (
                        <span className="text-slate-500">New entity node</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => removeEntity(ent.id)}
                        className="p-1 text-slate-400 hover:text-red-400 cursor-pointer"
                        aria-label="Remove entity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-500">
            Click "Run NLP Extraction" above to parse the FIR narrative into structured graph entities.
          </div>
        )}
      </Panel>
    </div>
  );
}
