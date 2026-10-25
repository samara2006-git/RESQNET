import { useState, useEffect } from 'react';
import {
  LayoutDashboard, Siren, Map, FileText, Users, Bell, User,
  ArrowLeft, AlertCircle, Navigation, CheckCircle, Truck, Construction,
  Wrench, MapPin, Clock, ChevronRight, LifeBuoy,
} from 'lucide-react';
import Layout from '@/components/Layout';
import {
  Badge, Card, Button, Field, Input, Select, Textarea, StatCard,
  SectionTitle, EmptyState, LoadingSpinner,
} from '@/components/ui';
import DisasterMap from '@/components/DisasterMap';
import { useSession } from '@/lib/session';
import {
  useRescueTeams, useAssignments, useSOSReports, useSOSUpdates,
  useRoadReports, useResponsePlans,
} from '@/lib/hooks';
import {
  updateSOSStatus, addSOSUpdate, reportRoad, updateRescueTeam,
} from '@/lib/actions';
import {
  priorityColor, statusColor, roadConditionColor, teamStatusColor,
  formatTime, timeAgo, ROAD_CONDITIONS, RESCUE_TEAM_STATUSES, RESCUE_TEAM_ACTORS,
} from '@/lib/constants';
import { supabase } from '@/lib/supabase';
import type { SOSReport, RescueTeam } from '@/lib/types';

type Page = 'dashboard' | 'incidents' | 'incident_detail' | 'road_report' | 'team_status' | 'map';

export default function RescueTeamPortal() {
  const { session, setPortal } = useSession();
  const [page, setPage] = useState<Page>('dashboard');
  const [selectedSOSId, setSelectedSOSId] = useState<string | null>(null);

  const teamId = session?.team_id;
  const { data: teams } = useRescueTeams();
  const { data: assignments } = useAssignments(teamId);
  const { data: allReports } = useSOSReports();
  const { data: roadReports } = useRoadReports();
  const { data: responsePlans } = useResponsePlans();

  // If no team selected, show team selector
  if (!teamId) {
    return <TeamSelector />;
  }

  const team = teams.find((t) => t.id === teamId);
  const assignedSOSIds = assignments.map((a) => a.sos_id);
  const assignedReports = allReports.filter((r) => assignedSOSIds.includes(r.id));
  const nearbyCritical = allReports.filter(
    (r) => r.priority === 'Critical' && !assignedSOSIds.includes(r.id) && !['Resolved', 'Closed'].includes(r.status),
  );

  const navItems = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'incidents', label: 'Assigned Incidents', icon: Siren },
    { key: 'road_report', label: 'Road Report', icon: Construction },
    { key: 'team_status', label: 'Team Status', icon: Users },
    { key: 'map', label: 'Map', icon: Map },
  ];

  const handleNavigate = (key: string) => {
    setPage(key as Page);
    if (key !== 'incident_detail') setSelectedSOSId(null);
  };

  const openIncident = (id: string) => {
    setSelectedSOSId(id);
    setPage('incident_detail');
  };

  return (
    <Layout
      navItems={navItems}
      activePage={page}
      onNavigate={handleNavigate}
      portalColor="bg-blue-700 text-white"
      portalLabel={`Rescue Team ${team?.team_code || ''}`}
    >
      {page === 'dashboard' && (
        <RescueDashboard
          team={team}
          assignedReports={assignedReports}
          nearbyCritical={nearbyCritical}
          responsePlans={responsePlans}
          onOpenIncident={openIncident}
        />
      )}
      {page === 'incidents' && (
        <AssignedIncidents reports={assignedReports} onOpen={openIncident} />
      )}
      {page === 'incident_detail' && selectedSOSId && (
        <IncidentDetail
          sosId={selectedSOSId}
          team={team}
          actorId={session.actor_id}
          onBack={() => setPage('incidents')}
        />
      )}
      {page === 'road_report' && (
        <RoadReportForm actorId={session.actor_id} teamId={teamId} onDone={() => setPage('dashboard')} />
      )}
      {page === 'team_status' && (
        <TeamStatusPanel team={team} onUpdate={(updates) => updateRescueTeam(teamId, updates)} />
      )}
      {page === 'map' && (
        <RescueMap assignedReports={assignedReports} team={team} roadReports={roadReports} allReports={allReports} />
      )}
    </Layout>
  );
}

function TeamSelector() {
  const { setPortal } = useSession();
  const { data: teams, loading } = useRescueTeams();

  if (loading) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <LifeBuoy className="w-12 h-12 text-blue-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Select Rescue Team</h2>
        <p className="text-sm text-slate-500 mb-6">Choose your team to enter the Rescue Team Portal.</p>
        <div className="space-y-3">
          {teams.map((t) => (
            <button
              key={t.id}
              onClick={() => setPortal('RESCUE_TEAM', `RESCUE-${t.team_code}`, t.id)}
              className="w-full flex items-center justify-between p-4 border-2 border-blue-600 bg-white rounded-lg hover:bg-blue-50 transition-colors text-blue-700"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                  {t.team_code}
                </div>
                <div className="text-left">
                  <div className="font-bold">{t.name}</div>
                  <div className="text-xs text-slate-500">Status: {t.status}</div>
                </div>
              </div>
              <ChevronRight className="w-5 h-5" />
            </button>
          ))}
        </div>
        <button
          onClick={() => setPortal('CITIZEN')}
          className="mt-6 text-sm text-slate-500 hover:text-slate-700"
        >
          ← Back to Portal Selection
        </button>
      </div>
    </div>
  );
}

function RescueDashboard({
  team, assignedReports, nearbyCritical, responsePlans, onOpenIncident,
}: {
  team?: RescueTeam;
  assignedReports: SOSReport[];
  nearbyCritical: SOSReport[];
  responsePlans: import('@/lib/types').ResponsePlan[];
  onOpenIncident: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Rescue Dashboard</h1>
          {team && (
            <div className="flex items-center gap-2 mt-1">
              <Badge className={teamStatusColor(team.status)}>{team.status}</Badge>
              <span className="text-sm text-slate-500">{team.name}</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Assigned" value={assignedReports.length} icon={<Siren className="w-8 h-8 text-blue-500" />} />
        <StatCard label="Critical Nearby" value={nearbyCritical.length} icon={<AlertCircle className="w-8 h-8 text-red-500" />} color="text-red-600" />
        <StatCard label="Active Plans" value={responsePlans.filter((p) => p.status === 'Active').length} icon={<Navigation className="w-8 h-8 text-indigo-500" />} color="text-indigo-600" />
        <StatCard label="Responding" value={assignedReports.filter((r) => r.status === 'Rescue Team Responding').length} icon={<Truck className="w-8 h-8 text-amber-500" />} color="text-amber-600" />
      </div>

      <SectionTitle>Assigned Incidents</SectionTitle>
      {assignedReports.length === 0 ? (
        <EmptyState message="No incidents assigned to your team." icon={<Siren className="w-8 h-8" />} />
      ) : (
        <div className="space-y-2">
          {assignedReports.map((r) => {
            const plan = responsePlans.find((p) => p.sos_id === r.id && p.status === 'Active');
            return (
              <button
                key={r.id}
                onClick={() => onOpenIncident(r.id)}
                className="w-full text-left bg-white rounded-lg border border-slate-200 p-4 hover:border-slate-400 transition-colors"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">SOS #{r.incident_number}</span>
                    <Badge className={priorityColor(r.priority)}>{r.priority}</Badge>
                  </div>
                  <Badge className={statusColor(r.status)}>{r.status}</Badge>
                </div>
                <div className="text-sm text-slate-600">
                  <div>{r.sos_type} — {r.location}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {r.people_count} people · {r.injured_count} injured · {timeAgo(r.created_at)}
                  </div>
                  {plan?.route && (
                    <div className="text-xs text-indigo-600 mt-1">Route: {plan.route}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {nearbyCritical.length > 0 && (
        <>
          <SectionTitle>Critical Nearby Incidents</SectionTitle>
          <div className="space-y-2">
            {nearbyCritical.slice(0, 5).map((r) => (
              <div key={r.id} className="bg-red-50 border border-red-200 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800">SOS #{r.incident_number}</span>
                    <span className="text-sm text-slate-600 ml-2">{r.sos_type} — {r.location}</span>
                  </div>
                  <Badge className={priorityColor(r.priority)}>{r.priority}</Badge>
                </div>
                <div className="text-xs text-slate-500 mt-1">{r.people_count} people · {r.injured_count} injured</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function AssignedIncidents({ reports, onOpen }: { reports: SOSReport[]; onOpen: (id: string) => void }) {
  return (
    <div className="space-y-3">
      <SectionTitle>Assigned Incidents</SectionTitle>
      {reports.length === 0 ? (
        <EmptyState message="No incidents assigned." icon={<Siren className="w-8 h-8" />} />
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <button
              key={r.id}
              onClick={() => onOpen(r.id)}
              className="w-full text-left bg-white rounded-lg border border-slate-200 p-4 hover:border-slate-400 transition-colors flex items-center justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-bold text-slate-800">SOS #{r.incident_number}</span>
                  <Badge className={priorityColor(r.priority)}>{r.priority}</Badge>
                </div>
                <div className="text-sm text-slate-600">{r.sos_type} — {r.location}</div>
                <div className="text-xs text-slate-400">{r.people_count} people · {timeAgo(r.created_at)}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={statusColor(r.status)}>{r.status}</Badge>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function IncidentDetail({ sosId, team, actorId, onBack }: { sosId: string; team?: RescueTeam; actorId: string; onBack: () => void }) {
  const { data: updates, loading: updatesLoading } = useSOSUpdates(sosId);
  const { data: responsePlans } = useResponsePlans(sosId);
  const [sos, setSos] = useState<SOSReport | null>(null);
  const [updateMsg, setUpdateMsg] = useState('');
  const [updateType, setUpdateType] = useState('field_update');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    supabase.from('sos_reports').select('*').eq('id', sosId).single().then(({ data }) => {
      setSos(data as SOSReport);
    });
  }, [sosId, updates]);

  const plan = responsePlans.find((p) => p.status === 'Active');

  const handleAction = async (action: string, status: string, message: string) => {
    setSending(true);
    await updateSOSStatus(sosId, status, actorId, 'Rescue Team', message);
    if (team) {
      if (status === 'Rescue Team Responding') {
        await updateRescueTeam(team.id, { status: 'Responding' });
      } else if (status === 'Rescue Team Reached') {
        await updateRescueTeam(team.id, { status: 'Busy' });
      } else if (status === 'Resolved') {
        await updateRescueTeam(team.id, { status: 'Returning' });
      }
    }
    setSos({ ...sos!, status: status as SOSReport['status'] });
    setSending(false);
  };

  const handleFieldUpdate = async () => {
    if (!updateMsg.trim()) return;
    setSending(true);
    await addSOSUpdate(sosId, actorId, 'Rescue Team', {
      update_type: updateType,
      message: updateMsg,
    });
    setUpdateMsg('');
    setSending(false);
  };

  if (!sos) return <LoadingSpinner />;

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-slate-600 hover:text-slate-800">
        <ArrowLeft className="w-4 h-4" /> Back to Incidents
      </button>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">SOS #{sos.incident_number}</h1>
          <p className="text-sm text-slate-500">{sos.sos_type} — {formatTime(sos.created_at)}</p>
        </div>
        <div className="flex gap-2">
          <Badge className={priorityColor(sos.priority)}>{sos.priority}</Badge>
          <Badge className={statusColor(sos.status)}>{sos.status}</Badge>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <SectionTitle>Incident Information</SectionTitle>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Location:</dt><dd className="font-medium text-slate-800">{sos.location || 'N/A'}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">People:</dt><dd className="font-medium text-slate-800">{sos.people_count}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Children:</dt><dd className="font-medium text-slate-800">{sos.children_count}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Elderly:</dt><dd className="font-medium text-slate-800">{sos.elderly_count}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Injured:</dt><dd className="font-medium text-slate-800">{sos.injured_count}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Urgent:</dt><dd className="font-medium text-slate-800">{sos.urgent_count}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Medical:</dt><dd className="font-medium text-slate-800">{sos.medical_condition}</dd></div>
          </dl>
          {sos.message && <div className="mt-3 pt-3 border-t"><div className="text-xs text-slate-500 mb-1">Citizen Message:</div><p className="text-sm text-slate-700">{sos.message}</p></div>}
          {sos.image_url && <div className="mt-3"><img src={sos.image_url} alt="SOS" className="w-full rounded border border-slate-200" /></div>}
        </Card>

        <Card>
          <SectionTitle>Response Plan</SectionTitle>
          {plan ? (
            <div className="space-y-2 text-sm">
              <div><strong>Route:</strong> {plan.route}</div>
              <div><strong>ETA:</strong> {plan.eta}</div>
              <div><strong>Destination:</strong> {plan.destination || 'N/A'}</div>
              {plan.ai_explanation && (
                <div className="mt-2 p-2 bg-indigo-50 rounded text-xs">
                  <strong>AI Reason:</strong> {plan.ai_explanation}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No active response plan.</p>
          )}
        </Card>
      </div>

      {/* Map */}
      {sos.latitude && sos.longitude && (
        <Card>
          <SectionTitle>Location Map</SectionTitle>
          <DisasterMap
            markers={[
              { lat: sos.latitude, lng: sos.longitude, type: 'sos_critical' as const, label: `SOS #${sos.incident_number}` },
              ...(team?.latitude && team?.longitude ? [{ lat: team.latitude, lng: team.longitude, type: 'rescue_team' as const, label: team.name }] : []),
            ]}
            center={[sos.latitude, sos.longitude]}
            height="300px"
          />
        </Card>
      )}

      {/* Action Buttons */}
      <Card>
        <SectionTitle>Actions</SectionTitle>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => handleAction('accept', 'Assigned to Rescue Team', 'Assignment accepted')} variant="primary" size="sm" disabled={sending || sos.status !== 'Assigned to Rescue Team'}>
            Accept Assignment
          </Button>
          <Button onClick={() => handleAction('start', 'Rescue Team Responding', 'Rescue team started responding')} variant="secondary" size="sm" disabled={sending || sos.status !== 'Assigned to Rescue Team'}>
            Start Response
          </Button>
          <Button onClick={() => handleAction('reached', 'Rescue Team Reached', 'Rescue team reached the location')} variant="warning" size="sm" disabled={sending || sos.status !== 'Rescue Team Responding'}>
            Reached Location
          </Button>
          <Button onClick={() => handleAction('progress', 'Evacuation in Progress', 'Rescue in progress')} variant="secondary" size="sm" disabled={sending || sos.status !== 'Rescue Team Reached'}>
            Rescue in Progress
          </Button>
          <Button onClick={() => handleAction('completed', 'Resolved', 'Rescue completed')} variant="success" size="sm" disabled={sending || sos.status === 'Resolved' || sos.status === 'Closed'}>
            Rescue Completed
          </Button>
        </div>
      </Card>

      {/* Field Update */}
      {sos.status !== 'Resolved' && sos.status !== 'Closed' && (
        <Card>
          <SectionTitle>Send Field Update</SectionTitle>
          <div className="space-y-2">
            <Select value={updateType} onChange={(e) => setUpdateType(e.target.value)}>
              <option value="field_update">General Field Update</option>
              <option value="people_rescued">People Rescued</option>
              <option value="medical_req">Medical Requirements</option>
              <option value="need_ambulance">Need Ambulance</option>
              <option value="need_boat">Need Boat</option>
              <option value="need_medical_support">Need Medical Support</option>
              <option value="need_evacuation_support">Need Evacuation Support</option>
              <option value="need_additional_team">Need Additional Rescue Team</option>
              <option value="equipment_req">Equipment Requirement</option>
            </Select>
            <Textarea
              rows={2}
              placeholder="Example: Reached the location. Five people found. Two require urgent medical attention."
              value={updateMsg}
              onChange={(e) => setUpdateMsg(e.target.value)}
            />
            <div className="flex justify-end">
              <Button onClick={handleFieldUpdate} variant="primary" size="sm" disabled={sending || !updateMsg.trim()}>
                {sending ? 'Sending...' : 'Send Update'}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Timeline */}
      <Card>
        <SectionTitle>Incident Timeline</SectionTitle>
        {updatesLoading ? <LoadingSpinner /> : (
          <div className="space-y-3">
            {updates.map((u, i) => (
              <div key={u.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className={`w-2.5 h-2.5 rounded-full ${u.source_type === 'Citizen' ? 'bg-red-500' : u.source_type === 'Rescue Team' ? 'bg-blue-500' : u.source_type === 'AI Decision Engine' ? 'bg-purple-500' : 'bg-slate-400'}`} />
                  {i < updates.length - 1 && <div className="w-px flex-1 bg-slate-200" />}
                </div>
                <div className="flex-1 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">{formatTime(u.created_at)}</span>
                    <Badge className="bg-slate-100 text-slate-600">{u.source_type}</Badge>
                  </div>
                  <p className="text-sm text-slate-700 mt-1">{u.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function RoadReportForm({ actorId, teamId, onDone }: { actorId: string; teamId: string; onDone: () => void }) {
  const [roadName, setRoadName] = useState('');
  const [condition, setCondition] = useState('Completely Blocked');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const useGPS = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => { setLat(pos.coords.latitude); setLng(pos.coords.longitude); },
      () => setError('Could not get GPS location.'),
    );
  };

  const handleSubmit = async () => {
    if (!roadName) { setError('Please enter a road name.'); return; }
    setSending(true);
    setError(null);
    const { error: err } = await reportRoad(actorId, 'Rescue Team', {
      road_name: roadName,
      latitude: lat,
      longitude: lng,
      condition,
      description,
    });
    setSending(false);
    if (err) { setError(err); return; }
    setSuccess(true);
  };

  if (success) {
    return (
      <div className="max-w-md mx-auto text-center py-12">
        <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-800 mb-2">Road Report Submitted</h2>
        <p className="text-sm text-slate-500 mb-6">
          {roadName} has been reported as {condition}. The Government Authority map has been updated.
          {['Completely Blocked', 'Flooded', 'Unsafe', 'Damaged'].includes(condition) && ' Automatic replanning has been triggered for affected routes.'}
        </p>
        <Button onClick={onDone} variant="primary">Back to Dashboard</Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Construction className="w-5 h-5 text-blue-600" />
        <h1 className="text-xl font-bold text-slate-800">Report Road Condition</h1>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
        </div>
      )}

      <Card className="space-y-4">
        <Field label="Road Name" required>
          <Input placeholder="e.g. MG Road, Road B" value={roadName} onChange={(e) => setRoadName(e.target.value)} />
        </Field>
        <Field label="Road Condition" required>
          <Select value={condition} onChange={(e) => setCondition(e.target.value)}>
            {ROAD_CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Location">
          <div className="flex gap-2 mb-2">
            <Button onClick={useGPS} variant="secondary" size="sm"><MapPin className="w-4 h-4 inline mr-1" /> Share GPS</Button>
            {lat && lng && <span className="text-xs text-slate-500 self-center">{lat.toFixed(4)}, {lng.toFixed(4)}</span>}
          </div>
          <DisasterMap
            markers={lat && lng ? [{ lat, lng, type: 'road_partial' as const, label: roadName || 'Road' }] : []}
            onMapClick={(la, ln) => { setLat(la); setLng(ln); }}
            showClickToSelect
            height="200px"
          />
        </Field>
        <Field label="Description">
          <Textarea rows={2} placeholder="e.g. Flood water and debris blocking the road" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Button onClick={handleSubmit} variant="primary" disabled={sending}>
          {sending ? 'Submitting...' : 'Submit Road Report'}
        </Button>
      </Card>
    </div>
  );
}

function TeamStatusPanel({ team, onUpdate }: { team?: RescueTeam; onUpdate: (updates: { status?: string; latitude?: number; longitude?: number }) => Promise<{ error: string | null }> }) {
  const [status, setStatus] = useState(team?.status || 'Available');
  const [lat, setLat] = useState(team?.latitude || null);
  const [lng, setLng] = useState(team?.longitude || null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const useGPS = () => {
    navigator.geolocation?.getCurrentPosition((pos) => {
      setLat(pos.coords.latitude);
      setLng(pos.coords.longitude);
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const updates: { status?: string; latitude?: number; longitude?: number } = {};
    if (status !== team?.status) updates.status = status;
    if (lat !== team?.latitude) updates.latitude = lat || undefined;
    if (lng !== team?.longitude) updates.longitude = lng || undefined;
    if (Object.keys(updates).length > 0) {
      const { error: err } = await onUpdate(updates);
      if (err) {
        setError(err);
        setSaving(false);
        return;
      }
    }
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-lg space-y-4">
      <SectionTitle>Team Status</SectionTitle>
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
        </div>
      )}
      <Card className="space-y-4">
        <div>
          <div className="text-sm font-medium text-slate-700 mb-2">Team: {team?.name || 'Unknown'}</div>
          <Badge className={teamStatusColor(team?.status || 'Available')}>{team?.status || 'Available'}</Badge>
        </div>
        <Field label="Update Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {RESCUE_TEAM_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Field>
        <Field label="Current Location">
          <div className="flex gap-2 mb-2">
            <Button onClick={useGPS} variant="secondary" size="sm"><MapPin className="w-4 h-4 inline mr-1" /> Share GPS</Button>
            {lat && lng && <span className="text-xs text-slate-500 self-center">{lat.toFixed(4)}, {lng.toFixed(4)}</span>}
          </div>
          <DisasterMap
            markers={lat && lng ? [{ lat, lng, type: 'rescue_team' as const, label: team?.name || 'Team' }] : []}
            onMapClick={(la, ln) => { setLat(la); setLng(ln); }}
            showClickToSelect
            height="200px"
          />
        </Field>
        <div className="flex items-center gap-3">
          <Button onClick={handleSave} variant="primary" disabled={saving}>
            {saving ? 'Saving...' : 'Update Status'}
          </Button>
          {saved && <span className="text-sm text-green-600">Saved! Status is now live across all dashboards.</span>}
        </div>
      </Card>

      {team?.equipment && team.equipment.length > 0 && (
        <Card>
          <SectionTitle>Equipment</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {team.equipment.map((e) => (
              <Badge key={e} className="bg-slate-100 text-slate-700">{e}</Badge>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function RescueMap({ assignedReports, team, roadReports, allReports }: { assignedReports: SOSReport[]; team?: RescueTeam; roadReports: import('@/lib/types').RoadReport[]; allReports: SOSReport[] }) {
  const markers: import('@/components/DisasterMap').MapMarker[] = [];
  assignedReports.forEach((r) => {
    if (r.latitude && r.longitude) {
      markers.push({ lat: r.latitude, lng: r.longitude, type: r.priority === 'Critical' ? 'sos_critical' : 'sos_other', label: `SOS #${r.incident_number}`, popup: `<strong>SOS #${r.incident_number}</strong><br/>${r.sos_type}<br/>${r.status}` });
    }
  });
  if (team?.latitude && team?.longitude) {
    markers.push({ lat: team.latitude, lng: team.longitude, type: 'rescue_team', label: team.name });
  }
  roadReports.forEach((r) => {
    if (r.latitude && r.longitude) {
      const blocked = ['Completely Blocked', 'Flooded', 'Unsafe', 'Damaged'].includes(r.condition);
      markers.push({ lat: r.latitude, lng: r.longitude, type: blocked ? 'road_blocked' : 'road_partial', label: r.road_name, popup: `${r.road_name}: ${r.condition}` });
    }
  });

  return (
    <div className="space-y-3">
      <SectionTitle>Rescue Map</SectionTitle>
      <DisasterMap markers={markers} height="500px" center={team?.latitude && team?.longitude ? [team.latitude, team.longitude] : undefined} />
      <div className="flex flex-wrap gap-3 text-xs text-slate-600">
        <span><span className="inline-block w-3 h-3 rounded-full bg-red-600 mr-1" /> Critical SOS</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-yellow-400 mr-1" /> Other SOS</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-blue-600 mr-1" /> Rescue Team</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-slate-800 mr-1" /> Blocked Road</span>
      </div>
    </div>
  );
}
