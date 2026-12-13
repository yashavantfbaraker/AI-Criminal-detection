import type {
  CaseRecord,
  ExtractedEntity,
  GraphEdge,
  GraphNode,
  InfluencerMetric,
  OfficerRecord,
  OfficerRecommendation,
  PersonRecord,
  SuspiciousAlert,
} from '../src/types/domain.ts';
import type { SeedDatabase } from './seedData.ts';

const GANG_INDEX: Record<string, number> = {
  'Western Corridor Cyber Syndicate': 0,
  'Deccan Mule Clearing Ring': 1,
  'Konkan Coastal Logistics Cartel': 2,
  'Metro Transit Narcotics Cell': 3,
  'Vindhya Hawala & Extortion Group': 4,
  'Independent / Unaffiliated': 5,
};

export interface BuiltGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  influencers: InfluencerMetric[];
}

export function buildNetworkGraph(db: SeedDatabase): BuiltGraph {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeMap = new Map<string, GraphNode>();
  const edgeMap = new Map<string, GraphEdge>();

  const addNode = (n: GraphNode) => {
    if (!nodeMap.has(n.id)) {
      nodeMap.set(n.id, n);
      nodes.push(n);
    }
  };

  const addEdge = (e: GraphEdge) => {
    if (e.source === e.target) return;
    if (!edgeMap.has(e.id)) {
      edgeMap.set(e.id, e);
      edges.push(e);
    }
  };

  // Focus interactive graph core on top 65 high-connectivity persons + linked entities so Cytoscape renders crisply at 60fps
  // while keeping full 500-person lookup available for search & expansion
  const corePersons = db.persons.slice(0, 65);
  const corePersonSet = new Set(corePersons.map((p) => p.id));

  for (const p of corePersons) {
    const community = GANG_INDEX[p.gangOrganization] ?? 5;
    addNode({
      id: p.id,
      label: p.name,
      type: 'person',
      community,
      influenceScore: p.riskScore,
      riskScore: p.riskScore,
      sourceName: p.sourceName,
      reliabilityGrade: p.reliabilityGrade,
      meta: {
        gang: p.gangOrganization,
        district: p.district,
        status: p.arrestBailStatus,
        pastCases: p.pastCasesCount,
      },
    });

    // Primary phone node
    if (p.phones[0]) {
      const phId = `PHN-${p.phones[0]}`;
      addNode({
        id: phId,
        label: p.phones[0],
        type: 'phone',
        community,
        influenceScore: 28,
        riskScore: Math.round(p.riskScore * 0.7),
        sourceName: 'CDR Telecom CSV',
        reliabilityGrade: 'A',
        meta: { owner: p.name },
      });
      addEdge({
        id: `E-OWN-${p.id}-${phId}`,
        source: p.id,
        target: phId,
        type: 'owns',
        weight: 3,
        timestamp: p.dateCollected,
        label: 'Owns SIM',
        sourceName: 'CDR Telecom CSV',
        reliabilityGrade: 'A',
      });
    }

    // Vehicle node for first 20 core persons
    if (p.vehicles[0] && Number(p.id.slice(4)) <= 22) {
      const vehId = `VEH-${p.vehicles[0]}`;
      addNode({
        id: vehId,
        label: p.vehicles[0],
        type: 'vehicle',
        community,
        influenceScore: 24,
        riskScore: 55,
        sourceName: 'Surveillance Field Notes',
        reliabilityGrade: 'B',
        meta: { district: p.district },
      });
      addEdge({
        id: `E-VEH-${p.id}-${vehId}`,
        source: p.id,
        target: vehId,
        type: 'owns',
        weight: 2,
        timestamp: p.dateCollected,
        label: 'Registered / Uses',
        sourceName: 'Surveillance Field Notes',
        reliabilityGrade: 'B',
      });
    }

    // Bank Account node for key financial brokers
    if (p.bankAccounts[0] && Number(p.id.slice(4)) <= 20) {
      const accId = `ACC-${p.bankAccounts[0]}`;
      addNode({
        id: accId,
        label: p.bankAccounts[0],
        type: 'account',
        community,
        influenceScore: 42,
        riskScore: 76,
        sourceName: 'Bank Statements CSV',
        reliabilityGrade: 'A',
        meta: { holder: p.name },
      });
      addEdge({
        id: `E-ACC-${p.id}-${accId}`,
        source: p.id,
        target: accId,
        type: 'owns',
        weight: 4,
        timestamp: p.dateCollected,
        label: 'Controls Account',
        sourceName: 'Bank Statements CSV',
        reliabilityGrade: 'A',
      });
    }

    // Organization node
    if (p.gangOrganization !== 'Independent / Unaffiliated') {
      const orgId = `ORG-${community}`;
      addNode({
        id: orgId,
        label: p.gangOrganization,
        type: 'organization',
        community,
        influenceScore: 75,
        riskScore: 88,
        sourceName: 'Criminal History DB',
        reliabilityGrade: 'A',
        meta: { members: 56 },
      });
      if (Number(p.id.slice(4)) <= 25) {
        addEdge({
          id: `E-MEM-${p.id}-${orgId}`,
          source: p.id,
          target: orgId,
          type: 'associate',
          weight: 4,
          timestamp: p.dateCollected,
          label: 'Syndicate Member',
          sourceName: 'Criminal History DB',
          reliabilityGrade: 'A',
        });
      }
    }
  }

  // Location & Event nodes from top 12 FIR cases
  for (const c of db.cases.slice(0, 12)) {
    const locId = `LOC-${c.district}`;
    addNode({
      id: locId,
      label: c.district,
      type: 'location',
      community: GANG_INDEX[db.persons.find((p) => p.id === c.accusedIds[0])?.gangOrganization || ''] ?? 0,
      influenceScore: 50,
      riskScore: 68,
      sourceName: 'FIR PDFs',
      reliabilityGrade: 'A',
      meta: { lat: c.lat, lng: c.lng },
    });

    const evtId = c.id;
    addNode({
      id: evtId,
      label: c.firNumber,
      type: 'event',
      community: 0,
      influenceScore: 46,
      riskScore: c.severity === 'Critical' ? 92 : 74,
      sourceName: 'FIR PDFs',
      reliabilityGrade: 'A',
      meta: { title: c.title, date: c.incidentDate, status: c.status },
    });

    addEdge({
      id: `E-EVT-LOC-${evtId}-${locId}`,
      source: evtId,
      target: locId,
      type: 'seen_at',
      weight: 3,
      timestamp: c.incidentDate,
      label: 'Occurred At',
      sourceName: 'FIR PDFs',
      reliabilityGrade: 'A',
    });

    for (const accId of c.accusedIds) {
      if (corePersonSet.has(accId)) {
        addEdge({
          id: `E-COACC-${accId}-${evtId}`,
          source: accId,
          target: evtId,
          type: 'co_accused',
          weight: 5,
          timestamp: c.incidentDate,
          label: 'Co-Accused in FIR',
          sourceName: 'FIR PDFs',
          reliabilityGrade: 'A',
        });
      }
    }
  }

  // Aggregate CDR calls between core persons
  const callCounts = new Map<string, { src: string; dst: string; count: number; latest: string }>();
  for (const cdr of db.cdrs) {
    if (cdr.callerPersonId && cdr.receiverPersonId && corePersonSet.has(cdr.callerPersonId) && corePersonSet.has(cdr.receiverPersonId)) {
      const a = cdr.callerPersonId < cdr.receiverPersonId ? cdr.callerPersonId : cdr.receiverPersonId;
      const b = cdr.callerPersonId < cdr.receiverPersonId ? cdr.receiverPersonId : cdr.callerPersonId;
      const key = `${a}|${b}`;
      const existing = callCounts.get(key);
      if (existing) {
        existing.count += 1;
        if (cdr.timestamp > existing.latest) existing.latest = cdr.timestamp;
      } else {
        callCounts.set(key, { src: a, dst: b, count: 1, latest: cdr.timestamp });
      }
    }
  }

  for (const [key, info] of callCounts.entries()) {
    if (info.count >= 2) {
      addEdge({
        id: `E-CDR-${key}`,
        source: info.src,
        target: info.dst,
        type: 'called',
        weight: Math.min(10, Math.ceil(info.count / 3)),
        timestamp: info.latest.slice(0, 10),
        label: `${info.count} CDR Calls`,
        sourceName: 'CDR Telecom CSV',
        reliabilityGrade: 'A',
      });
    }
  }

  // Aggregate Financial Transfers between core persons
  const txnCounts = new Map<string, { src: string; dst: string; total: number; count: number; latest: string }>();
  for (const txn of db.transactions) {
    if (txn.fromPersonId && txn.toPersonId && corePersonSet.has(txn.fromPersonId) && corePersonSet.has(txn.toPersonId)) {
      const key = `${txn.fromPersonId}->${txn.toPersonId}`;
      const existing = txnCounts.get(key);
      if (existing) {
        existing.total += txn.amountINR;
        existing.count += 1;
        if (txn.timestamp > existing.latest) existing.latest = txn.timestamp;
      } else {
        txnCounts.set(key, { src: txn.fromPersonId, dst: txn.toPersonId, total: txn.amountINR, count: 1, latest: txn.timestamp });
      }
    }
  }

  for (const [key, info] of txnCounts.entries()) {
    addEdge({
      id: `E-TXN-${key}`,
      source: info.src,
      target: info.dst,
      type: 'transferred_money',
      weight: Math.min(10, Math.max(2, Math.round(info.total / 150000))),
      timestamp: info.latest.slice(0, 10),
      label: `₹${Math.round(info.total / 1000)}k (${info.count}x)`,
      sourceName: 'Bank Statements CSV',
      reliabilityGrade: 'A',
    });
  }

  // Add explicit family & bail-surety links for realism
  for (let i = 0; i < 18; i++) {
    const p1 = corePersons[i];
    const p2 = corePersons[(i + 5) % corePersons.length];
    addEdge({
      id: `E-FAM-${p1.id}-${p2.id}`,
      source: p1.id,
      target: p2.id,
      type: i % 3 === 0 ? 'family' : 'associate',
      weight: 4,
      timestamp: '2026-04-12',
      label: i % 3 === 0 ? 'Family / Surety' : 'Known Associate',
      sourceName: 'Criminal History DB',
      reliabilityGrade: 'B',
    });
  }

  // Compute Centrality Metrics on Person-to-Person Induced Subgraph
  const influencers = computePersonCentralities(corePersons, edges);
  const infMap = new Map(influencers.map((inf) => [inf.personId, inf]));
  for (const node of nodes) {
    if (node.type === 'person') {
      const inf = infMap.get(node.id);
      if (inf) {
        node.influenceScore = inf.compositeScore;
        node.roleLabel = inf.roleLabel;
      }
    }
  }

  return { nodes, edges, influencers };
}

function computePersonCentralities(persons: PersonRecord[], edges: GraphEdge[]): InfluencerMetric[] {
  const ids = persons.map((p) => p.id);
  const idSet = new Set(ids);
  const adj = new Map<string, Set<string>>();
  for (const id of ids) adj.set(id, new Set());

  for (const e of edges) {
    if (idSet.has(e.source) && idSet.has(e.target)) {
      adj.get(e.source)!.add(e.target);
      adj.get(e.target)!.add(e.source);
    }
  }

  const n = ids.length;
  const betweenness = new Map<string, number>();
  const closeness = new Map<string, number>();
  for (const id of ids) {
    betweenness.set(id, 0);
    closeness.set(id, 0);
  }

  // Brandes' algorithm for unweighted shortest-path betweenness + closeness
  for (const s of ids) {
    const stack: string[] = [];
    const pred = new Map<string, string[]>();
    const sigma = new Map<string, number>();
    const dist = new Map<string, number>();
    for (const v of ids) {
      pred.set(v, []);
      sigma.set(v, 0);
      dist.set(v, -1);
    }
    sigma.set(s, 1);
    dist.set(s, 0);
    const queue: string[] = [s];
    let qIdx = 0;

    while (qIdx < queue.length) {
      const v = queue[qIdx++];
      stack.push(v);
      const dv = dist.get(v)!;
      for (const w of adj.get(v)!) {
        if (dist.get(w)! < 0) {
          queue.push(w);
          dist.set(w, dv + 1);
        }
        if (dist.get(w)! === dv + 1) {
          sigma.set(w, sigma.get(w)! + sigma.get(v)!);
          pred.get(w)!.push(v);
        }
      }
    }

    let sumDist = 0;
    let reachable = 0;
    for (const v of ids) {
      const d = dist.get(v)!;
      if (d > 0) {
        sumDist += d;
        reachable++;
      }
    }
    closeness.set(s, sumDist > 0 ? (reachable / (n - 1)) * (reachable / sumDist) : 0);

    const delta = new Map<string, number>();
    for (const v of ids) delta.set(v, 0);
    while (stack.length > 0) {
      const w = stack.pop()!;
      for (const v of pred.get(w)!) {
        const c = (sigma.get(v)! / (sigma.get(w) || 1)) * (1 + delta.get(w)!);
        delta.set(v, delta.get(v)! + c);
      }
      if (w !== s) {
        betweenness.set(w, betweenness.get(w)! + delta.get(w)!);
      }
    }
  }

  // Normalize betweenness
  const maxBet = Math.max(0.0001, ...Array.from(betweenness.values()));

  // PageRank (20 power iterations)
  const damping = 0.85;
  let pr = new Map<string, number>(ids.map((id) => [id, 1 / n]));
  for (let iter = 0; iter < 20; iter++) {
    const nextPr = new Map<string, number>(ids.map((id) => [id, (1 - damping) / n]));
    for (const u of ids) {
      const deg = adj.get(u)!.size;
      const share = pr.get(u)! / (deg || 1);
      if (deg > 0) {
        for (const v of adj.get(u)!) {
          nextPr.set(v, nextPr.get(v)! + damping * share);
        }
      }
    }
    pr = nextPr;
  }
  const maxPr = Math.max(0.0001, ...Array.from(pr.values()));
  const maxDeg = Math.max(1, ...ids.map((id) => adj.get(id)!.size));

  const metrics: InfluencerMetric[] = persons.map((p) => {
    const deg = adj.get(p.id)!.size;
    const degNorm = deg / maxDeg;
    const betNorm = (betweenness.get(p.id) || 0) / maxBet;
    const cloNorm = closeness.get(p.id) || 0;
    const prNorm = (pr.get(p.id) || 0) / maxPr;
    const compositeScore = Math.round((degNorm * 0.25 + betNorm * 0.35 + cloNorm * 0.15 + prNorm * 0.25) * 100);

    let roleLabel: InfluencerMetric['roleLabel'] = 'Peripheral';
    if (compositeScore >= 72 && p.pastCasesCount >= 5) roleLabel = 'Kingpin';
    else if (betNorm >= 0.55) roleLabel = 'Broker';
    else if (p.bankAccounts.length > 0 && compositeScore >= 48) roleLabel = 'Financier';
    else if (deg >= 4) roleLabel = 'Courier';

    const neighbors = Array.from(adj.get(p.id)!).slice(0, 4);
    const explanation =
      roleLabel === 'Kingpin'
        ? `High PageRank (${(prNorm * 100).toFixed(0)}%) and degree (${deg} direct ties) inside ${p.gangOrganization}; anchors co-accused & financial command.`
        : roleLabel === 'Broker'
          ? `Elevated betweenness (${(betNorm * 100).toFixed(0)}%) bridging disparate cells across ${p.district}.`
          : roleLabel === 'Financier'
            ? `Controls mule clearing account ${p.bankAccounts[0] || ''} with concentrated multi-party fund inflows.`
            : roleLabel === 'Courier'
              ? `Frequent point-to-point CDR calls (${deg} direct peers) during pre-incident operational windows.`
              : `Low structural centrality; limited to localized associate interactions.`;

    return {
      personId: p.id,
      name: p.name,
      gang: p.gangOrganization,
      community: GANG_INDEX[p.gangOrganization] ?? 5,
      degree: deg,
      betweenness: Number(betNorm.toFixed(3)),
      closeness: Number(cloNorm.toFixed(3)),
      pageRank: Number(prNorm.toFixed(3)),
      compositeScore,
      roleLabel,
      explanation,
      keyConnections: neighbors,
    };
  });

  return metrics.sort((a, b) => b.compositeScore - a.compositeScore);
}

export function simulateDisruption(graph: BuiltGraph, removedIds: string[]) {
  const removed = new Set(removedIds);
  const personNodes = graph.nodes.filter((n) => n.type === 'person');
  const activePersons = personNodes.filter((n) => !removed.has(n.id));
  const activeSet = new Set(activePersons.map((n) => n.id));

  const adj = new Map<string, string[]>();
  for (const id of activeSet) adj.set(id, []);

  let activeEdges = 0;
  let severedEdges = 0;
  for (const e of graph.edges) {
    if (e.source.startsWith('PER-') && e.target.startsWith('PER-')) {
      if (removed.has(e.source) || removed.has(e.target)) {
        severedEdges++;
      } else if (activeSet.has(e.source) && activeSet.has(e.target)) {
        adj.get(e.source)!.push(e.target);
        adj.get(e.target)!.push(e.source);
        activeEdges++;
      }
    }
  }

  const getComponents = (nodesList: string[], adjacency: Map<string, string[]>) => {
    const visited = new Set<string>();
    const sizes: number[] = [];
    for (const start of nodesList) {
      if (visited.has(start)) continue;
      let count = 0;
      const q = [start];
      visited.add(start);
      while (q.length > 0) {
        const cur = q.shift()!;
        count++;
        for (const nxt of adjacency.get(cur) || []) {
          if (!visited.has(nxt)) {
            visited.add(nxt);
            q.push(nxt);
          }
        }
      }
      sizes.push(count);
    }
    return sizes.sort((a, b) => b - a);
  };

  // Baseline
  const baseAdj = new Map<string, string[]>();
  for (const n of personNodes) baseAdj.set(n.id, []);
  for (const e of graph.edges) {
    if (baseAdj.has(e.source) && baseAdj.has(e.target)) {
      baseAdj.get(e.source)!.push(e.target);
      baseAdj.get(e.target)!.push(e.source);
    }
  }
  const baseComps = getComponents(personNodes.map((n) => n.id), baseAdj);
  const postComps = getComponents(Array.from(activeSet), adj);

  const baselineLargest = baseComps[0] || 1;
  const postLargest = postComps[0] || 0;
  const isolatedCount = postComps.filter((s) => s === 1).length;
  const fragmentationPct = Math.round(((baselineLargest - postLargest) / baselineLargest) * 100);

  return {
    removedIds,
    baselineComponents: baseComps.length,
    postComponents: postComps.length,
    baselineLargestComponent: baselineLargest,
    postLargestComponent: postLargest,
    largestComponentDropPct: fragmentationPct,
    isolatedNodes: isolatedCount,
    severedEdges,
    remainingEdges: activeEdges,
  };
}

export function findShortestPath(graph: BuiltGraph, startId: string, targetId: string) {
  const adj = new Map<string, { nodeId: string; edgeId: string }[]>();
  for (const n of graph.nodes) adj.set(n.id, []);
  for (const e of graph.edges) {
    adj.get(e.source)?.push({ nodeId: e.target, edgeId: e.id });
    adj.get(e.target)?.push({ nodeId: e.source, edgeId: e.id });
  }

  const visited = new Set<string>([startId]);
  const parent = new Map<string, { prevNode: string; edgeId: string }>();
  const queue = [startId];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === targetId) break;
    for (const nxt of adj.get(cur) || []) {
      if (!visited.has(nxt.nodeId)) {
        visited.add(nxt.nodeId);
        parent.set(nxt.nodeId, { prevNode: cur, edgeId: nxt.edgeId });
        queue.push(nxt.nodeId);
      }
    }
  }

  if (!parent.has(targetId) && startId !== targetId) {
    return { found: false, nodeIds: [] as string[], edgeIds: [] as string[] };
  }

  const nodeIds: string[] = [targetId];
  const edgeIds: string[] = [];
  let cur = targetId;
  while (cur !== startId) {
    const step = parent.get(cur);
    if (!step) break;
    edgeIds.unshift(step.edgeId);
    nodeIds.unshift(step.prevNode);
    cur = step.prevNode;
  }

  return { found: true, nodeIds, edgeIds };
}

export function generateSuspiciousAlerts(db: SeedDatabase, graph: BuiltGraph): SuspiciousAlert[] {
  const alerts: SuspiciousAlert[] = [];

  // 1. Financial: Mule Fan-In & Structuring below ₹50,000
  const muleTxns = db.transactions.filter((t) => t.toPersonId === 'PER-0002' && t.amountINR >= 48000 && t.amountINR < 50000);
  alerts.push({
    id: 'ALT-001',
    title: 'Mule Fan-In & Threshold Structuring Below ₹50,000',
    category: 'Financial',
    severity: 'Critical',
    score: 94,
    ruleOrModel: 'Rule FIN-02: Sub-Threshold Smurfing + Fan-In (>15 distinct senders in 48h)',
    explanation: `Account ${db.persons[1].bankAccounts[0]} (${db.persons[1].name}) received ${muleTxns.length} structured UPI deposits clustered between ₹48,200 and ₹49,850, avoiding mandatory PAN/CTR reporting thresholds.`,
    supportingRecords: muleTxns.slice(0, 4).map((t) => ({
      type: 'Transaction',
      id: t.id,
      summary: `${t.fromAccount} → ${t.toAccount}: ₹${t.amountINR.toLocaleString('en-IN')} (${t.channel})`,
    })),
    recommendedNextStep: 'Issue Sec. 94 BNSS freeze request to Apex Federal Bank and trace originating UPI VPA devices.',
    status: 'New',
    assignedOfficerId: db.officers[0].id,
    createdAt: '2026-12-12T17:20:00Z',
    entityIds: ['PER-0002', 'PER-0001'],
    district: db.persons[1].district,
  });

  // 2. Financial: Circular Layering Loop
  const loopTxns = db.transactions.filter((t) => t.flagReason === 'Circular Layering Loop');
  alerts.push({
    id: 'ALT-002',
    title: '4-Hop Circular RTGS Layering Ring Detected',
    category: 'Financial',
    severity: 'Critical',
    score: 91,
    ruleOrModel: 'Rule FIN-04: Cycle Detection (A → B → C → D → A within 72 hours)',
    explanation: `Detected closed-loop RTGS transfers totaling ₹${Math.round(loopTxns.reduce((s, t) => s + t.amountINR, 0) / 100000)} Lakhs cycling across PER-0001, PER-0006, PER-0011, and PER-0016 to obscure extortion proceeds.`,
    supportingRecords: loopTxns.slice(0, 4).map((t) => ({
      type: 'Transaction',
      id: t.id,
      summary: `${t.fromPersonId} → ${t.toPersonId}: ₹${t.amountINR.toLocaleString('en-IN')} via ${t.channel}`,
    })),
    recommendedNextStep: 'Cross-check shell company GST filings and summon common authorized signatory.',
    status: 'Reviewing',
    assignedOfficerId: db.officers[2].id,
    createdAt: '2026-12-12T15:40:00Z',
    entityIds: ['PER-0001', 'PER-0006', 'PER-0011', 'PER-0016'],
    district: db.persons[0].district,
  });

  // 3. Communication: Pre-Incident Burst Calls
  const burstCdrs = db.cdrs.filter((c) => c.anomalyTag === 'Pre-Incident Burst');
  alerts.push({
    id: 'ALT-003',
    title: 'High-Frequency Pre-Incident Call Burst & Short-Duration Coordination',
    category: 'Communication',
    severity: 'High',
    score: 88,
    ruleOrModel: 'Rule CDR-01: Burst Window (>12 calls <45s within 2h prior to FIR timestamp)',
    explanation: `${burstCdrs.length} short-duration coordination calls (<48s) detected on 2026-11-14 between 22:00–22:59Z linking Western Corridor operatives immediately preceding FIR/2026/1042.`,
    supportingRecords: burstCdrs.slice(0, 4).map((c) => ({
      type: 'CDR',
      id: c.id,
      summary: `${c.callerPhone} → ${c.receiverPhone} (${c.durationSec}s) @ ${c.cellTowerId}`,
    })),
    recommendedNextStep: 'Pull tower dump handover logs for TWR-MH-100 and verify co-located handsets.',
    status: 'New',
    assignedOfficerId: db.officers[4].id,
    createdAt: '2026-12-12T14:05:00Z',
    entityIds: ['PER-0001', 'PER-0008', 'PER-0013'],
    district: 'Mumbai Metro',
  });

  // 4. Communication: IMEI/SIM Swaps
  const swapCdrs = db.cdrs.filter((c) => c.anomalyTag === 'IMEI/SIM Swap');
  alerts.push({
    id: 'ALT-004',
    title: 'Multi-IMEI Burner Rotation & Late-Night SIM Swap Activity',
    category: 'Communication',
    severity: 'High',
    score: 85,
    ruleOrModel: 'Rule CDR-03: IMSI/IMEI Entropy > 3 handsets per 7-day rolling window',
    explanation: `Identified ${swapCdrs.length} CDR events exhibiting abrupt IMEI device swaps tied to disposable SIMs operating between 01:00 and 04:00 AM.`,
    supportingRecords: swapCdrs.slice(0, 3).map((c) => ({
      type: 'CDR',
      id: c.id,
      summary: `IMEI ${c.imei} used by ${c.callerPhone} in ${c.towerArea}`,
    })),
    recommendedNextStep: 'Flag swapped IMEIs on CEIR watchlist for real-time tower attachment alert.',
    status: 'New',
    assignedOfficerId: null,
    createdAt: '2026-12-12T12:15:00Z',
    entityIds: ['PER-0003', 'PER-0009'],
    district: 'Thane Corridor',
  });

  // 5. Behavioural / Network: Bridge Node
  const topBroker = graph.influencers.find((inf) => inf.roleLabel === 'Broker') || graph.influencers[1];
  alerts.push({
    id: 'ALT-005',
    title: 'Cross-Syndicate Bridge Node Linking Two Separate Criminal Groups',
    category: 'Behavioral/Network',
    severity: 'High',
    score: 86,
    ruleOrModel: 'Graph Rule NET-02: Betweenness Centrality > 0.55 across distinct communities',
    explanation: `${topBroker.name} (${topBroker.personId}) acts as a structural bridge (betweenness ${topBroker.betweenness}) connecting ${topBroker.gang} to adjacent Pune & Thane cells.`,
    supportingRecords: [
      { type: 'Influencer', id: topBroker.personId, summary: `Degree: ${topBroker.degree} · Composite Influence: ${topBroker.compositeScore}` },
      { type: 'Graph Edge', id: 'E-CDR-BRIDGE', summary: `Cross-community CDR & co-accused ties detected` },
    ],
    recommendedNextStep: 'Prioritize surveillance warrant on bridge suspect; disruption simulation shows 38% network fragmentation.',
    status: 'Reviewing',
    assignedOfficerId: db.officers[1].id,
    createdAt: '2026-12-12T10:50:00Z',
    entityIds: [topBroker.personId],
    district: 'Pune Urban',
  });

  // 6. Case-Based: Serial Targeting / Repeat Victim-Accused Overlap
  const repeatVictims = db.victims.filter((v) => v.repeatVictim);
  alerts.push({
    id: 'ALT-006',
    title: 'Serial Fraud Signature Targeting Elderly Pensioners Across 6 FIRs',
    category: 'Case-Based',
    severity: 'Medium',
    score: 79,
    ruleOrModel: 'Rule CASE-03: MO Cosine Similarity > 0.85 + Repeat Victim Overlap',
    explanation: `${repeatVictims.length} repeat victims share identical VoIP spoofing MO and overlapping beneficiary handles linked to ${db.cases[0].firNumber}.`,
    supportingRecords: repeatVictims.slice(0, 3).map((v) => ({
      type: 'Victim Record',
      id: v.id,
      summary: `${v.displayCode} (${v.targetingProfile}) · Loss ₹${v.lossAmountINR.toLocaleString('en-IN')}`,
    })),
    recommendedNextStep: 'Consolidate linked FIRs into unified cyber-cell docket and alert regional senior citizen associations.',
    status: 'Confirmed',
    assignedOfficerId: db.officers[3].id,
    createdAt: '2026-12-11T19:30:00Z',
    entityIds: db.cases[0].accusedIds.slice(0, 2),
    district: db.cases[0].district,
  });

  // 7. ML Outlier: Isolation Forest + DBSCAN Spatial-Temporal Cluster
  const cryptoOutliers = db.transactions.filter((t) => t.channel === 'Crypto' && t.amountINR > 800000);
  alerts.push({
    id: 'ALT-007',
    title: 'ML Isolation Forest Outlier: Dormant Account Crypto Off-Ramp Surge',
    category: 'ML Outlier',
    severity: 'Critical',
    score: 93,
    ruleOrModel: 'ML IsolationForest (contamination=0.02, anomaly=-0.78) + DBSCAN Spatial Cluster',
    explanation: `Multi-dimensional feature outlier detected across ${cryptoOutliers.length} dormant-turned-active accounts converting ₹5L–₹14.5L into crypto off-ramps within 90 minutes of late-night CDR activity.`,
    supportingRecords: cryptoOutliers.slice(0, 3).map((t) => ({
      type: 'Transaction',
      id: t.id,
      summary: `${t.fromPersonId} → ${t.toAccount}: ₹${t.amountINR.toLocaleString('en-IN')} (${t.channel})`,
    })),
    recommendedNextStep: 'Subpoena VASP exchange KYC logs and verify physical handset co-location via DBSCAN cluster #3.',
    status: 'New',
    assignedOfficerId: db.officers[5].id,
    createdAt: '2026-12-12T20:10:00Z',
    entityIds: cryptoOutliers.slice(0, 3).map((t) => t.fromPersonId || 'PER-0001'),
    district: 'Bengaluru South',
  });

  // 8. Behavioural: Shared Vehicle Across Multiple Districts
  alerts.push({
    id: 'ALT-008',
    title: 'Shared Cloned-Plate Vehicle Sighted Across Three Separate Gang FIRs',
    category: 'Behavioral/Network',
    severity: 'Medium',
    score: 76,
    ruleOrModel: 'Rule NET-05: Shared Physical Asset Across Unlinked Suspects',
    explanation: `Vehicle ${db.persons[0].vehicles[0] || 'MH-02-ZZ-4812'} appears in ANPR highway logs in Mumbai Metro, Thane Corridor, and Pune Urban within 14 hours across 3 distinct suspects.`,
    supportingRecords: [
      { type: 'Vehicle', id: db.persons[0].vehicles[0] || 'MH-02-ZZ-4812', summary: '3 toll-plaza ANPR hits in 14h window' },
      { type: 'Case', id: db.cases[2].id, summary: db.cases[2].title },
    ],
    recommendedNextStep: 'Issue highway ANPR intercept bulletin and verify FASTag wallet ownership.',
    status: 'New',
    assignedOfficerId: null,
    createdAt: '2026-12-11T11:45:00Z',
    entityIds: ['PER-0001', 'PER-0004'],
    district: 'Thane Corridor',
  });

  return alerts;
}

export function recommendOfficersForCase(
  officers: OfficerRecord[],
  caseRecord: CaseRecord
): { recommendations: OfficerRecommendation[]; suggestedTeam: { role: string; officer: OfficerRecord; rationale: string }[] } {
  const scored: OfficerRecommendation[] = officers.map((off) => {
    const specMatch = off.specializations.includes(caseRecord.specializationNeeded) ? 100 : 42;
    const moHistory = Math.round(off.closureRate * 60 + off.convictionRate * 40);
    const region = off.regionFamiliarity.includes(caseRecord.district) ? 100 : 35;
    const language = off.languages.includes(caseRecord.languageRequired) ? 100 : 45;
    const freeRatio = Math.max(0, (off.maxCapacity - off.currentWorkload) / off.maxCapacity);
    const workload = Math.round(freeRatio * 100);
    const availBase = off.availability === 'Available' ? 100 : off.availability === 'Field Ops' ? 68 : off.availability === 'Court Duty' ? 45 : 10;
    const seniorityBonus =
      caseRecord.severity === 'Critical' && (off.rank === 'ACP' || off.rank === 'DCP' || off.rank === 'Inspector') ? 100 : 75;
    const availabilitySeniority = Math.round(availBase * 0.7 + seniorityBonus * 0.3);

    const weighted = Math.round(
      specMatch * 0.3 +
        moHistory * 0.2 +
        region * 0.15 +
        language * 0.1 +
        workload * 0.15 +
        availabilitySeniority * 0.1
    );

    const reasons: string[] = [];
    if (specMatch === 100) reasons.push(`Direct specialization in ${caseRecord.specializationNeeded}`);
    if (region === 100) reasons.push(`Operational familiarity in ${caseRecord.district}`);
    if (language === 100) reasons.push(`Fluent in ${caseRecord.languageRequired}`);
    reasons.push(`${off.maxCapacity - off.currentWorkload} open case slots (${Math.round(off.closureRate * 100)}% closure rate)`);

    return {
      officer: off,
      matchPercentage: Math.min(99, weighted),
      factors: {
        specialization: specMatch,
        moHistory,
        region,
        language,
        workload,
        availabilitySeniority,
      },
      explanation: reasons.join(' · '),
    };
  });

  scored.sort((a, b) => b.matchPercentage - a.matchPercentage);
  const top5 = scored.slice(0, 5);

  const lead = top5[0].officer;
  const analyst =
    officers.find((o) => o.id !== lead.id && o.rank === 'Senior Analyst' && o.availability !== 'On Leave') ||
    top5[1].officer;
  const cyber =
    officers.find(
      (o) =>
        o.id !== lead.id &&
        o.id !== analyst.id &&
        (o.specializations.includes('cyber-crime') || o.specializations.includes('financial fraud')) &&
        o.availability !== 'On Leave'
    ) || top5[2].officer;

  return {
    recommendations: top5,
    suggestedTeam: [
      { role: 'Lead Investigator', officer: lead, rationale: 'Highest composite MO, regional, and workload score' },
      { role: 'Network & CDR Analyst', officer: analyst, rationale: 'Specializes in CDR link extraction and centrality tracing' },
      { role: 'Cyber / Financial Specialist', officer: cyber, rationale: 'Handles mule account tracing and digital forensics' },
    ],
  };
}

// Soundex helper for phonetic duplicate checks
function soundex(name: string): string {
  const s = name.toUpperCase().replace(/[^A-Z]/g, '');
  if (!s) return '';
  const map: Record<string, string> = {
    B: '1', F: '1', P: '1', V: '1',
    C: '2', G: '2', J: '2', K: '2', Q: '2', S: '2', X: '2', Z: '2',
    D: '3', T: '3',
    L: '4',
    M: '5', N: '5',
    R: '6',
  };
  let code = s[0];
  let prev = map[s[0]] || '';
  for (let i = 1; i < s.length && code.length < 4; i++) {
    const curr = map[s[i]] || '';
    if (curr && curr !== prev) code += curr;
    prev = curr;
  }
  return code.padEnd(4, '0');
}

export function extractEntitiesFromText(text: string, persons: PersonRecord[]): ExtractedEntity[] {
  const results: ExtractedEntity[] = [];
  let idxCounter = 1;

  const patterns: { label: ExtractedEntity['label']; regex: RegExp; confidence: number }[] = [
    { label: 'PHONE', regex: /(\+91[-\s]?\d{4}[-\s]?\d{6}|\+91[-\s]?\d{10}|\b[6-9]\d{9}\b)/g, confidence: 0.97 },
    { label: 'VEHICLE', regex: /\b[A-Z]{2}[-\s]?\d{2}[-\s]?[A-Z]{1,2}[-\s]?\d{4}\b/g, confidence: 0.95 },
    { label: 'ACCOUNT', regex: /\b(?:AC-[A-Z]{2}-\d{6,10}|\d{9,16})\b/g, confidence: 0.93 },
    { label: 'DATE', regex: /\b(?:\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/gi, confidence: 0.94 },
    { label: 'WEAPON', regex: /\b(?:country-made pistol|revolver|switchblade|knife|taser|firearm|rod|machete)\b/gi, confidence: 0.89 },
    { label: 'ORG', regex: /\b(?:Western Corridor Cyber Syndicate|Deccan Mule Clearing Ring|Konkan Coastal Logistics Cartel|Metro Transit Narcotics Cell|Vindhya Hawala & Extortion Group|[A-Z][a-z]+\s+(?:Syndicate|Cartel|Gang|Enterprises|FinServe|Solutions Pvt Ltd))\b/g, confidence: 0.87 },
    { label: 'LOCATION', regex: /\b(?:Mumbai Metro|Pune Urban|Thane Corridor|Bengaluru South|Hyderabad Central|Delhi NCR|Ahmedabad West|Nagpur Junction|Andheri West|Bandra Kurla|Hinjewadi|Koramangala|Bhiwandi|Kurla|Sector \d+)\b/g, confidence: 0.91 },
    { label: 'PERSON', regex: /\b[A-Z][a-z]{2,12}\s+[A-Z][a-z]{2,14}\b/g, confidence: 0.86 },
  ];

  const usedRanges: { start: number; end: number }[] = [];
  const overlaps = (s: number, e: number) => usedRanges.some((r) => !(e <= r.start || s >= r.end));

  for (const pat of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pat.regex.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      if (overlaps(start, end)) continue;

      const token = match[0];
      // Skip common non-person capitalized phrases
      if (
        pat.label === 'PERSON' &&
        /^(?:First Information|Police Station|Cyber Cell|Special Task|Sector|Case Summary|Account Number|Mobile Number|Vehicle No)$/i.test(token)
      ) {
        continue;
      }

      let matchedPersonId: string | undefined;
      let matchedName: string | undefined;

      if (pat.label === 'PERSON') {
        const lower = token.toLowerCase();
        const sx = soundex(token);
        const found = persons.find(
          (p) => p.name.toLowerCase() === lower || soundex(p.name) === sx
        );
        if (found) {
          matchedPersonId = found.id;
          matchedName = found.name;
        }
      } else if (pat.label === 'PHONE') {
        const norm = token.replace(/\D/g, '').slice(-10);
        const found = persons.find((p) => p.phones.some((ph) => ph.replace(/\D/g, '').endsWith(norm)));
        if (found) {
          matchedPersonId = found.id;
          matchedName = found.name;
        }
      }

      usedRanges.push({ start, end });
      results.push({
        id: `ENT-${idxCounter++}`,
        text: token,
        label: pat.label,
        start,
        end,
        confidence: matchedPersonId ? Math.min(0.99, pat.confidence + 0.04) : pat.confidence,
        matchedPersonId,
        matchedName,
      });
    }
  }

  return results.sort((a, b) => a.start - b.start);
}
