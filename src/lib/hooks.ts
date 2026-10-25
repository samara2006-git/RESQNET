import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import type {
  SOSReport, SOSUpdate, RoadReport, RescueTeam, RescueTeamAssignment,
  Shelter, Hospital, Resource, ResponsePlan, DisasterState, Notification, SystemEvent,
} from './types';

function useTable<T>(
  table: string,
  select: string = '*',
  filter?: { column: string; value: string | null },
  order?: { column: string; ascending: boolean },
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    let q = supabase.from(table).select(select);
    if (filter) {
      q = q.eq(filter.column, filter.value);
    }
    if (order) {
      q = q.order(order.column, { ascending: order.ascending });
    }
    const { data: result, error: err } = await q;
    if (err) setError(err.message);
    else setData((result || []) as T[]);
    setLoading(false);
  }, [table, select, filter?.column, filter?.value, order?.column, order?.ascending]);

  useEffect(() => {
    fetchData();
    const channel = supabase
      .channel(`realtime-${table}-${filter?.column || 'all'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetchData, table, filter?.column, filter?.value]);

  return { data, loading, error, refetch: fetchData };
}

export function useSOSReports(filterActorId?: string) {
  const filter = filterActorId ? { column: 'actor_id', value: filterActorId } : undefined;
  return useTable<SOSReport>('sos_reports', '*', filter, { column: 'created_at', ascending: false });
}

export function useSOSUpdates(sosId?: string) {
  const filter = sosId ? { column: 'sos_id', value: sosId } : undefined;
  return useTable<SOSUpdate>('sos_updates', '*', filter, { column: 'created_at', ascending: true });
}

export function useRoadReports() {
  return useTable<RoadReport>('road_reports', '*', undefined, { column: 'created_at', ascending: false });
}

export function useRescueTeams() {
  return useTable<RescueTeam>('rescue_teams', '*', undefined, { column: 'team_code', ascending: true });
}

export function useAssignments(teamId?: string) {
  const filter = teamId ? { column: 'rescue_team_id', value: teamId } : undefined;
  return useTable<RescueTeamAssignment>('rescue_team_assignments', '*', filter, { column: 'assigned_at', ascending: false });
}

export function useShelters() {
  return useTable<Shelter>('shelters');
}

export function useHospitals() {
  return useTable<Hospital>('hospitals');
}

export function useResources() {
  return useTable<Resource>('resources');
}

export function useResponsePlans(sosId?: string) {
  const filter = sosId ? { column: 'sos_id', value: sosId } : undefined;
  return useTable<ResponsePlan>('response_plans', '*', filter, { column: 'created_at', ascending: false });
}

export function useDisasterState() {
  return useTable<DisasterState>('disaster_state', '*', undefined, { column: 'updated_at', ascending: false });
}

export function useNotifications(actorId?: string) {
  const filter = actorId ? { column: 'actor_id', value: actorId } : undefined;
  return useTable<Notification>('notifications', '*', filter, { column: 'created_at', ascending: false });
}

export function useSystemEvents() {
  return useTable<SystemEvent>('system_events', '*', undefined, { column: 'created_at', ascending: false });
}

export function useMissingPersons(sosId?: string) {
  const filter = sosId ? { column: 'sos_id', value: sosId } : undefined;
  return useTable<import('./types').MissingPersonReport>('missing_person_reports', '*', filter, { column: 'created_at', ascending: false });
}
