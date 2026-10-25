import type { SOSReport, RescueTeam, Hospital, Shelter, RoadReport, ResponsePlan } from './types';

// Haversine distance in km
export function distance(
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Deterministic priority calculation
export function calculatePriority(sos: Partial<SOSReport>): {
  priority: 'Critical' | 'High' | 'Medium' | 'Low' | 'Under Assessment';
  reasons: string[];
} {
  const reasons: string[] = [];
  let score = 0;

  const sosType = sos.sos_type || 'Other Emergency';
  if (['Critical Medical Help', 'Trapped / Stranded', 'Need Rescue', 'Missing Person'].includes(sosType)) {
    score += 40;
    reasons.push(`${sosType} is a high-urgency category`);
  } else if (['Need Evacuation', 'Accident'].includes(sosType)) {
    score += 25;
    reasons.push(`${sosType} requires urgent response`);
  } else if (['Need Shelter', 'Need Medicine'].includes(sosType)) {
    score += 15;
  } else {
    score += 5;
  }

  const med = sos.medical_condition || 'Unknown';
  if (med === 'Critical condition') {
    score += 35;
    reasons.push('Critical medical condition reported');
  } else if (med === 'Serious injury') {
    score += 20;
    reasons.push('Serious injury reported');
  } else if (med === 'Minor injury') {
    score += 10;
  }

  const people = sos.people_count || 1;
  if (people >= 10) {
    score += 20;
    reasons.push(`${people} people affected`);
  } else if (people >= 5) {
    score += 12;
  } else if (people >= 2) {
    score += 6;
  }

  const children = sos.children_count || 0;
  const elderly = sos.elderly_count || 0;
  const vulnerable = children + elderly;
  if (vulnerable > 0) {
    score += Math.min(vulnerable * 4, 20);
    reasons.push(`${vulnerable} vulnerable individuals (children/elderly)`);
  }

  const injured = sos.injured_count || 0;
  if (injured > 0) {
    score += Math.min(injured * 5, 25);
    reasons.push(`${injured} injured people`);
  }

  const urgent = sos.urgent_count || 0;
  if (urgent > 0) {
    score += Math.min(urgent * 6, 30);
    reasons.push(`${urgent} people need urgent help`);
  }

  // Waiting time factor
  if (sos.created_at) {
    const waitMins = (Date.now() - new Date(sos.created_at).getTime()) / 60000;
    if (waitMins > 30) {
      score += 15;
      reasons.push(`Waiting ${Math.round(waitMins)} minutes`);
    } else if (waitMins > 15) {
      score += 8;
    }
  }

  let priority: 'Critical' | 'High' | 'Medium' | 'Low' | 'Under Assessment';
  if (score >= 70) priority = 'Critical';
  else if (score >= 45) priority = 'High';
  else if (score >= 25) priority = 'Medium';
  else priority = 'Low';

  return { priority, reasons };
}

// Recommend best available rescue team
export function recommendRescueTeam(
  sos: SOSReport,
  teams: RescueTeam[],
  roadReports: RoadReport[],
): { team: RescueTeam | null; reasons: string[]; eta: string } {
  const available = teams.filter(
    (t) => t.status === 'Available' && t.latitude && t.longitude && sos.latitude && sos.longitude,
  );
  if (available.length === 0) {
    return { team: null, reasons: ['No available rescue teams'], eta: 'N/A' };
  }

  const scored = available
    .map((t) => {
      const dist = distance(sos.latitude!, sos.longitude!, t.latitude!, t.longitude!);
      const etaMins = Math.round((dist / 30) * 60); // assume 30 km/h avg
      return { team: t, dist, etaMins };
    })
    .sort((a, b) => a.dist - b.dist);

  const best = scored[0];
  const alt = scored[1];
  const reasons = [
    `Closest available team`,
    `ETA: ~${best.etaMins} minutes`,
    `Distance: ${best.dist.toFixed(1)} km`,
  ];
  if (best.team.equipment && best.team.equipment.length > 0) {
    reasons.push(`Equipment: ${best.team.equipment.join(', ')}`);
  }
  if (alt) {
    reasons.push(`Alternative team ETA: ~${alt.etaMins} minutes`);
  }

  return { team: best.team, reasons, eta: `~${best.etaMins} min` };
}

// Recommend best hospital
export function recommendHospital(
  sos: SOSReport,
  hospitals: Hospital[],
): { hospital: Hospital | null; reasons: string[] } {
  const suitable = hospitals.filter(
    (h) => h.available_beds > 0 && h.emergency_status === 'Available' && h.latitude && h.longitude,
  );
  if (suitable.length === 0) {
    return { hospital: null, reasons: ['No hospitals with available beds'] };
  }

  const scored = suitable
    .map((h) => {
      const dist = sos.latitude && sos.longitude
        ? distance(sos.latitude, sos.longitude, h.latitude!, h.longitude!)
        : 0;
      const loadFactor = h.occupied_beds / h.total_beds;
      return { hospital: h, dist, loadFactor, score: dist * (1 + loadFactor) };
    })
    .sort((a, b) => a.score - b.score);

  const best = scored[0];
  const reasons = [
    `Nearest suitable hospital`,
    `Distance: ${best.dist.toFixed(1)} km`,
    `Available beds: ${best.hospital.available_beds}`,
    `ICU beds: ${best.hospital.icu_available}`,
    `Emergency capacity available`,
  ];

  return { hospital: best.hospital, reasons };
}

// Recommend shelter for evacuation
export function recommendShelter(
  peopleToAccommodate: number,
  shelters: Shelter[],
): { allocations: { shelter: Shelter; count: number }[]; reasons: string[] } {
  const available = shelters
    .filter((s) => s.available > 0 && s.status !== 'Full')
    .sort((a, b) => b.available - a.available);

  if (available.length === 0) {
    return { allocations: [], reasons: ['No shelters with available capacity'] };
  }

  const allocations: { shelter: Shelter; count: number }[] = [];
  let remaining = peopleToAccommodate;
  const reasons: string[] = [];

  for (const s of available) {
    if (remaining <= 0) break;
    const count = Math.min(remaining, s.available);
    allocations.push({ shelter: s, count });
    remaining -= count;
    reasons.push(`${count} people → ${s.name} (capacity: ${s.available} available)`);
  }

  if (remaining > 0) {
    reasons.push(`WARNING: ${remaining} people cannot be accommodated — insufficient shelter capacity`);
  }

  return { allocations, reasons };
}

// Road network graph — each road connects to multiple others, enabling real
// detours. Edges are bidirectional. Weights represent relative distance.
const ROAD_NETWORK: Record<string, { to: string; weight: number }[]> = {
  'Road A': [
    { to: 'Road B', weight: 3 },
    { to: 'Road E', weight: 5 },
  ],
  'Road B': [
    { to: 'Road A', weight: 3 },
    { to: 'Road C', weight: 4 },
    { to: 'Road E', weight: 2 },
  ],
  'Road C': [
    { to: 'Road B', weight: 4 },
    { to: 'Road D', weight: 3 },
    { to: 'Road F', weight: 6 },
  ],
  'Road D': [
    { to: 'Road C', weight: 3 },
    { to: 'Road F', weight: 2 },
    { to: 'Road G', weight: 4 },
  ],
  'Road E': [
    { to: 'Road A', weight: 5 },
    { to: 'Road B', weight: 2 },
    { to: 'Road F', weight: 3 },
  ],
  'Road F': [
    { to: 'Road E', weight: 3 },
    { to: 'Road C', weight: 6 },
    { to: 'Road D', weight: 2 },
    { to: 'Road G', weight: 3 },
  ],
  'Road G': [
    { to: 'Road D', weight: 4 },
    { to: 'Road F', weight: 3 },
  ],
};

// All road names in the network
const ALL_ROADS = Object.keys(ROAD_NETWORK);

const BLOCKED_CONDITIONS = ['Completely Blocked', 'Flooded', 'Unsafe', 'Damaged'];

// Dijkstra's algorithm to find shortest path between two roads, skipping blocked roads
function findShortestPath(
  start: string,
  end: string,
  blockedSet: Set<string>,
): string[] | null {
  if (blockedSet.has(start) || blockedSet.has(end)) return null;

  const distances: Record<string, number> = {};
  const previous: Record<string, string | null> = {};
  const visited = new Set<string>();

  for (const road of ALL_ROADS) {
    distances[road] = Infinity;
    previous[road] = null;
  }
  distances[start] = 0;

  while (visited.size < ALL_ROADS.length) {
    // Find unvisited node with smallest distance
    let current: string | null = null;
    let minDist = Infinity;
    for (const road of ALL_ROADS) {
      if (!visited.has(road) && distances[road] < minDist) {
        minDist = distances[road];
        current = road;
      }
    }
    if (current === null || minDist === Infinity) break;
    if (current === end) break;

    visited.add(current);

    const neighbors = ROAD_NETWORK[current] || [];
    for (const edge of neighbors) {
      if (blockedSet.has(edge.to) || visited.has(edge.to)) continue;
      const newDist = distances[current] + edge.weight;
      if (newDist < distances[edge.to]) {
        distances[edge.to] = newDist;
        previous[edge.to] = current;
      }
    }
  }

  if (distances[end] === Infinity) return null;

  // Reconstruct path
  const path: string[] = [];
  let node: string | null = end;
  while (node) {
    path.unshift(node);
    node = previous[node];
  }
  return path[0] === start ? path : null;
}

// Pick a sensible entry road based on team position, falling back to Road A
function pickEntryRoad(team: RescueTeam): string {
  // Use team latitude to pick a starting road — gives variety between teams
  if (team.latitude != null) {
    const idx = Math.abs(Math.floor(team.latitude * 10)) % ALL_ROADS.length;
    return ALL_ROADS[idx];
  }
  return 'Road A';
}

// Pick a sensible destination road based on SOS location
function pickDestinationRoad(sos: SOSReport): string {
  if (sos.latitude != null) {
    const idx = Math.abs(Math.floor(sos.latitude * 7)) % ALL_ROADS.length;
    return ALL_ROADS[idx];
  }
  return 'Road G';
}

// Generate a route string using real pathfinding on the road network.
// When roads are blocked, the algorithm finds a genuine detour through
// alternative roads rather than simply dropping the blocked road.
export function generateRoute(
  sos: SOSReport,
  team: RescueTeam,
  roadReports: RoadReport[],
): { route: string; blockedRoads: string[] } {
  const blocked = roadReports.filter((r) => BLOCKED_CONDITIONS.includes(r.condition));
  const blockedNames = [...new Set(blocked.map((r) => r.road_name))];
  const blockedSet = new Set(blockedNames);

  const entryRoad = pickEntryRoad(team);
  const destRoad = pickDestinationRoad(sos);

  // If entry or destination is blocked, shift to nearest unblocked road
  let start = entryRoad;
  let end = destRoad;
  if (blockedSet.has(start)) {
    start = ALL_ROADS.find((r) => !blockedSet.has(r)) || 'Road A';
  }
  if (blockedSet.has(end)) {
    end = [...ALL_ROADS].reverse().find((r) => !blockedSet.has(r)) || 'Road G';
  }

  const path = findShortestPath(start, end, blockedSet);

  if (path && path.length > 0) {
    const routeParts = [...path, 'Location'];
    return { route: routeParts.join(' → '), blockedRoads: blockedNames };
  }

  // Fallback: no path found (everything blocked) — report it explicitly
  return {
    route: `${start} → [No accessible route — all roads to destination are blocked] → Location`,
    blockedRoads: blockedNames,
  };
}

// Check if existing response plans are affected by a road report
export function checkPlansForRoadBlock(
  roadReport: RoadReport,
  plans: ResponsePlan[],
): ResponsePlan[] {
  if (!['Completely Blocked', 'Flooded', 'Unsafe', 'Damaged'].includes(roadReport.condition)) {
    return [];
  }
  return plans.filter(
    (p) => p.status === 'Active' && p.route && p.route.includes(roadReport.road_name),
  );
}

// Check if hospital is still suitable
export function checkHospitalStillSuitable(hospital: Hospital): boolean {
  return hospital.available_beds > 0 && hospital.emergency_status === 'Available';
}

// Check if shelter is still suitable for a given count
export function checkShelterStillSuitable(shelter: Shelter, count: number): boolean {
  return shelter.available >= count && shelter.status !== 'Full';
}
