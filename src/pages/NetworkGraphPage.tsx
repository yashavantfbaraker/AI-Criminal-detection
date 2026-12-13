import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import cytoscape from 'cytoscape';
import { jsPDF } from 'jspdf';
import { Download, Expand, FileDown, GitBranch, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActionButton, PageHeader, Panel, SelectInput } from '../components/ui/Primitives';
import type { GraphEdge, GraphEdgeType, GraphNode, GraphNodeType } from '../types/domain';

const NODE_TYPES: { type: GraphNodeType; label: string; color: string; shape: string }[] = [
  { type: 'person', label: 'Person', color: '#3B82F6', shape: 'ellipse' },
  { type: 'phone', label: 'Phone', color: '#10B981', shape: 'round-rectangle' },
  { type: 'account', label: 'Account', color: '#F59E0B', shape: 'diamond' },
  { type: 'vehicle', label: 'Vehicle', color: '#8B5CF6', shape: 'hexagon' },
  { type: 'location', label: 'Location', color: '#EC4899', shape: 'triangle' },
  { type: 'organization', label: 'Organization', color: '#EF4444', shape: 'octagon' },
  { type: 'event', label: 'FIR / Event', color: '#06B6D4', shape: 'star' },
];

const EDGE_TYPES: { type: GraphEdgeType; label: string; color: string }[] = [
  { type: 'called', label: 'Called (CDR)', color: '#38BDF8' },
  { type: 'transferred_money', label: 'Money Flow', color: '#F59E0B' },
  { type: 'co_accused', label: 'Co-Accused', color: '#EF4444' },
  { type: 'owns', label: 'Owns / Controls', color: '#10B981' },
  { type: 'seen_at', label: 'Seen At', color: '#A855F7' },
  { type: 'family', label: 'Family / Surety', color: '#EC4899' },
  { type: 'associate', label: 'Associate', color: '#94A3B8' },
];

const COMMUNITY_COLORS = ['#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#A855F7', '#64748B'];

export function NetworkGraphPage() {
  const { apiFetch } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [activeNodeTypes, setActiveNodeTypes] = useState<Set<GraphNodeType>>(
    new Set(['person', 'phone', 'account', 'organization', 'event', 'location', 'vehicle'])
  );
  const [activeEdgeTypes, setActiveEdgeTypes] = useState<Set<GraphEdgeType>>(
    new Set(['called', 'transferred_money', 'co_accused', 'owns', 'seen_at', 'family', 'associate'])
  );
  const [minWeight, setMinWeight] = useState(1);
  const [maxDate, setMaxDate] = useState('2026-12-31');
  const [layoutName, setLayoutName] = useState<'cose' | 'concentric' | 'breadthfirst' | 'circle'>('cose');
  const [communityColoring, setCommunityColoring] = useState(true);

  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [pathStart, setPathStart] = useState('PER-0001');
  const [pathEnd, setPathEnd] = useState('PER-0016');
  const [pathInfo, setPathInfo] = useState<string>('');
  const [highlightedIds, setHighlightedIds] = useState<{ nodes: Set<string>; edges: Set<string> }>({
    nodes: new Set(),
    edges: new Set(),
  });

  const loadGraph = useCallback(async () => {
    const params = new URLSearchParams({
      nodeTypes: Array.from(activeNodeTypes).join(','),
      edgeTypes: Array.from(activeEdgeTypes).join(','),
      minWeight: String(minWeight),
      maxDate,
    });
    const res = await apiFetch<{ nodes: GraphNode[]; edges: GraphEdge[] }>(`/api/graph?${params.toString()}`);
    setNodes(res.nodes);
    setEdges(res.edges);
  }, [apiFetch, activeNodeTypes, activeEdgeTypes, minWeight, maxDate]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  // Render Cytoscape
  useEffect(() => {
    if (!containerRef.current) return;
    if (cyRef.current) {
      cyRef.current.destroy();
    }

    const nodeColorMap = new Map(NODE_TYPES.map((n) => [n.type, n.color]));
    const nodeShapeMap = new Map(NODE_TYPES.map((n) => [n.type, n.shape]));
    const edgeColorMap = new Map(EDGE_TYPES.map((e) => [e.type, e.color]));

    const elements: cytoscape.ElementDefinition[] = [
      ...nodes.map((n) => ({
        data: {
          id: n.id,
          label: n.label,
          type: n.type,
          size: Math.max(22, Math.min(56, 20 + Math.round(n.influenceScore * 0.35))),
          color:
            communityColoring && n.type === 'person'
              ? COMMUNITY_COLORS[n.community % COMMUNITY_COLORS.length]
              : nodeColorMap.get(n.type) || '#64748B',
          shape: nodeShapeMap.get(n.type) || 'ellipse',
          highlighted: highlightedIds.nodes.has(n.id) ? 'yes' : 'no',
        },
      })),
      ...edges.map((e) => ({
        data: {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label,
          edgeType: e.type,
          width: Math.max(1.2, Math.min(5, e.weight * 0.6)),
          color: edgeColorMap.get(e.type) || '#475569',
          highlighted: highlightedIds.edges.has(e.id) ? 'yes' : 'no',
        },
      })),
    ];

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(color)',
            shape: 'data(shape)' as cytoscape.Css.NodeShape,
            width: 'data(size)',
            height: 'data(size)',
            label: 'data(label)',
            color: '#E2E8F0',
            'font-size': '10px',
            'text-valign': 'bottom',
            'text-margin-y': 4,
            'text-background-color': '#0B1120',
            'text-background-opacity': 0.75,
            'text-background-padding': '2px',
            'border-width': 1.5,
            'border-color': '#0F172A',
          },
        },
        {
          selector: 'node[highlighted = "yes"]',
          style: {
            'border-width': 3.5,
            'border-color': '#FACC15',
            'background-color': '#FACC15',
          },
        },
        {
          selector: 'edge',
          style: {
            width: 'data(width)',
            'line-color': 'data(color)',
            'target-arrow-color': 'data(color)',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            opacity: 0.68,
            'font-size': '8px',
            color: '#94A3B8',
          },
        },
        {
          selector: 'edge[highlighted = "yes"]',
          style: {
            width: 4,
            'line-color': '#FACC15',
            'target-arrow-color': '#FACC15',
            opacity: 1,
            label: 'data(label)',
          },
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 3,
            'border-color': '#FFFFFF',
          },
        },
      ],
      layout: {
        name: layoutName,
        animate: false,
        padding: 24,
      },
    });

    cy.on('tap', 'node', (evt) => {
      const id = evt.target.id();
      const found = nodes.find((n) => n.id === id) || null;
      setSelectedNode(found);
    });

    cyRef.current = cy;
    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [nodes, edges, layoutName, communityColoring, highlightedIds]);

  const toggleNodeType = (t: GraphNodeType) => {
    setActiveNodeTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  const toggleEdgeType = (t: GraphEdgeType) => {
    setActiveEdgeTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  const handleShortestPath = async () => {
    const res = await apiFetch<{ found: boolean; nodeIds: string[]; edgeIds: string[] }>(
      `/api/graph/shortest-path?from=${encodeURIComponent(pathStart)}&to=${encodeURIComponent(pathEnd)}`
    );
    if (res.found) {
      setHighlightedIds({ nodes: new Set(res.nodeIds), edges: new Set(res.edgeIds) });
      setPathInfo(`Path found (${res.nodeIds.length - 1} hops): ${res.nodeIds.join(' → ')}`);
    } else {
      setHighlightedIds({ nodes: new Set(), edges: new Set() });
      setPathInfo('No connecting path found under current filters.');
    }
  };

  const handleExpandNeighbors = async () => {
    if (!selectedNode) return;
    const res = await apiFetch<{ nodes: GraphNode[]; edges: GraphEdge[] }>(
      `/api/graph/expand/${encodeURIComponent(selectedNode.id)}`
    );
    setHighlightedIds({
      nodes: new Set(res.nodes.map((n) => n.id)),
      edges: new Set(res.edges.map((e) => e.id)),
    });
    setPathInfo(`Focused 1-hop neighborhood of ${selectedNode.label}: ${res.nodes.length} nodes, ${res.edges.length} edges.`);
  };

  const exportPng = async () => {
    if (!cyRef.current) return;
    const pngData = cyRef.current.png({ full: true, bg: '#0B1120', scale: 2 });
    const a = document.createElement('a');
    a.href = pngData;
    a.download = `netragraph-network-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    await apiFetch('/api/reports/audit-export', {
      method: 'POST',
      body: JSON.stringify({ reportType: 'NetworkGraphPNG', targetId: selectedNode?.id || 'FULL_GRAPH' }),
    });
  };

  const exportPdf = async () => {
    if (!cyRef.current) return;
    const pngData = cyRef.current.png({ full: true, bg: '#0B1120', scale: 1.5 });
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.text('NetraGraph — Criminal Network Snapshot', 14, 15);
    doc.setFontSize(9);
    doc.text(`Nodes: ${nodes.length} | Edges: ${edges.length} | Generated: ${new Date().toISOString()}`, 14, 21);
    doc.addImage(pngData, 'PNG', 14, 26, 268, 155);
    doc.save(`netragraph-snapshot-${new Date().toISOString().slice(0, 10)}.pdf`);
    await apiFetch('/api/reports/audit-export', {
      method: 'POST',
      body: JSON.stringify({ reportType: 'NetworkGraphPDF', targetId: selectedNode?.id || 'FULL_GRAPH' }),
    });
  };

  const personOptions = useMemo(() => nodes.filter((n) => n.type === 'person'), [nodes]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Network Graph Explorer"
        subtitle="Interactive Cytoscape link analysis across persons, phones, bank accounts, vehicles, organizations, and FIR events."
        actions={
          <>
            <ActionButton variant="secondary" size="sm" onClick={exportPng}>
              <Download className="w-3.5 h-3.5" />
              Export PNG
            </ActionButton>
            <ActionButton variant="primary" size="sm" onClick={exportPdf}>
              <FileDown className="w-3.5 h-3.5" />
              Export PDF
            </ActionButton>
          </>
        }
      />

      {/* Toolbar */}
      <Panel className="p-4 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Layout Algorithm</label>
            <SelectInput
              value={layoutName}
              onChange={(e) => setLayoutName(e.target.value as typeof layoutName)}
              className="w-full py-1.5 text-xs"
            >
              <option value="cose">Force-Directed (CoSE)</option>
              <option value="concentric">Concentric Centrality</option>
              <option value="breadthfirst">Hierarchical</option>
              <option value="circle">Circular Ring</option>
            </SelectInput>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Min Strength: {minWeight}</label>
            <input
              type="range"
              min={1}
              max={8}
              value={minWeight}
              onChange={(e) => setMinWeight(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Timeline Cutoff: {maxDate}</label>
            <input
              type="range"
              min={1}
              max={12}
              value={Number(maxDate.slice(5, 7))}
              onChange={(e) => setMaxDate(`2026-${String(e.target.value).padStart(2, '0')}-31`)}
              className="w-full accent-blue-500"
            />
          </div>

          <div className="lg:col-span-4 flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-xs text-slate-400 mb-1">Shortest Path Source</label>
              <SelectInput value={pathStart} onChange={(e) => setPathStart(e.target.value)} className="w-full py-1.5 text-xs">
                {personOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.id})
                  </option>
                ))}
              </SelectInput>
            </div>
            <div className="flex-1">
              <label className="block text-xs text-slate-400 mb-1">Target</label>
              <SelectInput value={pathEnd} onChange={(e) => setPathEnd(e.target.value)} className="w-full py-1.5 text-xs">
                {personOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.id})
                  </option>
                ))}
              </SelectInput>
            </div>
            <ActionButton size="sm" variant="secondary" onClick={handleShortestPath}>
              <GitBranch className="w-3.5 h-3.5" />
              Path
            </ActionButton>
          </div>

          <div className="lg:col-span-2 flex items-center justify-end gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={communityColoring}
                onChange={(e) => setCommunityColoring(e.target.checked)}
                className="accent-blue-500"
              />
              Communities
            </label>
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setHighlightedIds({ nodes: new Set(), edges: new Set() });
                setPathInfo('');
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </ActionButton>
          </div>
        </div>

        {/* Node & Edge Filter Toggles */}
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 mr-1">Nodes:</span>
            {NODE_TYPES.map((nt) => {
              const active = activeNodeTypes.has(nt.type);
              return (
                <button
                  key={nt.type}
                  onClick={() => toggleNodeType(nt.type)}
                  className={`px-2.5 py-1 rounded border text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-800 border-slate-600 text-slate-100'
                      : 'bg-transparent border-slate-800/70 text-slate-500'
                  }`}
                >
                  <span className="inline-block w-2 h-2 mr-1.5 rounded-sm" style={{ backgroundColor: nt.color }} />
                  {nt.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 mr-1">Edges:</span>
            {EDGE_TYPES.map((et) => {
              const active = activeEdgeTypes.has(et.type);
              return (
                <button
                  key={et.type}
                  onClick={() => toggleEdgeType(et.type)}
                  className={`px-2.5 py-1 rounded border text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-800 border-slate-600 text-slate-100'
                      : 'bg-transparent border-slate-800/70 text-slate-500'
                  }`}
                >
                  <span className="inline-block w-2 h-0.5 mr-1.5 align-middle" style={{ backgroundColor: et.color }} />
                  {et.label}
                </button>
              );
            })}
          </div>
        </div>

        {pathInfo && <div className="text-xs text-amber-300 font-mono">{pathInfo}</div>}
      </Panel>

      {/* Canvas + Side Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel className="lg:col-span-9 relative overflow-hidden">
          <div className="px-4 py-2 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>
              Visible Entities: <strong className="text-slate-200 font-mono tabular-nums">{nodes.length}</strong> · Links:{' '}
              <strong className="text-slate-200 font-mono tabular-nums">{edges.length}</strong> (Node size = Influence Score)
            </span>
            <span>Click any node to inspect lineage & neighbors</span>
          </div>
          <div ref={containerRef} className="h-[580px] w-full bg-[#090E1A]" />
        </Panel>

        <Panel className="lg:col-span-3 p-4 flex flex-col justify-between">
          {selectedNode ? (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-blue-400 font-mono">{selectedNode.id} · {selectedNode.type.toUpperCase()}</div>
                <h3 className="mt-1 text-base font-semibold text-slate-50">{selectedNode.label}</h3>
                {selectedNode.roleLabel && (
                  <div className="mt-1 text-xs text-amber-400 font-medium">Network Role: {selectedNode.roleLabel}</div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-800/80 text-xs">
                <div>
                  <div className="text-slate-500">Influence Score</div>
                  <div className="mt-0.5 text-base font-mono font-semibold text-slate-100 tabular-nums">
                    {selectedNode.influenceScore}/100
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Risk Score</div>
                  <div className="mt-0.5 text-base font-mono font-semibold text-red-400 tabular-nums">
                    {selectedNode.riskScore}/100
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Source Lineage</span>
                  <span className="text-slate-200">{selectedNode.sourceName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Reliability Grade</span>
                  <span className="font-mono text-emerald-400">Grade {selectedNode.reliabilityGrade}</span>
                </div>
                {Object.entries(selectedNode.meta).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2">
                    <span className="text-slate-400 capitalize">{k}</span>
                    <span className="text-slate-200 text-right truncate">{String(v)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-800/80">
                <ActionButton variant="secondary" size="sm" className="w-full" onClick={handleExpandNeighbors}>
                  <Expand className="w-3.5 h-3.5" />
                  Highlight 1-Hop Neighbors
                </ActionButton>
                {selectedNode.type === 'person' && (
                  <>
                    <Link
                      to={`/criminals/${selectedNode.id}`}
                      className="block w-full text-center px-3 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                    >
                      Open Criminal Dossier
                    </Link>
                    <Link
                      to={`/timeline?type=person&id=${selectedNode.id}`}
                      className="block w-full text-center px-3 py-2 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                    >
                      View Event Timeline
                    </Link>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col justify-center text-center py-12 space-y-2">
              <div className="text-sm font-medium text-slate-200">No Entity Selected</div>
              <p className="text-xs text-slate-400">
                Click any node in the graph canvas to inspect centrality, source reliability grade, and linked records.
              </p>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
