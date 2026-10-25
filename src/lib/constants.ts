import type { SOSType, MedicalCondition, SOSPriority, SOSStatus, Confidence } from './types';

export const SOS_TYPES: SOSType[] = [
  'Critical Medical Help',
  'Missing Person',
  'Trapped / Stranded',
  'Accident',
  'Need Rescue',
  'Need Evacuation',
  'Need Shelter',
  'Need Food / Water',
  'Need Medicine',
  'Found Missing Person',
  'Found Shelter',
  'Road Blockage',
  'Other Emergency',
];

export const MEDICAL_CONDITIONS: MedicalCondition[] = [
  'No medical help required',
  'Minor injury',
  'Serious injury',
  'Critical condition',
  'Unknown',
];

export const ROAD_CONDITIONS = [
  'Open',
  'Partially Blocked',
  'Completely Blocked',
  'Flooded',
  'Damaged',
  'Unsafe',
  'Unknown',
] as const;

export const RESCUE_TEAM_STATUSES = [
  'Available',
  'Assigned',
  'Responding',
  'Busy',
  'Returning',
  'Unavailable',
] as const;

export const CONFIDENCE_LEVELS: Confidence[] = [
  'Confirmed',
  'Reported',
  'Estimated',
  'Verification Required',
];

export const DISASTER_TYPES = [
  'Flood',
  'Cyclone',
  'Earthquake',
  'Landslide',
  'Forest Fire',
] as const;

export const SOS_STATUSES: SOSStatus[] = [
  'Submitted',
  'Under Assessment',
  'Assigned to Rescue Team',
  'Rescue Team Responding',
  'Rescue Team Reached',
  'Medical Help Assigned',
  'Evacuation in Progress',
  'Resolved',
  'Closed',
];

export const PRIORITY_LEVELS: SOSPriority[] = [
  'Critical',
  'High',
  'Medium',
  'Low',
  'Under Assessment',
];

export const DISASTER_PARAMS: Record<string, string[]> = {
  Flood: ['Water Level', 'Flood Boundary', 'Rainfall', 'Stranded People', 'Road Accessibility', 'Boats', 'Shelters', 'Hospitals'],
  Earthquake: ['Damaged Buildings', 'Collapsed Structures', 'Trapped People', 'Injuries', 'Road Damage', 'Rescue Teams', 'Hospitals'],
  Cyclone: ['Wind Speed', 'Rainfall', 'Storm Impact', 'Coastal Risk', 'Evacuation Areas', 'Shelters', 'Roads'],
  Landslide: ['Debris', 'Road Blockage', 'Trapped People', 'Terrain', 'Rescue Accessibility'],
  'Forest Fire': ['Fire Location', 'Fire Spread', 'Wind', 'Population at Risk', 'Evacuation Routes'],
};

export const RESCUE_TEAM_ACTORS = [
  { actor_id: 'RESCUE-R1', team_code: 'R1', name: 'Rescue Team R1' },
  { actor_id: 'RESCUE-R2', team_code: 'R2', name: 'Rescue Team R2' },
  { actor_id: 'RESCUE-R3', team_code: 'R3', name: 'Rescue Team R3' },
];

export function priorityColor(priority: string): string {
  switch (priority) {
    case 'Critical': return 'bg-red-600 text-white';
    case 'High': return 'bg-orange-500 text-white';
    case 'Medium': return 'bg-yellow-400 text-black';
    case 'Low': return 'bg-green-500 text-white';
    default: return 'bg-slate-400 text-white';
  }
}

export function statusColor(status: string): string {
  switch (status) {
    case 'Submitted': return 'bg-slate-200 text-slate-800';
    case 'Under Assessment': return 'bg-blue-100 text-blue-800';
    case 'Assigned to Rescue Team': return 'bg-indigo-100 text-indigo-800';
    case 'Rescue Team Responding': return 'bg-amber-100 text-amber-800';
    case 'Rescue Team Reached': return 'bg-teal-100 text-teal-800';
    case 'Medical Help Assigned': return 'bg-purple-100 text-purple-800';
    case 'Evacuation in Progress': return 'bg-cyan-100 text-cyan-800';
    case 'Resolved': return 'bg-green-100 text-green-800';
    case 'Closed': return 'bg-slate-100 text-slate-500';
    default: return 'bg-slate-200 text-slate-800';
  }
}

export function roadConditionColor(condition: string): string {
  switch (condition) {
    case 'Open': return 'bg-green-100 text-green-800 border-green-300';
    case 'Partially Blocked': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
    case 'Completely Blocked': return 'bg-red-100 text-red-800 border-red-300';
    case 'Flooded': return 'bg-blue-100 text-blue-800 border-blue-300';
    case 'Damaged': return 'bg-orange-100 text-orange-800 border-orange-300';
    case 'Unsafe': return 'bg-red-100 text-red-800 border-red-300';
    default: return 'bg-slate-100 text-slate-800 border-slate-300';
  }
}

export function teamStatusColor(status: string): string {
  switch (status) {
    case 'Available': return 'bg-green-100 text-green-800 border-green-300';
    case 'Assigned': return 'bg-indigo-100 text-indigo-800 border-indigo-300';
    case 'Responding': return 'bg-amber-100 text-amber-800 border-amber-300';
    case 'Busy': return 'bg-red-100 text-red-800 border-red-300';
    case 'Returning': return 'bg-cyan-100 text-cyan-800 border-cyan-300';
    case 'Unavailable': return 'bg-slate-200 text-slate-600 border-slate-300';
    default: return 'bg-slate-100 text-slate-800 border-slate-300';
  }
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
