'use strict';

const nodesData = require('../data/nodes.json');
const routesData = require('../data/routes.json');

// Priority constants from PRD §4.4
const C_TIME = 1.0;
const C_SWITCHES = 15; // penalize each transfer heavily (minutes equivalent)
const C_COST = 0.05;   // cost weighting relative to time

// Temporal fare multipliers per PRD §FR-3.2
function getTemporalMultiplier(corridorType, nowWAT) {
  const h = nowWAT.getHours();
  const m = nowWAT.getMinutes();
  const totalMins = h * 60 + m;

  const morningStart = 6 * 60 + 30;
  const morningEnd   = 9 * 60 + 30;
  const eveningStart = 16 * 60 + 30;
  const eveningEnd   = 20 * 60 + 30;

  if (totalMins >= morningStart && totalMins <= morningEnd) {
    // outbound to island = higher fares
    return corridorType === 'island' ? 1.4 : 1.0;
  }
  if (totalMins >= eveningStart && totalMins <= eveningEnd) {
    // outbound to mainland = higher fares
    return corridorType === 'mainland' ? 1.5 : 1.0;
  }
  return 1.0;
}

function buildGraph() {
  const graph = new Map(); // node_id -> [{edge, neighbor}]
  for (const node of nodesData.nodes) {
    graph.set(node.node_id, []);
  }
  for (const edge of routesData.edges) {
    const { origin_node_id: o, destination_node_id: d } = edge;
    if (graph.has(o)) graph.get(o).push({ edge, neighbor: d });
    if (edge.bidirectional && graph.has(d)) {
      graph.get(d).push({ edge, neighbor: o });
    }
  }
  return graph;
}

function edgeWeight(edge) {
  return (edge.duration_minutes * C_TIME) + (edge.pricing.base_max * C_COST);
}

// Modified Dijkstra returning up to 3 path alternatives (k-shortest via Yen's approach)
function findRoutes(originId, destinationId) {
  const graph = buildGraph();

  if (!graph.has(originId) || !graph.has(destinationId)) return [];
  if (originId === destinationId) return [];

  // Yen's k-shortest paths (k=3)
  const K = 3;
  const results = [];
  const candidates = [];

  // Helper: Dijkstra from a source, optionally skipping edges/nodes
  function dijkstra(src, dst, blockedEdges = new Set(), blockedNodes = new Set()) {
    const dist = new Map();
    const prev = new Map(); // node -> {fromNode, edge}
    const pq = [{ cost: 0, node: src, transfers: 0 }];
    dist.set(src, 0);

    while (pq.length > 0) {
      pq.sort((a, b) => a.cost - b.cost);
      const { cost, node } = pq.shift();

      if (node === dst) break;
      if (cost > (dist.get(node) ?? Infinity)) continue;

      for (const { edge, neighbor } of (graph.get(node) || [])) {
        if (blockedNodes.has(neighbor) && neighbor !== dst) continue;
        const edgeKey = `${edge.edge_id}:${node}->${neighbor}`;
        if (blockedEdges.has(edgeKey)) continue;

        const newCost = cost + edgeWeight(edge) + C_SWITCHES;
        if (newCost < (dist.get(neighbor) ?? Infinity)) {
          dist.set(neighbor, newCost);
          prev.set(neighbor, { fromNode: node, edge });
          pq.push({ cost: newCost, node: neighbor });
        }
      }
    }

    if (!prev.has(dst) && dst !== src) return null;

    // Reconstruct path
    const legs = [];
    let cur = dst;
    while (cur !== src) {
      const p = prev.get(cur);
      if (!p) return null;
      legs.unshift({ fromNode: p.fromNode, toNode: cur, edge: p.edge });
      cur = p.fromNode;
    }
    return { legs, totalCost: dist.get(dst) ?? 0 };
  }

  // Find first shortest path
  const first = dijkstra(originId, destinationId);
  if (!first) return [];
  results.push(first);

  for (let k = 1; k < K; k++) {
    const prevPath = results[k - 1];

    for (let i = 0; i < prevPath.legs.length; i++) {
      const spurNode = prevPath.legs[i].fromNode;
      const rootPath = prevPath.legs.slice(0, i);

      const blockedEdges = new Set();
      const blockedNodes = new Set();

      for (const existingPath of results) {
        if (existingPath.legs.length > i) {
          const prefix = existingPath.legs.slice(0, i);
          const same = prefix.every((l, idx) => l.edge.edge_id === rootPath[idx]?.edge.edge_id);
          if (same) {
            const nextLeg = existingPath.legs[i];
            const key = `${nextLeg.edge.edge_id}:${nextLeg.fromNode}->${nextLeg.toNode}`;
            blockedEdges.add(key);
          }
        }
      }

      for (const leg of rootPath) blockedNodes.add(leg.fromNode);

      const spurResult = dijkstra(spurNode, destinationId, blockedEdges, blockedNodes);
      if (!spurResult) continue;

      const fullLegs = [...rootPath, ...spurResult.legs];
      const totalCost = fullLegs.reduce((s, l) => s + edgeWeight(l.edge), 0);
      candidates.push({ legs: fullLegs, totalCost });
    }

    if (candidates.length === 0) break;
    candidates.sort((a, b) => a.totalCost - b.totalCost);

    const next = candidates.shift();
    // Deduplicate
    const isDup = results.some(r =>
      r.legs.length === next.legs.length &&
      r.legs.every((l, i) => l.edge.edge_id === next.legs[i].edge.edge_id)
    );
    if (!isDup) results.push(next);
  }

  return results;
}

const MODALITY_LABELS = {
  'MOD-DANFO':  'Danfo (Yellow Bus)',
  'MOD-BRT':    'BRT (Blue/Red Bus)',
  'MOD-KOROPE': 'Korope (Mini-bus)',
  'MOD-KEKE':   'Keke (Tricycle)',
  'MOD-LMRT':   'LMRT Rail Line',
};

function nodeById(id) {
  return nodesData.nodes.find(n => n.node_id === id);
}

function formatRoutes(rawPaths, nowWAT) {
  return rawPaths.map((path, idx) => {
    let aggMin = 0;
    let aggMax = 0;
    let totalMins = 0;
    let transfers = Math.max(0, path.legs.length - 1);

    const legs = path.legs.map((leg, stepIdx) => {
      const edge = leg.edge;
      // Determine direction for temporal multiplier
      // Island-bound = going toward island (destination corridor)
      const mult = getTemporalMultiplier(edge.corridor_type, nowWAT);
      const fareMin = Math.round(edge.pricing.base_min * mult);
      const fareMax = Math.round(edge.pricing.base_max * mult);
      aggMin += fareMin;
      aggMax += fareMax;
      totalMins += edge.duration_minutes;

      const fromNode = nodeById(leg.fromNode);
      const toNode = nodeById(leg.toNode);

      return {
        step_index: stepIdx + 1,
        modality_id: edge.modality,
        modality_label: MODALITY_LABELS[edge.modality] || edge.modality,
        from: {
          node_id: leg.fromNode,
          display_name: fromNode?.display_name || leg.fromNode,
          landmark_context: fromNode?.landmark_context || '',
        },
        to: {
          node_id: leg.toNode,
          display_name: toNode?.display_name || leg.toNode,
          landmark_context: toNode?.landmark_context || '',
        },
        boarding_blueprint: edge.boarding_blueprint,
        duration_minutes: edge.duration_minutes,
        fare: {
          min: fareMin,
          max: fareMax,
          currency: 'NGN',
          peak_applied: mult > 1.0,
          multiplier: mult,
        },
      };
    });

    // Ranking label
    const rankLabels = ['RECOMMENDED', 'ALTERNATIVE', 'BUDGET PATH'];

    return {
      alternative_id: `ALT-${idx + 1}`,
      ranking: idx + 1,
      ranking_label: rankLabels[idx] || `OPTION ${idx + 1}`,
      aggregate_fare: { min: aggMin, max: aggMax, currency: 'NGN' },
      total_duration_minutes: totalMins,
      transfers,
      legs,
    };
  });
}

function searchNodes(query) {
  if (!query || query.length < 2) return [];
  const q = query.toLowerCase();
  return nodesData.nodes
    .filter(n =>
      n.display_name.toLowerCase().includes(q) ||
      n.colloquial_aliases.some(a => a.toLowerCase().includes(q)) ||
      (n.lga && n.lga.toLowerCase().includes(q))
    )
    .slice(0, 8)
    .map(n => ({
      node_id: n.node_id,
      display_name: n.display_name,
      colloquial_aliases: n.colloquial_aliases,
      lga: n.lga,
      landmark_context: n.landmark_context,
    }));
}

function getRoute(originId, destinationId, nowWAT = new Date()) {
  const rawPaths = findRoutes(originId, destinationId);
  if (rawPaths.length === 0) return null;

  // Sort: fewest transfers first, then lowest cost, then max BRT/Rail usage
  rawPaths.sort((a, b) => {
    const tA = a.legs.length - 1;
    const tB = b.legs.length - 1;
    if (tA !== tB) return tA - tB;

    const costA = a.legs.reduce((s, l) => s + l.edge.pricing.base_max, 0);
    const costB = b.legs.reduce((s, l) => s + l.edge.pricing.base_max, 0);
    if (costA !== costB) return costA - costB;

    const formalA = a.legs.filter(l => ['MOD-BRT','MOD-LMRT'].includes(l.edge.modality)).length;
    const formalB = b.legs.filter(l => ['MOD-BRT','MOD-LMRT'].includes(l.edge.modality)).length;
    return formalB - formalA;
  });

  return formatRoutes(rawPaths, nowWAT);
}

module.exports = { getRoute, searchNodes, nodeById };
