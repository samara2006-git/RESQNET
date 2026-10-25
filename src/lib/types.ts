export type PortalRole = 'CITIZEN' | 'RESCUE_TEAM' | 'GOVERNMENT_AUTHORITY';

export interface DemoSession {
  session_id: string;
  portal_role: PortalRole;
  actor_id: string;
  team_id?: string;
}

export type SOSType =
  | 'Critical Medical Help'
  | 'Missing Person'
  | 'Trapped / Stranded'
  | 'Accident'
  | 'Need Rescue'
  | 'Need Evacuation'
  | 'Need Shelter'
  | 'Need Food / Water'
  | 'Need Medicine'
  | 'Found Missing Person'
  | 'Found Shelter'
  | 'Road Blockage'
  | 'Other Emergency';

export type MedicalCondition =
  | 'No medical help required'
  | 'Minor injury'
  | 'Serious injury'
  | 'Critical condition'
  | 'Unknown';

export type SOSPriority = 'Critical' | 'High' | 'Medium' | 'Low' | 'Under Assessment';
export type SOSStatus =
  | 'Submitted'
  | 'Under Assessment'
  | 'Assigned to Rescue Team'
  | 'Rescue Team Responding'
  | 'Rescue Team Reached'
  | 'Medical Help Assigned'
  | 'Evacuation in Progress'
  | 'Resolved'
  | 'Closed';

export type Confidence = 'Confirmed' | 'Reported' | 'Estimated' | 'Verification Required';

export interface SOSReport {
  id: string;
  incident_number: number;
  actor_id: string;
  source_type: string;
  sos_type: SOSType;
  latitude: number | null;
  longitude: number | null;
  location: string | null;
  people_count: number;
  children_count: number;
  elderly_count: number;
  injured_count: number;
  urgent_count: number;
  medical_condition: MedicalCondition;
  message: string | null;
  image_url: string | null;
  priority: SOSPriority;
  confidence: Confidence;
  status: SOSStatus;
  assigned_team_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface SOSUpdate {
  id: string;
  sos_id: string;
  actor_id: string;
  source_type: string;
  update_type: string;
  message: string | null;
  image_url: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
}

export interface MissingPersonReport {
  id: string;
  sos_id: string;
  name: string | null;
  age: number | null;
  gender: string | null;
  last_known_location: string | null;
  description: string | null;
  image_url: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface RoadReport {
  id: string;
  actor_id: string;
  source_type: string;
  road_name: string;
  latitude: number | null;
  longitude: number | null;
  condition: string;
  description: string | null;
  image_url: string | null;
  confidence: Confidence;
  created_at: string;
  updated_at: string;
}

export interface RescueTeam {
  id: string;
  team_code: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
  equipment: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface RescueTeamAssignment {
  id: string;
  sos_id: string;
  rescue_team_id: string;
  assigned_by: string;
  status: string;
  instructions: string | null;
  assigned_at: string;
  updated_at: string;
}

export interface Shelter {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  capacity: number;
  occupied: number;
  available: number;
  status: string;
  updated_at: string;
}

export interface Hospital {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  total_beds: number;
  occupied_beds: number;
  available_beds: number;
  icu_available: number;
  emergency_status: string;
  updated_at: string;
}

export interface Resource {
  id: string;
  resource_type: string;
  total: number;
  available: number;
  assigned: number;
  unavailable: number;
  location: string | null;
  updated_at: string;
}

export interface ResponsePlan {
  id: string;
  sos_id: string;
  assigned_team_id: string | null;
  route: string | null;
  destination: string | null;
  destination_type: string | null;
  eta: string | null;
  status: string;
  reason: string | null;
  ai_explanation: string | null;
  created_at: string;
  updated_at: string;
}

export interface DisasterState {
  id: string;
  disaster_type: string;
  severity: string;
  status: string;
  affected_boundary: unknown;
  summary: string | null;
  updated_at: string;
}

export interface Notification {
  id: string;
  actor_id: string;
  type: string;
  title: string;
  message: string | null;
  related_sos_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface SystemEvent {
  id: string;
  event_type: string;
  description: string;
  source: string;
  severity: string;
  related_sos_id: string | null;
  created_at: string;
}
