import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { SOSReport, RescueTeam, RoadReport, Shelter, Hospital, MissingPersonReport } from '@/lib/types';

// Fix default marker icons
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

interface MapMarker {
  lat: number;
  lng: number;
  type: 'sos_critical' | 'sos_other' | 'rescue_team' | 'road_blocked' | 'road_partial' | 'shelter' | 'hospital' | 'missing_person';
  label: string;
  popup?: string;
}

interface DisasterMapProps {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  height?: string;
  onMapClick?: (lat: number, lng: number) => void;
  showClickToSelect?: boolean;
}

function getIcon(type: MapMarker['type']): L.DivIcon {
  const styles: Record<string, { bg: string; border: string; symbol: string }> = {
    sos_critical: { bg: '#dc2626', border: '#7f1d1d', symbol: '!' },
    sos_other: { bg: '#eab308', border: '#854d0e', symbol: 'S' },
    rescue_team: { bg: '#2563eb', border: '#1e3a8a', symbol: 'R' },
    road_blocked: { bg: '#1e293b', border: '#dc2626', symbol: 'X' },
    road_partial: { bg: '#f59e0b', border: '#78350f', symbol: '/' },
    shelter: { bg: '#16a34a', border: '#14532d', symbol: 'H' },
    hospital: { bg: '#ec4899', border: '#831843', symbol: '+' },
    missing_person: { bg: '#9333ea', border: '#581c87', symbol: '?' },
  };
  const s = styles[type] || styles.sos_other;
  return L.divIcon({
    className: 'resqnet-marker',
    html: `<div style="background:${s.bg};border:2px solid ${s.border};width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:12px;box-shadow:0 1px 3px rgba(0,0,0,0.4)">${s.symbol}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export default function DisasterMap({
  markers,
  center = [28.6139, 77.2090],
  zoom = 12,
  height = '400px',
  onMapClick,
  showClickToSelect,
}: DisasterMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current).setView(center, zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !layerRef.current) return;
    layerRef.current.clearLayers();
    markers.forEach((m) => {
      const marker = L.marker([m.lat, m.lng], { icon: getIcon(m.type) });
      if (m.popup) marker.bindPopup(m.popup);
      else marker.bindPopup(`<strong>${m.label}</strong>`);
      marker.addTo(layerRef.current!);
    });
  }, [markers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onMapClick) return;
    const handler = (e: L.LeafletMouseEvent) => onMapClick(e.latlng.lat, e.latlng.lng);
    map.on('click', handler);
    return () => { map.off('click', handler); };
  }, [onMapClick]);

  return (
    <div className="relative">
      <div ref={containerRef} style={{ height, width: '100%' }} className="rounded-lg overflow-hidden border border-slate-300" />
      {showClickToSelect && (
        <div className="absolute top-2 left-2 bg-white/90 px-2 py-1 rounded text-xs text-slate-600 z-[1000]">
          Click on map to select location
        </div>
      )}
    </div>
  );
}

export function buildMapMarkers(
  sosReports: SOSReport[],
  rescueTeams: RescueTeam[],
  roadReports: RoadReport[],
  shelters: Shelter[],
  hospitals: Hospital[],
  missingPersons: MissingPersonReport[] = [],
): MapMarker[] {
  const markers: MapMarker[] = [];

  sosReports.forEach((s) => {
    if (s.latitude && s.longitude) {
      markers.push({
        lat: s.latitude,
        lng: s.longitude,
        type: s.priority === 'Critical' ? 'sos_critical' : 'sos_other',
        label: `SOS #${s.incident_number}`,
        popup: `<strong>SOS #${s.incident_number}</strong><br/>Type: ${s.sos_type}<br/>Status: ${s.status}<br/>Priority: ${s.priority}<br/>People: ${s.people_count}`,
      });
    }
  });

  rescueTeams.forEach((t) => {
    if (t.latitude && t.longitude) {
      markers.push({
        lat: t.latitude,
        lng: t.longitude,
        type: 'rescue_team',
        label: t.name,
        popup: `<strong>${t.name}</strong><br/>Status: ${t.status}<br/>Equipment: ${(t.equipment || []).join(', ')}`,
      });
    }
  });

  roadReports.forEach((r) => {
    if (r.latitude && r.longitude) {
      const isBlocked = ['Completely Blocked', 'Flooded', 'Unsafe', 'Damaged'].includes(r.condition);
      markers.push({
        lat: r.latitude,
        lng: r.longitude,
        type: isBlocked ? 'road_blocked' : 'road_partial',
        label: r.road_name,
        popup: `<strong>${r.road_name}</strong><br/>Condition: ${r.condition}<br/>${r.description || ''}`,
      });
    }
  });

  shelters.forEach((s) => {
    if (s.latitude && s.longitude) {
      markers.push({
        lat: s.latitude,
        lng: s.longitude,
        type: 'shelter',
        label: s.name,
        popup: `<strong>${s.name}</strong><br/>Capacity: ${s.capacity}<br/>Available: ${s.available}<br/>Status: ${s.status}`,
      });
    }
  });

  hospitals.forEach((h) => {
    if (h.latitude && h.longitude) {
      markers.push({
        lat: h.latitude,
        lng: h.longitude,
        type: 'hospital',
        label: h.name,
        popup: `<strong>${h.name}</strong><br/>Beds: ${h.available_beds}/${h.total_beds}<br/>ICU: ${h.icu_available}<br/>Status: ${h.emergency_status}`,
      });
    }
  });

  missingPersons.forEach((m) => {
    // Use the SOS location if available
    if (m.last_known_location) {
      markers.push({
        lat: 28.61,
        lng: 77.20,
        type: 'missing_person',
        label: `Missing: ${m.name || 'Unknown'}`,
        popup: `<strong>Missing: ${m.name || 'Unknown'}</strong><br/>Age: ${m.age || '?'}<br/>Last seen: ${m.last_known_location}`,
      });
    }
  });

  return markers;
}
