import { useState, useMemo } from 'react';
import {
  LayoutDashboard, Map, Siren, Users, Home, Building2, Package,
  Brain, Route, Zap, AlertCircle, Activity, ChevronRight,
  Truck, BedDouble, ShieldAlert, Navigation, Clock, FileText,
  Plus, MapPin, Trash2, Loader2,
} from 'lucide-react';
import Layout from '@/components/Layout';
import {
  Badge, Card, Button, StatCard, SectionTitle, EmptyState,
  LoadingSpinner, Select,
} from '@/components/ui';
import DisasterMap, { buildMapMarkers } from '@/components/DisasterMap';
import { useSession } from '@/lib/session';
import {
  useSOSReports, useRescueTeams, useShelters, useHospitals,
  useResources, useResponsePlans, useDisasterState, useSystemEvents,
  useRoadReports, useMissingPersons, useAssignments,
} from '@/lib/hooks';
import {
  assignRescueTeam, autoAssignRescueTeam, createRescueTeam, updateShelterOccupancy, updateHospitalCapacity,
  updateDisasterState, updateSOSStatus, deleteSOS,
} from '@/lib/actions';
import {
  priorityColor, statusColor, roadConditionColor, teamStatusColor,
  formatTime, timeAgo, DISASTER_TYPES, DISASTER_PARAMS,
} from '@/lib/constants';
import {
  calculatePriority, recommendRescueTeam, recommendHospital, recommendShelter,
} from '@/lib/aiEngine';
import type { SOSReport, RescueTeam } from '@/lib/types';
import { supabase } from '@/lib/supabase';

type Page = 'command' | 'map' | 'incidents' | 'teams' | 'shelters' | 'hospitals' | 'resources' | 'ai_decisions' | 'response_plans' | 'demo';

export default function GovernmentPortal() {
  const { session } = useSession();
  const [page, setPage] = useState<Page>('command');

  const navItems = [
    { key: 'command', label: 'Command Center', icon: LayoutDashboard },
    { key: 'map', label: 'Live Map', icon: Map },
    { key: 'incidents', label: 'Incidents', icon: Siren },
    { key: 'teams', label: 'Rescue Teams', icon: Users },
    { key: 'shelters', label: 'Shelters', icon: Home },
    { key: 'hospitals', label: 'Hospitals', icon: Building2 },
    { key: 'resources', label: 'Resources', icon: Package },
    { key: 'ai_decisions', label: 'AI Decisions', icon: Brain },
    { key: 'response_plans', label: 'Response Plans', icon: Route },
    { key: 'demo', label: 'Demo Simulation', icon: Zap },
  ];

  return (
    <Layout
      navItems={navItems}
      activePage={page}
      onNavigate={(k) => setPage(k as Page)}
      portalColor="bg-slate-800 text-white"
      portalLabel="Government Authority"
    >
      {page === 'command' && <CommandCenter onNavigate={setPage} />}
      {page === 'map' && <LiveMap />}
      {page === 'incidents' && <IncidentsPage />}
      {page === 'teams' && <TeamsPage />}
      {page === 'shelters' && <SheltersPage />}
      {page === 'hospitals' && <HospitalsPage />}
      {page === 'resources' && <ResourcesPage />}
      {page === 'ai_decisions' && <AIDecisionsPage />}
      {page === 'response_plans' && <ResponsePlansPage />}
      {page === 'demo' && <DemoSimulation />}
    </Layout>
  );
}

function CommandCenter({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const { data: reports } = useSOSReports();
  const { data: teams } = useRescueTeams();
  const { data: shelters } = useShelters();
  const { data: hospitals } = useHospitals();
  const { data: resources } = useResources();
  const { data: disaster } = useDisasterState();
  const { data: events } = useSystemEvents();
  const { data: roadReports } = useRoadReports();
  const { data: missingPersons } = useMissingPersons();

  const active = reports.filter((r) => !['Resolved', 'Closed'].includes(r.status));
  const critical = reports.filter((r) => r.priority === 'Critical' && !['Resolved', 'Closed'].includes(r.status));
  const high = reports.filter((r) => r.priority === 'High' && !['Resolved', 'Closed'].includes(r.status));
  const resolved = reports.filter((r) => ['Resolved', 'Closed'].includes(r.status));
  const availableTeams = teams.filter((t) => t.status === 'Available');
  const assignedTeams = teams.filter((t) => t.status === 'Assigned');
  const respondingTeams = teams.filter((t) => t.status === 'Responding');
  const blockedRoads = roadReports.filter((r) => ['Completely Blocked', 'Flooded', 'Unsafe', 'Damaged'].includes(r.condition));

  const totalPeople = reports.reduce((sum, r) => sum + r.people_count, 0);
  const totalInjured = reports.reduce((sum, r) => sum + r.injured_count, 0);

  const currentDisaster = disaster[0];

  return (
    <div className="space-y-4">
      {/* Disaster Info */}
      <Card className="border-l-4 border-l-red-600">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <h2 className="text-lg font-bold text-slate-800">Disaster Status: {currentDisaster?.disaster_type || 'Flood'}</h2>
              <Badge className="bg-red-100 text-red-700">{currentDisaster?.severity || 'High'}</Badge>
              <Badge className="bg-amber-100 text-amber-700">{currentDisaster?.status || 'Active'}</Badge>
            </div>
            <p className="text-sm text-slate-600">{currentDisaster?.summary || 'Severe flooding across low-lying areas.'}</p>
            <p className="text-xs text-slate-400 mt-1">Last updated: {currentDisaster ? timeAgo(currentDisaster.updated_at) : 'N/A'}</p>
          </div>
        </div>
        {currentDisaster && DISASTER_PARAMS[currentDisaster.disaster_type] && (
          <div className="mt-3 flex flex-wrap gap-2">
            {DISASTER_PARAMS[currentDisaster.disaster_type].map((param) => (
              <Badge key={param} className="bg-slate-100 text-slate-600">{param}</Badge>
            ))}
          </div>
        )}
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Active SOS" value={active.length} icon={<Siren className="w-8 h-8 text-red-500" />} color="text-red-600" />
        <StatCard label="Critical" value={critical.length} icon={<AlertCircle className="w-8 h-8 text-red-600" />} color="text-red-700" />
        <StatCard label="High Priority" value={high.length} icon={<AlertCircle className="w-8 h-8 text-orange-500" />} color="text-orange-600" />
        <StatCard label="Resolved" value={resolved.length} icon={<ShieldAlert className="w-8 h-8 text-green-500" />} color="text-green-600" />
        <StatCard label="Missing Persons" value={missingPersons.filter((m) => m.status === 'Missing').length} icon={<Users className="w-8 h-8 text-purple-500" />} color="text-purple-600" />
        <StatCard label="People Affected" value={totalPeople} icon={<Users className="w-8 h-8 text-blue-500" />} color="text-blue-600" />
        <StatCard label="Injured" value={totalInjured} icon={<Activity className="w-8 h-8 text-amber-500" />} color="text-amber-600" />
        <StatCard label="Blocked Roads" value={blockedRoads.length} icon={<Route className="w-8 h-8 text-slate-600" />} color="text-slate-700" />
      </div>

      {/* Team Status */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center justify-between mb-3">
            <SectionTitle className="mb-0">Rescue Teams</SectionTitle>
            <button onClick={() => onNavigate('teams')} className="text-xs text-blue-600 hover:underline">View all →</button>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 bg-green-50 rounded">
              <div className="text-xl font-bold text-green-700">{availableTeams.length}</div>
              <div className="text-xs text-slate-500">Available</div>
            </div>
            <div className="p-2 bg-indigo-50 rounded">
              <div className="text-xl font-bold text-indigo-700">{assignedTeams.length}</div>
              <div className="text-xs text-slate-500">Assigned</div>
            </div>
            <div className="p-2 bg-amber-50 rounded">
              <div className="text-xl font-bold text-amber-700">{respondingTeams.length}</div>
              <div className="text-xs text-slate-500">Responding</div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <SectionTitle className="mb-0">Capacity Overview</SectionTitle>
            <button onClick={() => onNavigate('shelters')} className="text-xs text-blue-600 hover:underline">View all →</button>
          </div>
          <div className="space-y-2 text-sm">
            {shelters.slice(0, 3).map((s) => (
              <div key={s.id} className="flex justify-between items-center">
                <span className="text-slate-600">{s.name.split(' - ')[0]}</span>
                <span className="font-medium">{s.available}/{s.capacity} <Badge className={s.status === 'Full' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}>{s.status}</Badge></span>
              </div>
            ))}
            {hospitals.slice(0, 2).map((h) => (
              <div key={h.id} className="flex justify-between items-center">
                <span className="text-slate-600">{h.name}</span>
                <span className="font-medium">{h.available_beds} beds</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Events */}
      <Card>
        <SectionTitle>Recent System Events</SectionTitle>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {events.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-4">No events yet.</p>
          ) : (
            events.slice(0, 15).map((e) => (
              <div key={e.id} className="flex items-start gap-2 text-sm border-b border-slate-100 pb-2">
                <Badge className={
                  e.severity === 'Critical' ? 'bg-red-100 text-red-700' :
                  e.severity === 'High' ? 'bg-orange-100 text-orange-700' :
                  e.severity === 'Medium' ? 'bg-amber-100 text-amber-700' :
                  'bg-slate-100 text-slate-600'
                }>{e.severity}</Badge>
                <div className="flex-1">
                  <p className="text-slate-700">{e.description}</p>
                  <p className="text-xs text-slate-400">{timeAgo(e.created_at)} · {e.source}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <button onClick={() => onNavigate('demo')} className="w-full p-4 bg-amber-50 border-2 border-amber-300 rounded-lg hover:bg-amber-100 transition-colors flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-600" />
          <span className="font-bold text-amber-800">Demo Simulation — Trigger Events</span>
        </div>
        <ChevronRight className="w-5 h-5 text-amber-600" />
      </button>
    </div>
  );
}

function LiveMap() {
  const { data: reports } = useSOSReports();
  const { data: teams } = useRescueTeams();
  const { data: roadReports } = useRoadReports();
  const { data: shelters } = useShelters();
  const { data: hospitals } = useHospitals();
  const { data: missingPersons } = useMissingPersons();

  const markers = useMemo(
    () => buildMapMarkers(reports, teams, roadReports, shelters, hospitals, missingPersons),
    [reports, teams, roadReports, shelters, hospitals, missingPersons],
  );

  return (
    <div className="space-y-3">
      <SectionTitle>Live Disaster Map</SectionTitle>
      <DisasterMap markers={markers} height="600px" />
      <div className="flex flex-wrap gap-3 text-xs text-slate-600">
        <span><span className="inline-block w-3 h-3 rounded-full bg-red-600 mr-1" /> Critical SOS</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-yellow-400 mr-1" /> Other SOS</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-blue-600 mr-1" /> Rescue Team</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-slate-800 mr-1" /> Blocked Road</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-amber-500 mr-1" /> Partial Road</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-green-600 mr-1" /> Shelter</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-pink-500 mr-1" /> Hospital</span>
        <span><span className="inline-block w-3 h-3 rounded-full bg-purple-600 mr-1" /> Missing Person</span>
      </div>
    </div>
  );
}

function IncidentsPage() {
  const { data: reports, loading, refetch } = useSOSReports();
  const { data: teams } = useRescueTeams();
  const { data: roadReports } = useRoadReports();
  const { data: assignments } = useAssignments();
  const [filter, setFilter] = useState('all');
  const [assigningSOS, setAssigningSOS] = useState<string | null>(null);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [instructions, setInstructions] = useState('');
  const [assigning, setAssigning] = useState(false);

  const filtered = reports.filter((r) => {
    if (filter === 'all') return true;
    if (filter === 'active') return !['Resolved', 'Closed'].includes(r.status);
    if (filter === 'critical') return r.priority === 'Critical';
    if (filter === 'missing') return r.sos_type === 'Missing Person';
    return true;
  });

  const handleAssign = async (sosId: string) => {
    setAssigning(true);
    await assignRescueTeam(sosId, selectedTeam, 'DEMO-AUTHORITY-01', instructions, teams, roadReports);
    setAssigning(false);
    setAssigningSOS(null);
    setSelectedTeam('');
    setInstructions('');
  };

  const [autoAssigning, setAutoAssigning] = useState(false);
  const [autoAssignMsg, setAutoAssignMsg] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const handleRemove = async (sosId: string) => {
    setRemovingId(sosId);
    setRemoveError(null);
    const { error } = await deleteSOS(sosId, 'DEMO-AUTHORITY-01');
    setRemovingId(null);
    setConfirmRemove(null);
    if (error) { setRemoveError(error); return; }
    await refetch();
  };

  const handleAutoAssignAll = async () => {
    setAutoAssigning(true);
    setAutoAssignMsg(null);
    const unassigned = reports.filter(
      (r) => !r.assigned_team_id && !['Resolved', 'Closed'].includes(r.status),
    );
    let success = 0;
    let failed = 0;
    for (const r of unassigned) {
      const { error } = await autoAssignRescueTeam(r.id);
      if (error) failed++;
      else success++;
    }
    setAutoAssignMsg(
      failed === 0
        ? `AI auto-assigned ${success} incident${success !== 1 ? 's' : ''} to the best available rescue teams.`
        : `AI assigned ${success} incident${success !== 1 ? 's' : ''}. ${failed} could not be assigned (no available teams).`,
    );
    setAutoAssigning(false);
    setTimeout(() => setAutoAssignMsg(null), 5000);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <SectionTitle className="mb-0">All Incidents</SectionTitle>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleAutoAssignAll}
            variant="primary"
            size="sm"
            disabled={autoAssigning}
          >
            {autoAssigning ? 'AI Assigning...' : 'Auto-Assign All (AI)'}
          </Button>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-auto">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="critical">Critical</option>
            <option value="missing">Missing Persons</option>
          </Select>
        </div>
      </div>

      {autoAssignMsg && (
        <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 text-sm p-3 rounded flex items-center gap-2">
          <Brain className="w-4 h-4 flex-shrink-0" />
          {autoAssignMsg}
        </div>
      )}

      {removeError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {removeError}
        </div>
      )}

      {loading ? <LoadingSpinner /> : filtered.length === 0 ? (
        <EmptyState message="No incidents found." icon={<Siren className="w-8 h-8" />} />
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => {
            const assignment = assignments.find((a) => a.sos_id === r.id);
            const assignedTeam = teams.find((t) => t.id === r.assigned_team_id);
            return (
              <Card key={r.id}>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-slate-800">SOS #{r.incident_number}</span>
                      <Badge className={priorityColor(r.priority)}>{r.priority}</Badge>
                      <Badge className={statusColor(r.status)}>{r.status}</Badge>
                    </div>
                    <div className="text-sm text-slate-600">{r.sos_type} — {r.location}</div>
                    <div className="text-xs text-slate-400 mt-1">
                      {r.people_count} people · {r.injured_count} injured · {timeAgo(r.created_at)} · Source: {r.source_type}
                    </div>
                  </div>
                  {r.image_url && <img src={r.image_url} alt="SOS" className="w-16 h-16 object-cover rounded border border-slate-200" />}
                </div>
                {r.message && <p className="text-sm text-slate-700 mt-2 p-2 bg-slate-50 rounded">{r.message}</p>}
                {assignedTeam && (
                  <div className="mt-2 text-xs text-indigo-600">
                    Assigned to: {assignedTeam.name} ({assignedTeam.team_code})
                  </div>
                )}
                {/* Remove option for completed incidents */}
                {['Resolved', 'Closed'].includes(r.status) && (
                  <div className="mt-3 pt-3 border-t">
                    {confirmRemove === r.id ? (
                      <div className="space-y-2">
                        <p className="text-sm text-red-700 font-medium">Remove this completed incident? This cannot be undone.</p>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => handleRemove(r.id)}
                            variant="danger"
                            size="sm"
                            disabled={removingId === r.id}
                          >
                            {removingId === r.id ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : <Trash2 className="w-4 h-4 inline mr-1" />}
                            {removingId === r.id ? 'Removing...' : 'Yes, Remove'}
                          </Button>
                          <Button onClick={() => setConfirmRemove(null)} variant="outline" size="sm">
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        onClick={() => setConfirmRemove(r.id)}
                        variant="danger"
                        size="sm"
                      >
                        <Trash2 className="w-4 h-4 inline mr-1" /> Remove Incident
                      </Button>
                    )}
                  </div>
                )}
                {!r.assigned_team_id && !['Resolved', 'Closed'].includes(r.status) && (
                  <div className="mt-3 pt-3 border-t">
                    {assigningSOS === r.id ? (
                      <div className="space-y-2">
                        <Select value={selectedTeam} onChange={(e) => setSelectedTeam(e.target.value)}>
                          <option value="">Select team...</option>
                          {teams.filter((t) => t.status === 'Available').map((t) => (
                            <option key={t.id} value={t.id}>{t.name} ({t.team_code})</option>
                          ))}
                        </Select>
                        <input
                          type="text"
                          placeholder="Instructions for the team..."
                          value={instructions}
                          onChange={(e) => setInstructions(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                        />
                        <div className="flex gap-2">
                          <Button onClick={() => handleAssign(r.id)} variant="primary" size="sm" disabled={assigning || !selectedTeam}>
                            {assigning ? 'Assigning...' : 'Confirm Assignment'}
                          </Button>
                          <Button onClick={() => { setAssigningSOS(null); setSelectedTeam(''); setInstructions(''); }} variant="outline" size="sm">
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2 flex-wrap">
                        <Button
                          onClick={async () => {
                            const { error } = await autoAssignRescueTeam(r.id);
                            if (error) setAutoAssignMsg(`Could not auto-assign SOS #${r.incident_number}: ${error}`);
                            else setAutoAssignMsg(`AI auto-assigned SOS #${r.incident_number} to the best available team.`);
                            setTimeout(() => setAutoAssignMsg(null), 4000);
                          }}
                          variant="primary"
                          size="sm"
                        >
                          Auto-Assign (AI)
                        </Button>
                        <Button onClick={() => setAssigningSOS(r.id)} variant="secondary" size="sm">
                          Assign Manually
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TeamsPage() {
  const { data: teams, loading } = useRescueTeams();
  const { data: assignments } = useAssignments();
  const [showForm, setShowForm] = useState(false);
  const [teamCode, setTeamCode] = useState('');
  const [teamName, setTeamName] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [equipment, setEquipment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const EQUIPMENT_OPTIONS = ['Boat', 'Rope Rescue', 'Medical Kit', 'JCB', 'Generator', 'Search Lights', 'Life Jackets', 'Communication Radio', 'Drone', 'Thermal Camera'];

  const resetForm = () => {
    setTeamCode('');
    setTeamName('');
    setLat(null);
    setLng(null);
    setEquipment('');
    setError(null);
  };

  const handleAdd = async () => {
    setError(null);
    if (!teamCode.trim() || !teamName.trim()) {
      setError('Team code and name are required.');
      return;
    }
    if (teams.some((t) => t.team_code.toUpperCase() === teamCode.trim().toUpperCase())) {
      setError(`Team code "${teamCode.trim().toUpperCase()}" already exists. Choose a different code.`);
      return;
    }
    setSaving(true);
    const equipList = equipment.split(',').map((e) => e.trim()).filter(Boolean);
    const { error: err } = await createRescueTeam({
      team_code: teamCode.trim(),
      name: teamName.trim(),
      latitude: lat,
      longitude: lng,
      equipment: equipList,
    });
    setSaving(false);
    if (err) {
      setError(err);
      return;
    }
    setSuccess(`Rescue Team ${teamCode.trim().toUpperCase()} added successfully.`);
    setSuccess(null);
    setTimeout(() => setSuccess(null), 4000);
    resetForm();
    setShowForm(false);
  };

  const toggleEquipment = (item: string) => {
    const current = equipment.split(',').map((e) => e.trim()).filter(Boolean);
    const next = current.includes(item) ? current.filter((e) => e !== item) : [...current, item];
    setEquipment(next.join(', '));
  };

  const selectedEquipment = equipment.split(',').map((e) => e.trim()).filter(Boolean);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <SectionTitle className="mb-0">Rescue Teams</SectionTitle>
        <Button onClick={() => { setShowForm(!showForm); resetForm(); }} variant="primary" size="sm">
          {showForm ? 'Cancel' : <><Plus className="w-4 h-4 inline mr-1" />Add Team</>}
        </Button>
      </div>

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 text-sm p-3 rounded">{success}</div>
      )}

      {showForm && (
        <Card className="space-y-4">
          <div className="font-medium text-slate-800">Register New Rescue Team</div>
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
            </div>
          )}
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Team Code *</label>
              <input
                type="text"
                value={teamCode}
                onChange={(e) => setTeamCode(e.target.value)}
                placeholder="e.g. R4"
                maxLength={6}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm uppercase"
              />
              <p className="text-xs text-slate-400 mt-1">Short unique identifier</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Team Name *</label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g. NDRF Unit 4"
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Base Location</label>
            <div className="flex gap-2 mb-2">
              <Button onClick={() => navigator.geolocation?.getCurrentPosition((pos) => { setLat(pos.coords.latitude); setLng(pos.coords.longitude); })} variant="secondary" size="sm">
                <MapPin className="w-4 h-4 inline mr-1" />Use GPS
              </Button>
              {lat && lng && <span className="text-xs text-slate-500 self-center">{lat.toFixed(4)}, {lng.toFixed(4)}</span>}
            </div>
            <DisasterMap
              markers={lat && lng ? [{ lat, lng, type: 'rescue_team' as const, label: teamName || 'New Team' }] : []}
              onMapClick={(la, ln) => { setLat(la); setLng(ln); }}
              showClickToSelect
              height="180px"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Equipment & Capabilities</label>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT_OPTIONS.map((item) => (
                <button
                  key={item}
                  onClick={() => toggleEquipment(item)}
                  className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                    selectedEquipment.includes(item)
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-600 border-slate-300 hover:border-blue-400'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
            {selectedEquipment.length > 0 && (
              <p className="text-xs text-slate-500 mt-2">Selected: {selectedEquipment.join(', ')}</p>
            )}
          </div>
          <Button onClick={handleAdd} variant="primary" disabled={saving}>
            {saving ? 'Adding...' : 'Register Team'}
          </Button>
        </Card>
      )}

      {loading ? <LoadingSpinner /> : (
        <div className="grid md:grid-cols-2 gap-3">
          {teams.map((t) => {
            const teamAssignments = assignments.filter((a) => a.rescue_team_id === t.id && a.status === 'Assigned');
            return (
              <Card key={t.id}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
                      {t.team_code}
                    </div>
                    <div>
                      <div className="font-bold text-slate-800">{t.name}</div>
                      {t.latitude && t.longitude && (
                        <div className="text-xs text-slate-500">{t.latitude.toFixed(4)}, {t.longitude.toFixed(4)}</div>
                      )}
                    </div>
                  </div>
                  <Badge className={teamStatusColor(t.status)}>{t.status}</Badge>
                </div>
                <div className="text-sm text-slate-600">
                  <div>Assigned incidents: {teamAssignments.length}</div>
                  {t.equipment && t.equipment.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {t.equipment.map((e) => <Badge key={e} className="bg-slate-100 text-slate-600">{e}</Badge>)}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SheltersPage() {
  const { data: shelters, loading } = useShelters();
  const [editing, setEditing] = useState<string | null>(null);
  const [newOccupied, setNewOccupied] = useState(0);

  return (
    <div className="space-y-3">
      <SectionTitle>Shelters</SectionTitle>
      {loading ? <LoadingSpinner /> : (
        <div className="grid md:grid-cols-2 gap-3">
          {shelters.map((s) => (
            <Card key={s.id}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-slate-800">{s.name}</h3>
                <Badge className={s.status === 'Full' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}>{s.status}</Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div className="p-2 bg-slate-50 rounded">
                  <div className="font-bold text-slate-800">{s.capacity}</div>
                  <div className="text-xs text-slate-500">Total</div>
                </div>
                <div className="p-2 bg-amber-50 rounded">
                  <div className="font-bold text-amber-700">{s.occupied}</div>
                  <div className="text-xs text-slate-500">Occupied</div>
                </div>
                <div className="p-2 bg-green-50 rounded">
                  <div className="font-bold text-green-700">{s.available}</div>
                  <div className="text-xs text-slate-500">Available</div>
                </div>
              </div>
              <div className="mt-2">
                <div className="w-full bg-slate-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${s.available / s.capacity < 0.1 ? 'bg-red-500' : s.available / s.capacity < 0.3 ? 'bg-amber-500' : 'bg-green-500'}`}
                    style={{ width: `${(s.occupied / s.capacity) * 100}%` }}
                  />
                </div>
              </div>
              <div className="text-xs text-slate-400 mt-1">Updated: {timeAgo(s.updated_at)}</div>
              {editing === s.id ? (
                <div className="mt-3 flex gap-2">
                  <input
                    type="number"
                    value={newOccupied}
                    onChange={(e) => setNewOccupied(parseInt(e.target.value) || 0)}
                    className="flex-1 px-2 py-1 border border-slate-300 rounded text-sm"
                    min="0"
                    max={s.capacity}
                  />
                  <Button
                    onClick={async () => {
                      await updateShelterOccupancy(s.id, newOccupied);
                      setEditing(null);
                    }}
                    variant="primary"
                    size="sm"
                  >
                    Save
                  </Button>
                  <Button onClick={() => setEditing(null)} variant="outline" size="sm">Cancel</Button>
                </div>
              ) : (
                <Button
                  onClick={() => { setEditing(s.id); setNewOccupied(s.occupied); }}
                  variant="outline"
                  size="sm"
                  className="mt-2"
                >
                  Update Occupancy
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function HospitalsPage() {
  const { data: hospitals, loading } = useHospitals();
  const [editing, setEditing] = useState<string | null>(null);
  const [newOccupied, setNewOccupied] = useState(0);
  const [newICU, setNewICU] = useState(0);

  return (
    <div className="space-y-3">
      <SectionTitle>Hospitals</SectionTitle>
      {loading ? <LoadingSpinner /> : (
        <div className="grid md:grid-cols-2 gap-3">
          {hospitals.map((h) => (
            <Card key={h.id}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-slate-800">{h.name}</h3>
                <Badge className={h.emergency_status === 'Full' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}>{h.emergency_status}</Badge>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-sm">
                <div className="p-2 bg-slate-50 rounded">
                  <div className="font-bold text-slate-800">{h.total_beds}</div>
                  <div className="text-xs text-slate-500">Total</div>
                </div>
                <div className="p-2 bg-amber-50 rounded">
                  <div className="font-bold text-amber-700">{h.occupied_beds}</div>
                  <div className="text-xs text-slate-500">Occupied</div>
                </div>
                <div className="p-2 bg-green-50 rounded">
                  <div className="font-bold text-green-700">{h.available_beds}</div>
                  <div className="text-xs text-slate-500">Available</div>
                </div>
                <div className="p-2 bg-purple-50 rounded">
                  <div className="font-bold text-purple-700">{h.icu_available}</div>
                  <div className="text-xs text-slate-500">ICU</div>
                </div>
              </div>
              <div className="text-xs text-slate-400 mt-2">Updated: {timeAgo(h.updated_at)}</div>
              {editing === h.id ? (
                <div className="mt-3 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder="Occupied beds"
                      value={newOccupied}
                      onChange={(e) => setNewOccupied(parseInt(e.target.value) || 0)}
                      className="flex-1 px-2 py-1 border border-slate-300 rounded text-sm"
                      min="0"
                      max={h.total_beds}
                    />
                    <input
                      type="number"
                      placeholder="ICU"
                      value={newICU}
                      onChange={(e) => setNewICU(parseInt(e.target.value) || 0)}
                      className="w-20 px-2 py-1 border border-slate-300 rounded text-sm"
                      min="0"
                    />
                    <Button
                      onClick={async () => {
                        await updateHospitalCapacity(h.id, newOccupied, newICU);
                        setEditing(null);
                      }}
                      variant="primary"
                      size="sm"
                    >
                      Save
                    </Button>
                    <Button onClick={() => setEditing(null)} variant="outline" size="sm">Cancel</Button>
                  </div>
                </div>
              ) : (
                <Button
                  onClick={() => { setEditing(h.id); setNewOccupied(h.occupied_beds); setNewICU(h.icu_available); }}
                  variant="outline"
                  size="sm"
                  className="mt-2"
                >
                  Update Capacity
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ResourcesPage() {
  const { data: resources, loading } = useResources();

  return (
    <div className="space-y-3">
      <SectionTitle>Resources</SectionTitle>
      {loading ? <LoadingSpinner /> : (
        <div className="grid md:grid-cols-2 gap-3">
          {resources.map((r) => (
            <Card key={r.id}>
              <h3 className="font-bold text-slate-800 mb-2">{r.resource_type}</h3>
              <div className="grid grid-cols-4 gap-2 text-center text-sm">
                <div className="p-2 bg-slate-50 rounded">
                  <div className="font-bold text-slate-800">{r.total}</div>
                  <div className="text-xs text-slate-500">Total</div>
                </div>
                <div className="p-2 bg-green-50 rounded">
                  <div className="font-bold text-green-700">{r.available}</div>
                  <div className="text-xs text-slate-500">Available</div>
                </div>
                <div className="p-2 bg-amber-50 rounded">
                  <div className="font-bold text-amber-700">{r.assigned}</div>
                  <div className="text-xs text-slate-500">Assigned</div>
                </div>
                <div className="p-2 bg-red-50 rounded">
                  <div className="font-bold text-red-700">{r.unavailable}</div>
                  <div className="text-xs text-slate-500">Unavail.</div>
                </div>
              </div>
              {r.location && <div className="text-xs text-slate-400 mt-2">Location: {r.location}</div>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function AIDecisionsPage() {
  const { data: reports } = useSOSReports();
  const { data: teams } = useRescueTeams();
  const { data: hospitals } = useHospitals();
  const { data: shelters } = useShelters();
  const { data: roadReports } = useRoadReports();
  const { data: events } = useSystemEvents();

  const activeReports = reports.filter((r) => !['Resolved', 'Closed'].includes(r.status));

  return (
    <div className="space-y-4">
      <SectionTitle>AI Decision Engine</SectionTitle>
      <Card className="bg-indigo-50 border-indigo-200">
        <div className="flex items-start gap-2">
          <Brain className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-slate-700">
            The AI Decision Engine automatically reads the latest operational data from the database,
            evaluates incidents, recommends rescue teams, hospitals, and shelters, and triggers
            dynamic replanning when conditions change. New SOS reports are now automatically assigned
            to the best available rescue team — no manual intervention required.
          </p>
        </div>
      </Card>

      <SectionTitle>Priority Analysis</SectionTitle>
      <div className="space-y-2">
        {activeReports.slice(0, 10).map((r) => {
          const { priority, reasons } = calculatePriority(r);
          return (
            <Card key={r.id}>
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-slate-800">SOS #{r.incident_number}</span>
                <Badge className={priorityColor(priority)}>{priority}</Badge>
              </div>
              <div className="text-xs text-slate-500 mb-2">{r.sos_type} — {r.location}</div>
              <div className="text-sm">
                <div className="font-medium text-slate-700 mb-1">Why this decision?</div>
                <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                  {reasons.map((reason, i) => <li key={i}>{reason}</li>)}
                </ul>
              </div>
            </Card>
          );
        })}
      </div>

      {activeReports.length > 0 && (
        <>
          <SectionTitle>Recommended Rescue Team Assignments</SectionTitle>
          <div className="space-y-2">
            {activeReports.filter((r) => !r.assigned_team_id).slice(0, 5).map((r) => {
              const { team, reasons, eta } = recommendRescueTeam(r, teams, roadReports);
              return (
                <Card key={r.id}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-800">SOS #{r.incident_number}</span>
                    {team && <Badge className="bg-blue-100 text-blue-700">Recommended: {team.name}</Badge>}
                  </div>
                  <div className="text-sm">
                    <div className="font-medium text-slate-700 mb-1">Why this team?</div>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {reasons.map((reason, i) => <li key={i}>{reason}</li>)}
                    </ul>
                    <div className="mt-1 text-xs text-indigo-600">ETA: {eta}</div>
                  </div>
                </Card>
              );
            })}
          </div>

          <SectionTitle>Recommended Hospitals</SectionTitle>
          <div className="space-y-2">
            {activeReports.filter((r) => r.injured_count > 0 || r.medical_condition === 'Critical condition' || r.medical_condition === 'Serious injury').slice(0, 5).map((r) => {
              const { hospital, reasons } = recommendHospital(r, hospitals);
              return (
                <Card key={r.id}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-800">SOS #{r.incident_number}</span>
                    {hospital && <Badge className="bg-pink-100 text-pink-700">Recommended: {hospital.name}</Badge>}
                  </div>
                  <div className="text-sm">
                    <div className="font-medium text-slate-700 mb-1">Why this hospital?</div>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {reasons.map((reason, i) => <li key={i}>{reason}</li>)}
                    </ul>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <SectionTitle>Shelter Allocation Analysis</SectionTitle>
      <Card>
        <div className="text-sm space-y-2">
          {(() => {
            const evacCount = activeReports.filter((r) => r.sos_type === 'Need Evacuation' || r.sos_type === 'Need Shelter').reduce((s, r) => s + r.people_count, 0);
            if (evacCount === 0) return <p className="text-slate-500">No active evacuation demands.</p>;
            const { allocations, reasons } = recommendShelter(evacCount, shelters);
            return (
              <>
                <div className="font-medium text-slate-700">Evacuation demand: {evacCount} people</div>
                <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                  {reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </>
            );
          })()}
        </div>
      </Card>

      <SectionTitle>AI Decision Log</SectionTitle>
      <Card>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {events.filter((e) => e.source === 'AI Decision Engine').length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-4">No AI decisions logged yet.</p>
          ) : (
            events.filter((e) => e.source === 'AI Decision Engine').slice(0, 15).map((e) => (
              <div key={e.id} className="text-sm border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Badge className="bg-purple-100 text-purple-700">{e.event_type}</Badge>
                  <span className="text-xs text-slate-400">{timeAgo(e.created_at)}</span>
                </div>
                <p className="text-slate-700 mt-1">{e.description}</p>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

function ResponsePlansPage() {
  const { data: plans, loading } = useResponsePlans();
  const { data: reports } = useSOSReports();
  const { data: teams } = useRescueTeams();

  return (
    <div className="space-y-3">
      <SectionTitle>Response Plans</SectionTitle>
      {loading ? <LoadingSpinner /> : plans.length === 0 ? (
        <EmptyState message="No response plans yet. Assign a rescue team to generate one." icon={<Route className="w-8 h-8" />} />
      ) : (
        <div className="space-y-3">
          {plans.map((p) => {
            const sos = reports.find((r) => r.id === p.sos_id);
            const team = teams.find((t) => t.id === p.assigned_team_id);
            return (
              <Card key={p.id}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800">SOS #{sos?.incident_number || '?'}</span>
                    {sos && <Badge className={priorityColor(sos.priority)}>{sos.priority}</Badge>}
                  </div>
                  <Badge className={p.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}>{p.status}</Badge>
                </div>
                <div className="text-sm space-y-1">
                  <div><strong>Team:</strong> {team?.name || 'N/A'}</div>
                  <div><strong>Route:</strong> {p.route || 'N/A'}</div>
                  <div><strong>ETA:</strong> {p.eta || 'N/A'}</div>
                  {p.destination && <div><strong>Destination:</strong> {p.destination} ({p.destination_type})</div>}
                  {p.reason && <div className="mt-2 p-2 bg-amber-50 rounded text-xs"><strong>Reason:</strong> {p.reason}</div>}
                  {p.ai_explanation && <div className="mt-1 p-2 bg-indigo-50 rounded text-xs"><strong>AI Explanation:</strong> {p.ai_explanation}</div>}
                </div>
                <div className="text-xs text-slate-400 mt-2">Updated: {timeAgo(p.updated_at)}</div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DemoSimulation() {
  const { data: reports } = useSOSReports();
  const { data: teams } = useRescueTeams();
  const { data: shelters } = useShelters();
  const { data: hospitals } = useHospitals();
  const { data: roadReports } = useRoadReports();
  const { data: disaster } = useDisasterState();
  const [acting, setActing] = useState(false);
  const [lastAction, setLastAction] = useState<string | null>(null);

  const log = async (msg: string) => {
    setLastAction(msg);
    await new Promise((r) => setTimeout(r, 500));
  };

  const simulateCriticalSOS = async () => {
    setActing(true);
    
    const { data } = await supabase.from('sos_reports').select('incident_number').order('incident_number', { ascending: false }).limit(1);
    const nextNum = (data && data.length > 0 ? data[0].incident_number : 1041) + 1;
    await supabase.from('sos_reports').insert({
      incident_number: nextNum,
      actor_id: 'DEMO-CITIZEN-02',
      source_type: 'Citizen',
      sos_type: 'Critical Medical Help',
      latitude: 28.6100 + Math.random() * 0.05,
      longitude: 77.2000 + Math.random() * 0.05,
      location: 'Simulated Area',
      people_count: 8,
      children_count: 2,
      elderly_count: 1,
      injured_count: 3,
      urgent_count: 2,
      medical_condition: 'Critical condition',
      message: 'Simulated critical SOS — 8 people trapped, 3 injured, 2 need urgent help.',
      priority: 'Critical',
      confidence: 'Reported',
      status: 'Submitted',
    });
    await supabase.from('system_events').insert({
      event_type: 'SIMULATION',
      description: `Demo: New Critical SOS #${nextNum} simulated — 8 people, 3 injured, critical medical condition.`,
      source: 'Demo Simulation',
      severity: 'Critical',
    });
    await log(`New Critical SOS #${nextNum} created. Government dashboard updated.`);
    setActing(false);
  };

  const simulateBlockRoad = async () => {
    setActing(true);
    
    const roadName = `Road ${String.fromCharCode(65 + Math.floor(Math.random() * 5))}`;
    await supabase.from('road_reports').insert({
      actor_id: 'DEMO-AUTHORITY-01',
      source_type: 'Demo Simulation',
      road_name: roadName,
      latitude: 28.6139 + (Math.random() - 0.5) * 0.1,
      longitude: 77.2090 + (Math.random() - 0.5) * 0.1,
      condition: 'Completely Blocked',
      description: 'Simulated road blockage — flood water and debris.',
      confidence: 'Confirmed',
    });
    await supabase.from('system_events').insert({
      event_type: 'SIMULATION',
      description: `Demo: Road ${roadName} blocked. Replanning triggered for affected routes.`,
      source: 'Demo Simulation',
      severity: 'High',
    });
    await log(`Road ${roadName} blocked. Map updated. Replanning triggered.`);
    setActing(false);
  };

  const simulateExpandDisaster = async () => {
    setActing(true);
    if (disaster[0]) {
      await updateDisasterState(disaster[0].disaster_type, 'Severe', 'Disaster area has expanded. More zones affected. Additional evacuation may be required.');
    }
    
    await supabase.from('system_events').insert({
      event_type: 'SIMULATION',
      description: 'Demo: Disaster area expanded. Severity increased to Severe.',
      source: 'Demo Simulation',
      severity: 'Critical',
    });
    await log('Disaster area expanded. Severity updated to Severe.');
    setActing(false);
  };

  const simulateReduceHospital = async () => {
    setActing(true);
    const hosp = hospitals[0];
    if (hosp) {
      const newOccupied = Math.min(hosp.total_beds, hosp.occupied_beds + 20);
      await updateHospitalCapacity(hosp.id, newOccupied, Math.max(0, hosp.icu_available - 2));
      
      await supabase.from('system_events').insert({
        event_type: 'SIMULATION',
        description: `Demo: ${hosp.name} capacity reduced. Available beds: ${hosp.total_beds - newOccupied}.`,
        source: 'Demo Simulation',
        severity: 'High',
      });
      await log(`${hosp.name} capacity reduced. AI will re-evaluate hospital recommendations.`);
    }
    setActing(false);
  };

  const simulateFillShelter = async () => {
    setActing(true);
    const shelter = shelters[0];
    if (shelter) {
      await updateShelterOccupancy(shelter.id, shelter.capacity);
      
      await supabase.from('system_events').insert({
        event_type: 'SIMULATION',
        description: `Demo: ${shelter.name} is now FULL. AI will redirect evacuees to other shelters.`,
        source: 'Demo Simulation',
        severity: 'High',
      });
      await log(`${shelter.name} is now FULL. AI will redirect to other shelters.`);
    }
    setActing(false);
  };

  const simulateTeamUnavailable = async () => {
    setActing(true);
    const availableTeam = teams.find((t) => t.status === 'Available');
    if (availableTeam) {
      await updateRescueTeam(availableTeam.id, { status: 'Unavailable' });
      
      await supabase.from('system_events').insert({
        event_type: 'SIMULATION',
        description: `Demo: ${availableTeam.name} is now Unavailable. AI will re-evaluate assignments.`,
        source: 'Demo Simulation',
        severity: 'High',
      });
      await log(`${availableTeam.name} is now Unavailable. AI re-evaluating assignments.`);
    }
    setActing(false);
  };

  const simulateMissingPerson = async () => {
    setActing(true);
    
    const { data } = await supabase.from('sos_reports').select('incident_number').order('incident_number', { ascending: false }).limit(1);
    const nextNum = (data && data.length > 0 ? data[0].incident_number : 1041) + 1;
    const { data: sosData } = await supabase.from('sos_reports').insert({
      incident_number: nextNum,
      actor_id: 'DEMO-CITIZEN-03',
      source_type: 'Citizen',
      sos_type: 'Missing Person',
      latitude: 28.6150,
      longitude: 77.2050,
      location: 'Simulated Missing Person Area',
      people_count: 1,
      medical_condition: 'Unknown',
      message: 'Simulated missing person report.',
      priority: 'High',
      confidence: 'Reported',
      status: 'Submitted',
    }).select().single();
    if (sosData) {
      await supabase.from('missing_person_reports').insert({
        sos_id: sosData.id,
        name: 'Jane Doe',
        age: 34,
        gender: 'Female',
        last_known_location: 'Near River Bank',
        description: 'Wearing blue jacket, black pants',
        status: 'Missing',
      });
    }
    await supabase.from('system_events').insert({
      event_type: 'SIMULATION',
      description: `Demo: New missing person report — Jane Doe, 34, last seen near River Bank.`,
      source: 'Demo Simulation',
      severity: 'High',
    });
    await log('New missing person report created. Visible on map and AI decisions.');
    setActing(false);
  };

  const simulateIncreaseUrgency = async () => {
    setActing(true);
    const active = reports.filter((r) => !['Resolved', 'Closed'].includes(r.status) && r.priority !== 'Critical');
    if (active.length > 0) {
      const sos = active[0];
      
      await supabase.from('sos_reports').update({
        medical_condition: 'Critical condition',
        priority: 'Critical',
        updated_at: new Date().toISOString(),
      }).eq('id', sos.id);
      await supabase.from('sos_updates').insert({
        sos_id: sos.id,
        actor_id: 'DEMO-AUTHORITY-01',
        source_type: 'AI Decision Engine',
        update_type: 'priority_escalation',
        message: 'Priority escalated to Critical — medical condition worsened.',
      });
      await supabase.from('system_events').insert({
        event_type: 'SIMULATION',
        description: `Demo: SOS #${sos.incident_number} medical urgency increased. Priority escalated to Critical.`,
        source: 'Demo Simulation',
        severity: 'Critical',
        related_sos_id: sos.id,
      });
      await log(`SOS #${sos.incident_number} urgency increased to Critical. AI re-evaluating.`);
    }
    setActing(false);
  };

  const buttons = [
    { label: 'New Critical SOS', icon: Siren, color: 'bg-red-600 hover:bg-red-700', action: simulateCriticalSOS },
    { label: 'Block Road', icon: Route, color: 'bg-slate-700 hover:bg-slate-800', action: simulateBlockRoad },
    { label: 'Expand Disaster Area', icon: AlertCircle, color: 'bg-orange-600 hover:bg-orange-700', action: simulateExpandDisaster },
    { label: 'Reduce Hospital Capacity', icon: Building2, color: 'bg-pink-600 hover:bg-pink-700', action: simulateReduceHospital },
    { label: 'Fill Shelter', icon: Home, color: 'bg-amber-600 hover:bg-amber-700', action: simulateFillShelter },
    { label: 'Rescue Team Unavailable', icon: Users, color: 'bg-indigo-600 hover:bg-indigo-700', action: simulateTeamUnavailable },
    { label: 'New Missing Person', icon: Users, color: 'bg-purple-600 hover:bg-purple-700', action: simulateMissingPerson },
    { label: 'Increase Medical Urgency', icon: Activity, color: 'bg-red-500 hover:bg-red-600', action: simulateIncreaseUrgency },
  ];

  return (
    <div className="space-y-4">
      <Card className="bg-amber-50 border-amber-300">
        <div className="flex items-start gap-2">
          <Zap className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="font-bold text-amber-800">Demo Simulation</h2>
            <p className="text-sm text-slate-700 mt-1">
              Trigger simulated events to test the system. Each action updates the shared backend database
              and triggers the appropriate AI response, replanning, and notifications.
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {buttons.map((b) => {
          const Icon = b.icon;
          return (
            <button
              key={b.label}
              onClick={b.action}
              disabled={acting}
              className={`flex flex-col items-center gap-2 p-4 rounded-lg text-white font-medium transition-colors disabled:opacity-50 ${b.color}`}
            >
              <Icon className="w-6 h-6" />
              <span className="text-sm text-center">{b.label}</span>
            </button>
          );
        })}
      </div>

      {lastAction && (
        <Card className="bg-green-50 border-green-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-green-600" />
            <p className="text-sm text-green-800">{lastAction}</p>
          </div>
        </Card>
      )}

      <Card>
        <SectionTitle>How to Demo</SectionTitle>
        <ol className="list-decimal list-inside text-sm text-slate-600 space-y-1">
          <li>Click "New Critical SOS" to simulate a citizen emergency — AI auto-assigns the best team</li>
          <li>Go to Incidents to see the auto-assignment, or use "Auto-Assign All" for pending ones</li>
          <li>Switch to Rescue Team portal to see the assignment</li>
          <li>Use "Block Road" to trigger automatic replanning</li>
          <li>Check Response Plans to see the updated route</li>
          <li>Use "Fill Shelter" to test shelter relocation</li>
          <li>Use "Reduce Hospital Capacity" to test hospital reallocation</li>
          <li>Watch the AI Decisions page for explanations</li>
        </ol>
      </Card>
    </div>
  );
}

// Helper used by DemoSimulation
async function updateRescueTeam(teamId: string, updates: { status?: string }) {
  
  await supabase.from('rescue_teams').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', teamId);
}
