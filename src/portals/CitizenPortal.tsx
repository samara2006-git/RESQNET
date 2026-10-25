import { useState, useEffect, useCallback } from 'react';
import {
  Home, Siren, FileText, Activity, Bell, User, MapPin, Users, Heart,
  ImagePlus, Send, ArrowLeft, AlertCircle, Clock, ChevronRight,
  CheckCircle2, Loader2, Pencil, Trash2, Save, X,
} from 'lucide-react';
import Layout from '@/components/Layout';
import {
  Badge, Card, Button, Field, Input, Select, Textarea, StatCard,
  SectionTitle, EmptyState, LoadingSpinner,
} from '@/components/ui';
import DisasterMap from '@/components/DisasterMap';
import { useSession } from '@/lib/session';
import { useSOSReports, useSOSUpdates, useMissingPersons } from '@/lib/hooks';
import { createSOS, addSOSUpdate, createMissingPerson, updateSOS, deleteSOS } from '@/lib/actions';
import {
  SOS_TYPES, MEDICAL_CONDITIONS, priorityColor, statusColor,
  formatTime, formatTimeShort, timeAgo,
} from '@/lib/constants';
import { supabase } from '@/lib/supabase';
import type { SOSReport } from '@/lib/types';

type Page = 'dashboard' | 'file_report' | 'reports' | 'sos_detail' | 'response_status';

export default function CitizenPortal() {
  const { session } = useSession();
  const [page, setPage] = useState<Page>('dashboard');
  const [selectedSOSId, setSelectedSOSId] = useState<string | null>(null);
  const { data: reports, loading } = useSOSReports(session?.actor_id);

  const navItems = [
    { key: 'dashboard', label: 'Home', icon: Home },
    { key: 'file_report', label: 'Report', icon: FileText },
    { key: 'reports', label: 'My Reports', icon: Activity },
    { key: 'response_status', label: 'Response Status', icon: Activity },
  ];

  const handleNavigate = (key: string) => {
    setPage(key as Page);
    if (key !== 'sos_detail') setSelectedSOSId(null);
  };

  const openSOS = (id: string) => {
    setSelectedSOSId(id);
    setPage('sos_detail');
  };

  const activeCount = reports.filter((r) => !['Resolved', 'Closed'].includes(r.status)).length;
  const resolvedCount = reports.filter((r) => ['Resolved', 'Closed'].includes(r.status)).length;

  return (
    <Layout
      navItems={navItems}
      activePage={page}
      onNavigate={handleNavigate}
      portalColor="bg-red-700 text-white"
      portalLabel="Citizen Portal"
    >
      {page === 'dashboard' && (
        <CitizenDashboard
          reports={reports}
          loading={loading}
          actorId={session?.actor_id || 'DEMO-CITIZEN-01'}
          onFileReport={() => setPage('file_report')}
          onOpenSOS={openSOS}
          activeCount={activeCount}
          resolvedCount={resolvedCount}
        />
      )}
      {page === 'file_report' && (
        <FileReportForm actorId={session?.actor_id || 'DEMO-CITIZEN-01'} onDone={() => setPage('reports')} />
      )}
      {page === 'reports' && (
        <MyReports reports={reports} loading={loading} onOpenSOS={openSOS} />
      )}
      {page === 'sos_detail' && selectedSOSId && (
        <SOSDetail sosId={selectedSOSId} actorId={session?.actor_id || 'DEMO-CITIZEN-01'} onBack={() => setPage('reports')} />
      )}
      {page === 'response_status' && (
        <ResponseStatus reports={reports} loading={loading} onOpenSOS={openSOS} />
      )}
    </Layout>
  );
}

function CitizenDashboard({
  reports, loading, actorId, onFileReport, onOpenSOS, activeCount, resolvedCount,
}: {
  reports: SOSReport[];
  loading: boolean;
  actorId: string;
  onFileReport: () => void;
  onOpenSOS: (id: string) => void;
  activeCount: number;
  resolvedCount: number;
}) {
  const [sending, setSending] = useState(false);
  const [sosResult, setSosResult] = useState<{ incidentNumber: number; priority: string } | null>(null);
  const [sosError, setSosError] = useState<string | null>(null);

  const sendSOS = async () => {
    setSending(true);
    setSosError(null);
    setSosResult(null);

    // Silently grab GPS in the background
    let gpsLat: number | null = null;
    let gpsLng: number | null = null;
    if (navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 6000 }),
        );
        gpsLat = pos.coords.latitude;
        gpsLng = pos.coords.longitude;
      } catch {
        // GPS unavailable — still send the SOS
      }
    }

    const { data, error: err } = await createSOS(actorId, {
      sos_type: 'Need Rescue',
      latitude: gpsLat,
      longitude: gpsLng,
      location: gpsLat && gpsLng ? `GPS: ${gpsLat.toFixed(4)}, ${gpsLng.toFixed(4)}` : 'Location unavailable',
      people_count: 1,
      children_count: 0,
      elderly_count: 0,
      injured_count: 0,
      urgent_count: 1,
      medical_condition: 'Unknown',
      message: 'EMERGENCY SOS — sent via SOS button. Immediate help needed.',
      image_url: null,
    });

    setSending(false);
    if (err) { setSosError(err); return; }
    setSosResult({ incidentNumber: data!.incident_number, priority: data!.priority });
  };

  return (
    <div className="space-y-4">
      {/* SOS success / error feedback */}
      {sosResult && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold text-green-800">SOS sent to authorities — SOS #{sosResult.incidentNumber}</div>
            <div className="text-sm text-green-700 mt-0.5">
              Priority: {sosResult.priority}. The AI will auto-assign the nearest available rescue team.
            </div>
          </div>
          <button onClick={() => setSosResult(null)} className="text-green-600 hover:text-green-800 text-sm">Dismiss</button>
        </div>
      )}
      {sosError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold text-red-800">Could not send SOS</div>
            <div className="text-sm text-red-700 mt-0.5">{sosError}</div>
          </div>
          <button onClick={() => setSosError(null)} className="text-red-600 hover:text-red-800 text-sm">Dismiss</button>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {/* SOS — one click, instantly sent */}
        <button
          onClick={sendSOS}
          disabled={sending}
          className="bg-red-600 text-white rounded-xl p-8 flex flex-col items-center text-center gap-3 hover:bg-red-700 transition-colors disabled:opacity-70 min-h-[200px] justify-center"
        >
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
            {sending ? <Loader2 className="w-8 h-8 animate-spin" /> : <Siren className="w-8 h-8" />}
          </div>
          <div className="text-3xl font-bold tracking-wide">SOS</div>
          <p className="text-sm opacity-90">
            {sending ? 'Sending to authorities...' : 'Press to instantly alert authorities. Your location is sent automatically.'}
          </p>
        </button>

        {/* Report — detailed */}
        <div className="bg-slate-800 text-white rounded-xl p-6 flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center">
            <FileText className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Report</h2>
            <p className="text-sm opacity-90 mt-1">
              Report missing persons, road blockages, shelter needs, or detailed situations with photos.
            </p>
          </div>
          <button
            onClick={onFileReport}
            className="bg-white text-slate-800 font-bold text-lg px-8 py-3 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-2"
          >
            <FileText className="w-5 h-5" />
            FILE REPORT
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Active Reports" value={activeCount} icon={<AlertCircle className="w-8 h-8 text-red-500" />} />
        <StatCard label="Resolved" value={resolvedCount} icon={<AlertCircle className="w-8 h-8 text-green-500" />} color="text-green-600" />
        <StatCard label="Under Assessment" value={reports.filter((r) => r.status === 'Under Assessment' || r.status === 'Submitted').length} icon={<Clock className="w-8 h-8 text-blue-500" />} color="text-blue-600" />
        <StatCard label="Team Assigned" value={reports.filter((r) => r.assigned_team_id).length} icon={<Users className="w-8 h-8 text-indigo-500" />} color="text-indigo-600" />
      </div>

      <SectionTitle>Recent Reports</SectionTitle>
      {loading ? <LoadingSpinner /> : reports.length === 0 ? (
        <EmptyState message="No reports yet. Press SOS for emergencies or File Report for detailed situations." icon={<Siren className="w-8 h-8" />} />
      ) : (
        <div className="space-y-2">
          {reports.slice(0, 5).map((r) => (
            <button
              key={r.id}
              onClick={() => onOpenSOS(r.id)}
              className="w-full text-left bg-white rounded-lg border border-slate-200 p-3 hover:border-slate-400 transition-colors flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <Badge className={priorityColor(r.priority)}>{r.priority}</Badge>
                <div>
                  <div className="font-semibold text-slate-800">SOS #{r.incident_number}</div>
                  <div className="text-sm text-slate-500">{r.sos_type} — {r.location || 'No location'}</div>
                </div>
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

// ─── File Report: detailed form ──────────────
function FileReportForm({ actorId, onDone }: { actorId: string; onDone: () => void }) {
  const [sosType, setSosType] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [location, setLocation] = useState('');
  const [people, setPeople] = useState(1);
  const [children, setChildren] = useState(0);
  const [elderly, setElderly] = useState(0);
  const [injured, setInjured] = useState(0);
  const [urgent, setUrgent] = useState(0);
  const [medical, setMedical] = useState('Unknown');
  const [message, setMessage] = useState('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ incidentNumber: number; priority: string } | null>(null);
  const [missingPerson, setMissingPerson] = useState({
    name: '', age: '', gender: '', lastLocation: '', description: '',
  });
  const [mapKey, setMapKey] = useState(0);

  const isMissingPerson = sosType === 'Missing Person';
  const isFoundPerson = sosType === 'Found Missing Person';

  const useGPS = useCallback(() => {
    if (!navigator.geolocation) {
      setError('GPS not available. Please select location on map or enter manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setLocation(`GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        setMapKey((k) => k + 1);
      },
      () => setError('Could not get GPS. Please select on map or enter manually.'),
    );
  }, []);

  const handleImage = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 500_000) {
      setError('Image too large. Please use an image under 500KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImageData(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async () => {
    if (!sosType) { setError('Please select a report type.'); return; }
    if (!location && !lat) { setError('Please provide a location.'); return; }
    setSubmitting(true);
    setError(null);

    const { data, error: err } = await createSOS(actorId, {
      sos_type: sosType,
      latitude: lat,
      longitude: lng,
      location: location || 'Unknown',
      people_count: people,
      children_count: children,
      elderly_count: elderly,
      injured_count: injured,
      urgent_count: urgent,
      medical_condition: medical,
      message,
      image_url: imageData,
    });

    if (err) { setError(err); setSubmitting(false); return; }

    // If missing person, add missing person report
    if (data && (isMissingPerson || isFoundPerson) && missingPerson.name) {
      await createMissingPerson(data.id, {
        name: missingPerson.name,
        age: parseInt(missingPerson.age) || 0,
        gender: missingPerson.gender,
        last_known_location: missingPerson.lastLocation || location,
        description: missingPerson.description,
        image_url: imageData,
      });
    }

    setSuccess({ incidentNumber: data!.incident_number, priority: data!.priority });
    setSubmitting(false);
  };

  if (success) {
    return (
      <div className="max-w-md mx-auto text-center py-12">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Send className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Report Submitted</h2>
        <p className="text-lg text-slate-600 mb-1">Report #{success.incidentNumber}</p>
        <div className="flex items-center justify-center gap-2 mb-6">
          <Badge className={priorityColor(success.priority)}>{success.priority}</Badge>
          <Badge className="bg-slate-100 text-slate-700">Submitted</Badge>
        </div>
        <p className="text-sm text-slate-500 mb-6">
          Your report has been received and the AI will assess it for rescue team assignment.
          Keep this incident ID to check status and send updates.
        </p>
        <Button onClick={onDone} variant="primary">View My Reports</Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <FileText className="w-5 h-5 text-slate-700" />
        <h1 className="text-xl font-bold text-slate-800">File a Report</h1>
      </div>
      <p className="text-sm text-slate-500 -mt-2 mb-2">
        Use this form for detailed reports — missing persons, road blockages, shelter needs, etc.
        For an immediate emergency, press the SOS button on the home page instead.
      </p>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      <Card>
        <Field label="Report Type" required>
          <Select value={sosType} onChange={(e) => setSosType(e.target.value)}>
            <option value="">Select type...</option>
            {SOS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </Field>
      </Card>

      <Card>
        <Field label="Current Location" required>
          <div className="space-y-2">
            <div className="flex gap-2">
              <Button onClick={useGPS} variant="secondary" size="sm">
                <MapPin className="w-4 h-4 inline mr-1" /> Share GPS
              </Button>
              <Input
                placeholder="Or enter location manually (e.g. Area A, Street B)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="flex-1"
              />
            </div>
            <DisasterMap
              key={mapKey}
              markers={lat && lng ? [{ lat, lng, type: 'sos_other' as const, label: 'Your location' }] : []}
              onMapClick={(la, ln) => {
                setLat(la);
                setLng(ln);
                setLocation(`Map: ${la.toFixed(4)}, ${ln.toFixed(4)}`);
              }}
              showClickToSelect
              height="250px"
              center={lat && lng ? [lat, lng] : undefined}
            />
            {lat && lng && (
              <p className="text-xs text-slate-500">
                Selected: {lat.toFixed(4)}, {lng.toFixed(4)}
              </p>
            )}
          </div>
        </Field>
      </Card>

      <Card>
        <SectionTitle>Number of People</SectionTitle>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Field label="People Affected">
            <Input type="number" min="1" value={people} onChange={(e) => setPeople(parseInt(e.target.value) || 1)} />
          </Field>
          <Field label="Children">
            <Input type="number" min="0" value={children} onChange={(e) => setChildren(parseInt(e.target.value) || 0)} />
          </Field>
          <Field label="Elderly">
            <Input type="number" min="0" value={elderly} onChange={(e) => setElderly(parseInt(e.target.value) || 0)} />
          </Field>
          <Field label="Injured">
            <Input type="number" min="0" value={injured} onChange={(e) => setInjured(parseInt(e.target.value) || 0)} />
          </Field>
          <Field label="Need Urgent Help">
            <Input type="number" min="0" value={urgent} onChange={(e) => setUrgent(parseInt(e.target.value) || 0)} />
          </Field>
        </div>
      </Card>

      <Card>
        <Field label="Medical Condition">
          <Select value={medical} onChange={(e) => setMedical(e.target.value)}>
            {MEDICAL_CONDITIONS.map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
        </Field>
      </Card>

      {(isMissingPerson || isFoundPerson) && (
        <Card className="border-purple-200 bg-purple-50">
          <SectionTitle className="text-purple-800">
            {isMissingPerson ? 'Missing Person Details' : 'Found Person Details'}
          </SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name" required>
              <Input value={missingPerson.name} onChange={(e) => setMissingPerson({ ...missingPerson, name: e.target.value })} />
            </Field>
            <Field label="Age">
              <Input type="number" value={missingPerson.age} onChange={(e) => setMissingPerson({ ...missingPerson, age: e.target.value })} />
            </Field>
            <Field label="Gender">
              <Select value={missingPerson.gender} onChange={(e) => setMissingPerson({ ...missingPerson, gender: e.target.value })}>
                <option value="">Select...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </Select>
            </Field>
            <Field label="Last Known Location">
              <Input value={missingPerson.lastLocation} onChange={(e) => setMissingPerson({ ...missingPerson, lastLocation: e.target.value })} />
            </Field>
            <div className="col-span-2">
              <Field label="Clothing / Identifying Information">
                <Textarea rows={2} value={missingPerson.description} onChange={(e) => setMissingPerson({ ...missingPerson, description: e.target.value })} />
              </Field>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <Field label="Short Message">
          <Textarea
            rows={3}
            placeholder="Describe your situation. Example: Five people trapped on the second floor. Water level is increasing."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </Field>
      </Card>

      <Card>
        <Field label="Image Upload (optional)">
          <div className="flex items-center gap-3">
            <label className="cursor-pointer">
              <span className="inline-flex items-center gap-1 px-3 py-2 border border-slate-300 rounded text-sm hover:bg-slate-50">
                <ImagePlus className="w-4 h-4" /> Choose Image
              </span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImage(e.target.files?.[0])} />
            </label>
            {imageData && (
              <img src={imageData} alt="Preview" className="w-16 h-16 object-cover rounded border border-slate-200" />
            )}
          </div>
        </Field>
      </Card>

      <div className="flex gap-2">
        <Button onClick={handleSubmit} variant="danger" size="lg" disabled={submitting} className="flex-1">
          {submitting ? 'Submitting...' : 'SUBMIT REPORT'}
        </Button>
      </div>
    </div>
  );
}

function MyReports({ reports, loading, onOpenSOS }: { reports: SOSReport[]; loading: boolean; onOpenSOS: (id: string) => void }) {
  return (
    <div className="space-y-3">
      <SectionTitle>My Reports</SectionTitle>
      {loading ? <LoadingSpinner /> : reports.length === 0 ? (
        <EmptyState message="You have not submitted any reports yet. Press SOS for emergencies or File Report for detailed situations." icon={<FileText className="w-8 h-8" />} />
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <button
              key={r.id}
              onClick={() => onOpenSOS(r.id)}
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
                <div>{r.sos_type} — {r.location || 'No location'}</div>
                <div className="text-xs text-slate-400 mt-1">
                  {r.people_count} people · {r.injured_count} injured · {timeAgo(r.created_at)}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SOSDetail({ sosId, actorId, onBack }: { sosId: string; actorId: string; onBack: () => void }) {
  const { data: updates, loading: updatesLoading } = useSOSUpdates(sosId);
  const { data: missingPersons } = useMissingPersons(sosId);
  const [sos, setSos] = useState<SOSReport | null>(null);
  const [updateMsg, setUpdateMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Editable fields
  const [editType, setEditType] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editPeople, setEditPeople] = useState(1);
  const [editChildren, setEditChildren] = useState(0);
  const [editElderly, setEditElderly] = useState(0);
  const [editInjured, setEditInjured] = useState(0);
  const [editUrgent, setEditUrgent] = useState(0);
  const [editMedical, setEditMedical] = useState('Unknown');
  const [editMessage, setEditMessage] = useState('');

  useEffect(() => {
    supabase.from('sos_reports').select('*').eq('id', sosId).single().then(({ data }) => {
      const s = data as SOSReport;
      setSos(s);
      if (s) {
        setEditType(s.sos_type);
        setEditLocation(s.location || '');
        setEditPeople(s.people_count);
        setEditChildren(s.children_count);
        setEditElderly(s.elderly_count);
        setEditInjured(s.injured_count);
        setEditUrgent(s.urgent_count);
        setEditMedical(s.medical_condition);
        setEditMessage(s.message || '');
      }
    });
  }, [sosId]);

  const handleUpdate = async () => {
    if (!updateMsg.trim()) return;
    setSending(true);
    await addSOSUpdate(sosId, actorId, 'Citizen', {
      update_type: 'citizen_update',
      message: updateMsg,
    });
    setUpdateMsg('');
    setSending(false);
  };

  const canEdit = sos && !['Assigned to Rescue Team', 'En Route', 'On Scene', 'Resolved', 'Closed'].includes(sos.status);

  const handleSaveEdit = async () => {
    if (!sos) return;
    setSaving(true);
    setActionError(null);
    const { error } = await updateSOS(sosId, actorId, {
      sos_type: editType,
      location: editLocation,
      people_count: editPeople,
      children_count: editChildren,
      elderly_count: editElderly,
      injured_count: editInjured,
      urgent_count: editUrgent,
      medical_condition: editMedical,
      message: editMessage,
    });
    setSaving(false);
    if (error) { setActionError(error); return; }
    setSos({
      ...sos,
      sos_type: editType,
      location: editLocation,
      people_count: editPeople,
      children_count: editChildren,
      elderly_count: editElderly,
      injured_count: editInjured,
      urgent_count: editUrgent,
      medical_condition: editMedical,
      message: editMessage,
    });
    setEditing(false);
  };

  const handleDelete = async () => {
    setDeleting(true);
    setActionError(null);
    const { error } = await deleteSOS(sosId, actorId);
    setDeleting(false);
    if (error) { setActionError(error); setConfirmDelete(false); return; }
    onBack();
  };

  if (!sos) return <LoadingSpinner />;

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-slate-600 hover:text-slate-800">
        <ArrowLeft className="w-4 h-4" /> Back to Reports
      </button>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">SOS #{sos.incident_number}</h1>
          <p className="text-sm text-slate-500">{sos.sos_type} — {formatTime(sos.created_at)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={priorityColor(sos.priority)}>{sos.priority}</Badge>
          <Badge className={statusColor(sos.status)}>{sos.status}</Badge>
        </div>
      </div>

      {actionError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {actionError}
        </div>
      )}

      {/* Edit / Delete controls */}
      {canEdit && !editing && !confirmDelete && (
        <div className="flex gap-2">
          <Button onClick={() => setEditing(true)} variant="secondary" size="sm">
            <Pencil className="w-4 h-4 inline mr-1" /> Edit Report
          </Button>
          <Button onClick={() => setConfirmDelete(true)} variant="danger" size="sm">
            <Trash2 className="w-4 h-4 inline mr-1" /> Delete Report
          </Button>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-red-800">Delete this report?</div>
              <div className="text-sm text-red-700 mt-0.5">
                This permanently removes SOS #{sos.incident_number} and all its updates. This cannot be undone.
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleDelete} variant="danger" size="sm" disabled={deleting}>
              {deleting ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : <Trash2 className="w-4 h-4 inline mr-1" />}
              {deleting ? 'Deleting...' : 'Yes, Delete'}
            </Button>
            <Button onClick={() => setConfirmDelete(false)} variant="secondary" size="sm">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Edit mode */}
      {editing ? (
        <Card>
          <div className="flex items-center justify-between mb-3">
            <SectionTitle>Edit Report Details</SectionTitle>
            <button onClick={() => setEditing(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-3">
            <Field label="Report Type">
              <Select value={editType} onChange={(e) => setEditType(e.target.value)}>
                {SOS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Location">
              <Input value={editLocation} onChange={(e) => setEditLocation(e.target.value)} placeholder="Enter location" />
            </Field>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <Field label="People Affected">
                <Input type="number" min="1" value={editPeople} onChange={(e) => setEditPeople(parseInt(e.target.value) || 1)} />
              </Field>
              <Field label="Children">
                <Input type="number" min="0" value={editChildren} onChange={(e) => setEditChildren(parseInt(e.target.value) || 0)} />
              </Field>
              <Field label="Elderly">
                <Input type="number" min="0" value={editElderly} onChange={(e) => setEditElderly(parseInt(e.target.value) || 0)} />
              </Field>
              <Field label="Injured">
                <Input type="number" min="0" value={editInjured} onChange={(e) => setEditInjured(parseInt(e.target.value) || 0)} />
              </Field>
              <Field label="Need Urgent Help">
                <Input type="number" min="0" value={editUrgent} onChange={(e) => setEditUrgent(parseInt(e.target.value) || 0)} />
              </Field>
            </div>
            <Field label="Medical Condition">
              <Select value={editMedical} onChange={(e) => setEditMedical(e.target.value)}>
                {MEDICAL_CONDITIONS.map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            </Field>
            <Field label="Message">
              <Textarea rows={3} value={editMessage} onChange={(e) => setEditMessage(e.target.value)} />
            </Field>
            <div className="flex gap-2">
              <Button onClick={handleSaveEdit} variant="primary" size="sm" disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : <Save className="w-4 h-4 inline mr-1" />}
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button onClick={() => setEditing(false)} variant="secondary" size="sm">
                Cancel
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          <Card>
            <SectionTitle>Incident Details</SectionTitle>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Location:</dt><dd className="font-medium text-slate-800">{sos.location || 'N/A'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">People:</dt><dd className="font-medium text-slate-800">{sos.people_count}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Children:</dt><dd className="font-medium text-slate-800">{sos.children_count}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Elderly:</dt><dd className="font-medium text-slate-800">{sos.elderly_count}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Injured:</dt><dd className="font-medium text-slate-800">{sos.injured_count}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Urgent:</dt><dd className="font-medium text-slate-800">{sos.urgent_count}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Medical:</dt><dd className="font-medium text-slate-800">{sos.medical_condition}</dd></div>
            </dl>
            {sos.message && (
              <div className="mt-3 pt-3 border-t">
                <div className="text-xs text-slate-500 mb-1">Message:</div>
                <p className="text-sm text-slate-700">{sos.message}</p>
              </div>
            )}
            {sos.image_url && (
              <div className="mt-3">
                <img src={sos.image_url} alt="SOS" className="w-full rounded border border-slate-200" />
              </div>
            )}
          </Card>

        {missingPersons.length > 0 && (
          <Card className="border-purple-200">
            <SectionTitle className="text-purple-800">Missing Person Info</SectionTitle>
            {missingPersons.map((m) => (
              <div key={m.id} className="text-sm space-y-1">
                <div><strong>Name:</strong> {m.name}</div>
                <div><strong>Age:</strong> {m.age} · <strong>Gender:</strong> {m.gender}</div>
                <div><strong>Last seen:</strong> {m.last_known_location}</div>
                <div><strong>Description:</strong> {m.description}</div>
                <Badge className="bg-purple-100 text-purple-800">{m.status}</Badge>
              </div>
            ))}
          </Card>
        )}
      </div>
      )}

      {/* Timeline */}
      <Card>
        <SectionTitle>Incident Timeline</SectionTitle>
        {updatesLoading ? <LoadingSpinner /> : (
          <div className="space-y-3">
            {updates.map((u) => (
              <div key={u.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className={`w-2.5 h-2.5 rounded-full ${u.source_type === 'Citizen' ? 'bg-red-500' : u.source_type === 'Rescue Team' ? 'bg-blue-500' : u.source_type === 'AI Decision Engine' ? 'bg-purple-500' : 'bg-slate-400'}`} />
                  {updates.indexOf(u) < updates.length - 1 && <div className="w-px flex-1 bg-slate-200" />}
                </div>
                <div className="flex-1 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">{formatTimeShort(u.created_at)}</span>
                    <Badge className="bg-slate-100 text-slate-600">{u.source_type}</Badge>
                  </div>
                  <p className="text-sm text-slate-700 mt-1">{u.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Send Update */}
      {sos.status !== 'Resolved' && sos.status !== 'Closed' && (
        <Card>
          <SectionTitle>Send Update</SectionTitle>
          <Textarea
            rows={2}
            placeholder="Update your situation. Example: We found a nearby shelter."
            value={updateMsg}
            onChange={(e) => setUpdateMsg(e.target.value)}
          />
          <div className="mt-2 flex justify-end">
            <Button onClick={handleUpdate} variant="primary" size="sm" disabled={sending || !updateMsg.trim()}>
              {sending ? 'Sending...' : 'Send Update'}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function ResponseStatus({ reports, loading, onOpenSOS }: { reports: SOSReport[]; loading: boolean; onOpenSOS: (id: string) => void }) {
  const activeReports = reports.filter((r) => !['Resolved', 'Closed'].includes(r.status));
  return (
    <div className="space-y-3">
      <SectionTitle>Response Status</SectionTitle>
      {loading ? <LoadingSpinner /> : activeReports.length === 0 ? (
        <EmptyState message="No active reports to track." icon={<Activity className="w-8 h-8" />} />
      ) : (
        <div className="space-y-3">
          {activeReports.map((r) => (
            <Card key={r.id}>
              <button onClick={() => onOpenSOS(r.id)} className="w-full text-left">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-800">SOS #{r.incident_number}</span>
                  <Badge className={statusColor(r.status)}>{r.status}</Badge>
                </div>
                <div className="text-sm text-slate-600 mb-2">{r.sos_type} — {r.location}</div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Badge className={priorityColor(r.priority)}>{r.priority}</Badge>
                  <span>{r.people_count} people · {r.injured_count} injured</span>
                  <span>· {timeAgo(r.created_at)}</span>
                </div>
                {r.assigned_team_id && (
                  <div className="mt-2 text-xs text-blue-600 font-medium">
                    Rescue team assigned — check timeline for updates
                  </div>
                )}
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
