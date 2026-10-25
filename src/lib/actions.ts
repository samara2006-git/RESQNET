import { supabase } from './supabase';
import { calculatePriority, recommendRescueTeam, generateRoute } from './aiEngine';
import type { SOSReport, RescueTeam, RoadReport, ResponsePlan } from './types';

// Get next incident number
async function getNextIncidentNumber(): Promise<number> {
  const { data } = await supabase
    .from('sos_reports')
    .select('incident_number')
    .order('incident_number', { ascending: false })
    .limit(1);
  return (data && data.length > 0 ? data[0].incident_number : 1041);
}

// Insert a new SOS report
export async function createSOS(
  actorId: string,
  sos: {
    sos_type: string;
    latitude: number | null;
    longitude: number | null;
    location: string;
    people_count: number;
    children_count: number;
    elderly_count: number;
    injured_count: number;
    urgent_count: number;
    medical_condition: string;
    message: string;
    image_url: string | null;
  },
): Promise<{ data: SOSReport | null; error: string | null }> {
  const incidentNumber = await getNextIncidentNumber();
  const { priority } = calculatePriority({ ...sos, created_at: new Date().toISOString() });

  const { data, error } = await supabase
    .from('sos_reports')
    .insert({
      incident_number: incidentNumber,
      actor_id: actorId,
      source_type: 'Citizen',
      ...sos,
      priority,
      confidence: 'Reported',
      status: 'Submitted',
    })
    .select()
    .single();

  if (error) return { data: null, error: error.message };

  // Add initial timeline update
  await supabase.from('sos_updates').insert({
    sos_id: data.id,
    actor_id: actorId,
    source_type: 'Citizen',
    update_type: 'sos_created',
    message: `SOS submitted: ${sos.sos_type}`,
  });

  // Log system event
  await supabase.from('system_events').insert({
    event_type: 'NEW_SOS',
    description: `SOS #${incidentNumber} submitted — ${sos.sos_type} at ${sos.location || 'unknown location'}. Priority: ${priority}.`,
    source: 'Citizen',
    severity: priority === 'Critical' ? 'Critical' : priority === 'High' ? 'High' : 'Info',
    related_sos_id: data.id,
  });

  // Notify government authority
  await supabase.from('notifications').insert({
    actor_id: 'DEMO-AUTHORITY-01',
    type: 'new_sos',
    title: `New SOS #${incidentNumber}`,
    message: `${sos.sos_type} — ${sos.people_count} people affected. Priority: ${priority}.`,
    related_sos_id: data.id,
  });

  // AI auto-assignment: automatically pick the best available rescue team
  // based on capability, distance, and priority — no manual intervention needed
  await autoAssignRescueTeam(data.id);

  return { data, error: null };
}

// Automatically assign the best available rescue team to an SOS using AI logic.
// Falls back silently if no teams are available (authority can still assign manually).
export async function autoAssignRescueTeam(sosId: string): Promise<{ error: string | null }> {
  // Fetch the SOS, all teams, and all road reports
  const { data: sos } = await supabase.from('sos_reports').select('*').eq('id', sosId).single();
  if (!sos) return { error: 'SOS not found' };

  const { data: teams } = await supabase.from('rescue_teams').select('*');
  const { data: roads } = await supabase.from('road_reports').select('*');
  if (!teams || teams.length === 0) return { error: 'No rescue teams available' };

  const { team, reasons, eta } = recommendRescueTeam(
    sos as SOSReport,
    teams as RescueTeam[],
    (roads || []) as RoadReport[],
  );

  if (!team) {
    // No available teams — log and notify authority for manual assignment
    await supabase.from('sos_updates').insert({
      sos_id: sosId,
      actor_id: 'DEMO-AUTHORITY-01',
      source_type: 'AI Decision Engine',
      update_type: 'auto_assign_failed',
      message: 'AI auto-assignment attempted but no rescue teams are currently available. Manual assignment required.',
    });
    await supabase.from('system_events').insert({
      event_type: 'AUTO_ASSIGN_FAILED',
      description: `SOS #${(sos as SOSReport).incident_number}: No available rescue teams for auto-assignment. Manual assignment required.`,
      source: 'AI Decision Engine',
      severity: 'High',
      related_sos_id: sosId,
    });
    return { error: 'No available rescue teams' };
  }

  // Perform the actual assignment using the AI-recommended team
  const instructions = `AI auto-assigned ${team.name} as the nearest available team. ETA: ${eta}. Please respond immediately.`;
  return assignRescueTeam(sosId, team.id, 'DEMO-AUTHORITY-01', instructions, teams as RescueTeam[], (roads || []) as RoadReport[]);
}

// Edit an existing SOS report (citizen can update details before a team is assigned)
export async function updateSOS(
  sosId: string,
  actorId: string,
  updates: {
    sos_type?: string;
    latitude?: number | null;
    longitude?: number | null;
    location?: string;
    people_count?: number;
    children_count?: number;
    elderly_count?: number;
    injured_count?: number;
    urgent_count?: number;
    medical_condition?: string;
    message?: string;
    image_url?: string | null;
  },
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('sos_reports')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', sosId);
  if (error) return { error: error.message };

  await supabase.from('sos_updates').insert({
    sos_id: sosId,
    actor_id: actorId,
    source_type: 'Citizen',
    update_type: 'report_edited',
    message: 'Report details updated by citizen.',
  });

  return { error: null };
}

// Delete (cancel) an SOS report — only allowed while not yet assigned/resolved
export async function deleteSOS(
  sosId: string,
  actorId: string,
): Promise<{ error: string | null }> {
  // Clean up related rows first (these have ON DELETE CASCADE too, but we delete
  // explicitly so any failure is surfaced instead of silently ignored).
  const cleanup = [
    supabase.from('sos_updates').delete().eq('sos_id', sosId),
    supabase.from('missing_person_reports').delete().eq('sos_id', sosId),
    supabase.from('response_plans').delete().eq('sos_id', sosId),
    supabase.from('rescue_team_assignments').delete().eq('sos_id', sosId),
    supabase.from('notifications').delete().eq('related_sos_id', sosId),
  ];
  const results = await Promise.all(cleanup);
  const cleanupError = results.find((r) => r.error);
  if (cleanupError?.error) return { error: `Could not clean up related data: ${cleanupError.error.message}` };

  const { error } = await supabase.from('sos_reports').delete().eq('id', sosId);
  if (error) return { error: error.message };

  await supabase.from('system_events').insert({
    event_type: 'SOS_DELETED',
    description: `SOS ${sosId} removed by ${actorId}.`,
    source: actorId === 'DEMO-AUTHORITY-01' ? 'Government Authority' : 'Citizen',
    severity: 'Info',
  });

  return { error: null };
}

// Add an update to an existing SOS
export async function addSOSUpdate(
  sosId: string,
  actorId: string,
  sourceType: string,
  update: {
    update_type: string;
    message: string;
    image_url?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  },
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('sos_updates').insert({
    sos_id: sosId,
    actor_id: actorId,
    source_type: sourceType,
    ...update,
  });

  if (error) return { error: error.message };

  // Notify government
  await supabase.from('notifications').insert({
    actor_id: 'DEMO-AUTHORITY-01',
    type: 'sos_update',
    title: 'SOS Update Received',
    message: `${sourceType} sent an update on an incident.`,
    related_sos_id: sosId,
  });

  // Log system event
  await supabase.from('system_events').insert({
    event_type: 'SOS_UPDATE',
    description: `${sourceType} update: ${update.message}`,
    source: sourceType,
    severity: 'Info',
    related_sos_id: sosId,
  });

  return { error: null };
}

// Assign a rescue team to an SOS
export async function assignRescueTeam(
  sosId: string,
  teamId: string,
  assignedBy: string,
  instructions: string,
  teams: RescueTeam[],
  roadReports: RoadReport[],
): Promise<{ error: string | null }> {
  const team = teams.find((t) => t.id === teamId);
  if (!team) return { error: 'Team not found' };

  // Create assignment
  const { error: assignErr } = await supabase.from('rescue_team_assignments').insert({
    sos_id: sosId,
    rescue_team_id: teamId,
    assigned_by: assignedBy,
    status: 'Assigned',
    instructions,
  });
  if (assignErr) return { error: assignErr.message };

  // Update SOS status and assigned team
  await supabase
    .from('sos_reports')
    .update({ status: 'Assigned to Rescue Team', assigned_team_id: teamId, updated_at: new Date().toISOString() })
    .eq('id', sosId);

  // Update team status
  await supabase
    .from('rescue_teams')
    .update({ status: 'Assigned', updated_at: new Date().toISOString() })
    .eq('id', teamId);

  // Get the SOS for route generation
  const { data: sos } = await supabase.from('sos_reports').select('*').eq('id', sosId).single();
  if (sos) {
    const { route } = generateRoute(sos as SOSReport, team, roadReports);
    const { reasons } = recommendRescueTeam(sos as SOSReport, teams, roadReports);

    // Create response plan
    await supabase.from('response_plans').insert({
      sos_id: sosId,
      assigned_team_id: teamId,
      route,
      destination: null,
      destination_type: null,
      eta: '~15 min',
      status: 'Active',
      reason: 'Initial assignment by Government Authority',
      ai_explanation: reasons.join('\n'),
    });

    // Add timeline update
    await supabase.from('sos_updates').insert({
      sos_id: sosId,
      actor_id: assignedBy,
      source_type: 'Government Authority',
      update_type: 'team_assigned',
      message: `Rescue Team ${team.team_code} assigned. Route: ${route}`,
    });
  }

  // Notify rescue team
  await supabase.from('notifications').insert({
    actor_id: `RESCUE-${team.team_code}`,
    type: 'assignment',
    title: 'New Incident Assigned',
    message: `You have been assigned to an incident. ${instructions}`,
    related_sos_id: sosId,
  });

  // Notify citizen
  await supabase.from('notifications').insert({
    actor_id: sos?.actor_id || 'DEMO-CITIZEN-01',
    type: 'team_assigned',
    title: 'Rescue Team Assigned',
    message: `Rescue Team ${team.team_code} has been assigned to your SOS.`,
    related_sos_id: sosId,
  });

  // Log system event
  await supabase.from('system_events').insert({
    event_type: 'TEAM_ASSIGNED',
    description: `Rescue Team ${team.team_code} assigned to SOS #${sos?.incident_number || ''}.`,
    source: 'Government Authority',
    severity: 'High',
    related_sos_id: sosId,
  });

  return { error: null };
}

// Create a new rescue team
export async function createRescueTeam(team: {
  team_code: string;
  name: string;
  latitude?: number | null;
  longitude?: number | null;
  status?: string;
  equipment?: string[];
}): Promise<{ data: RescueTeam | null; error: string | null }> {
  const { data, error } = await supabase
    .from('rescue_teams')
    .insert({
      team_code: team.team_code.toUpperCase(),
      name: team.name,
      latitude: team.latitude ?? 28.6139,
      longitude: team.longitude ?? 77.209,
      status: team.status || 'Available',
      equipment: team.equipment || [],
    })
    .select()
    .single();

  if (error) return { data: null, error: error.message };

  await supabase.from('system_events').insert({
    event_type: 'TEAM_REGISTERED',
    description: `Rescue Team ${team.team_code.toUpperCase()} (${team.name}) registered and is now ${team.status || 'Available'}.`,
    source: 'Government Authority',
    severity: 'Info',
  });

  return { data, error: null };
}

// Report a road condition
export async function reportRoad(
  actorId: string,
  sourceType: string,
  report: {
    road_name: string;
    latitude: number | null;
    longitude: number | null;
    condition: string;
    description: string;
    image_url?: string | null;
  },
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('road_reports').insert({
    actor_id: actorId,
    source_type: sourceType,
    ...report,
    confidence: 'Reported',
  });

  if (error) return { error: error.message };

  // Log system event
  const isBlocked = ['Completely Blocked', 'Flooded', 'Unsafe', 'Damaged'].includes(report.condition);
  await supabase.from('system_events').insert({
    event_type: 'ROAD_REPORT',
    description: `Road ${report.road_name} reported as ${report.condition}. ${report.description || ''}`,
    source: sourceType,
    severity: isBlocked ? 'High' : 'Info',
  });

  // If road is blocked, check existing response plans and trigger replanning
  if (isBlocked) {
    await triggerReplanning(report.road_name);
  }

  // Notify government
  await supabase.from('notifications').insert({
    actor_id: 'DEMO-AUTHORITY-01',
    type: 'road_report',
    title: 'Road Condition Report',
    message: `${report.road_name}: ${report.condition}. ${report.description || ''}`,
  });

  return { error: null };
}

// Trigger replanning when a road becomes blocked
async function triggerReplanning(blockedRoadName: string): Promise<void> {
  // Get all active response plans
  const { data: plans } = await supabase
    .from('response_plans')
    .select('*')
    .eq('status', 'Active');

  if (!plans || plans.length === 0) return;

  for (const plan of plans as ResponsePlan[]) {
    if (plan.route && plan.route.includes(blockedRoadName)) {
      // This plan is affected — generate alternative route
      const { data: sos } = await supabase
        .from('sos_reports')
        .select('*')
        .eq('id', plan.sos_id)
        .single();
      const { data: team } = await supabase
        .from('rescue_teams')
        .select('*')
        .eq('id', plan.assigned_team_id)
        .single();
      const { data: roads } = await supabase.from('road_reports').select('*');

      if (sos && team) {
        const { route } = generateRoute(sos as SOSReport, team as RescueTeam, (roads || []) as RoadReport[]);
        const oldRoute = plan.route;

        // Update the response plan
        await supabase
          .from('response_plans')
          .update({
            route,
            reason: `Existing route became unavailable due to a newly reported road blockage on ${blockedRoadName}.`,
            ai_explanation: `Replanning triggered: ${blockedRoadName} is blocked. Alternative route generated.`,
            updated_at: new Date().toISOString(),
          })
          .eq('id', plan.id);

        // Notify rescue team
        await supabase.from('notifications').insert({
          actor_id: `RESCUE-${(team as RescueTeam).team_code}`,
          type: 'route_change',
          title: 'Route Updated — Replanning',
          message: `Your route has been updated. ${blockedRoadName} is blocked. New route: ${route}`,
          related_sos_id: plan.sos_id,
        });

        // Add timeline update
        await supabase.from('sos_updates').insert({
          sos_id: plan.sos_id,
          actor_id: 'DEMO-AUTHORITY-01',
          source_type: 'AI Decision Engine',
          update_type: 'replanning',
          message: `RESPONSE PLAN UPDATED — Route changed due to ${blockedRoadName} blockage. Before: ${oldRoute}. After: ${route}`,
        });

        // Log system event
        await supabase.from('system_events').insert({
          event_type: 'REPLANNING',
          description: `Dynamic replanning triggered for SOS #${(sos as SOSReport).incident_number}. Route changed: ${oldRoute} → ${route}. Reason: ${blockedRoadName} blocked.`,
          source: 'AI Decision Engine',
          severity: 'High',
          related_sos_id: plan.sos_id,
        });
      }
    }
  }
}

// Update SOS status
export async function updateSOSStatus(
  sosId: string,
  status: string,
  actorId: string,
  sourceType: string,
  message?: string,
): Promise<{ error: string | null }> {
  await supabase
    .from('sos_reports')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', sosId);

  await supabase.from('sos_updates').insert({
    sos_id: sosId,
    actor_id: actorId,
    source_type: sourceType,
    update_type: 'status_change',
    message: message || `Status updated to: ${status}`,
  });

  // Notify citizen
  const { data: sos } = await supabase.from('sos_reports').select('actor_id, incident_number').eq('id', sosId).single();
  if (sos) {
    await supabase.from('notifications').insert({
      actor_id: sos.actor_id,
      type: 'status_update',
      title: `SOS #${sos.incident_number} Status Update`,
      message: message || `Status updated to: ${status}`,
      related_sos_id: sosId,
    });
  }

  // Log system event
  await supabase.from('system_events').insert({
    event_type: 'STATUS_CHANGE',
    description: `SOS #${sos?.incident_number || ''} status changed to ${status}. ${message || ''}`,
    source: sourceType,
    severity: status === 'Resolved' ? 'Info' : 'Medium',
    related_sos_id: sosId,
  });

  return { error: null };
}

// Update rescue team status and location
export async function updateRescueTeam(
  teamId: string,
  updates: { status?: string; latitude?: number; longitude?: number },
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('rescue_teams')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', teamId);
  return { error: error?.message || null };
}

// Update shelter occupied count
export async function updateShelterOccupancy(
  shelterId: string,
  occupied: number,
): Promise<{ error: string | null }> {
  const { data: shelter } = await supabase.from('shelters').select('capacity').eq('id', shelterId).single();
  if (!shelter) return { error: 'Shelter not found' };
  const status = occupied >= shelter.capacity ? 'Full' : 'Available';
  const { error } = await supabase
    .from('shelters')
    .update({ occupied, status, updated_at: new Date().toISOString() })
    .eq('id', shelterId);
  return { error: error?.message || null };
}

// Update hospital capacity
export async function updateHospitalCapacity(
  hospitalId: string,
  occupiedBeds: number,
  icuAvailable?: number,
): Promise<{ error: string | null }> {
  const { data: hosp } = await supabase.from('hospitals').select('total_beds').eq('id', hospitalId).single();
  if (!hosp) return { error: 'Hospital not found' };
  const status = occupiedBeds >= hosp.total_beds ? 'Full' : 'Available';
  const updates: Record<string, unknown> = { occupied_beds: occupiedBeds, emergency_status: status, updated_at: new Date().toISOString() };
  if (icuAvailable !== undefined) updates.icu_available = icuAvailable;
  const { error } = await supabase.from('hospitals').update(updates).eq('id', hospitalId);
  return { error: error?.message || null };
}

// Update disaster state
export async function updateDisasterState(
  disasterType: string,
  severity: string,
  summary: string,
): Promise<{ error: string | null }> {
  const { data: existing } = await supabase.from('disaster_state').select('id').eq('status', 'Active').limit(1);
  if (existing && existing.length > 0) {
    const { error } = await supabase
      .from('disaster_state')
      .update({ disaster_type: disasterType, severity, summary, updated_at: new Date().toISOString() })
      .eq('id', existing[0].id);
    return { error: error?.message || null };
  }
  const { error } = await supabase.from('disaster_state').insert({
    disaster_type: disasterType,
    severity,
    status: 'Active',
    summary,
  });
  return { error: error?.message || null };
}

// Mark notification as read
export async function markNotificationRead(id: string): Promise<void> {
  await supabase.from('notifications').update({ is_read: true }).eq('id', id);
}

// Create a missing person report
export async function createMissingPerson(
  sosId: string,
  report: {
    name: string;
    age: number;
    gender: string;
    last_known_location: string;
    description: string;
    image_url: string | null;
  },
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('missing_person_reports').insert({
    sos_id: sosId,
    ...report,
    status: 'Missing',
  });
  if (error) return { error: error.message };

  await supabase.from('system_events').insert({
    event_type: 'MISSING_PERSON',
    description: `Missing person report: ${report.name}, ${report.age} years old. Last seen: ${report.last_known_location}`,
    source: 'Citizen',
    severity: 'High',
    related_sos_id: sosId,
  });

  await supabase.from('notifications').insert({
    actor_id: 'DEMO-AUTHORITY-01',
    type: 'missing_person',
    title: 'New Missing Person Report',
    message: `${report.name}, ${report.age}y, ${report.gender}. Last seen: ${report.last_known_location}`,
    related_sos_id: sosId,
  });

  return { error: null };
}
