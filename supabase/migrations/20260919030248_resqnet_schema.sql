/*
# RESQNET Schema — Disaster Response & Relief Coordination

Creates all operational tables for a no-account, role-based disaster response platform.
Three portals (Citizen, Rescue Team, Government Authority) share the same backend.
No user accounts — sessions use demo actor identities (DEMO-CITIZEN-01, RESCUE-R1, etc.).

## Tables
1. sos_reports — Citizen SOS incidents with location, people, medical, priority, status
2. sos_updates — Timeline updates on an SOS (from citizens and rescue teams)
3. missing_person_reports — Missing/found person details linked to an SOS
4. road_reports — Road condition reports from rescue teams and authorities
5. rescue_teams — Rescue team registry with location, status, equipment
6. rescue_team_assignments — Links SOS to assigned rescue team with instructions
7. shelters — Shelter capacity tracking
8. hospitals — Hospital bed and ICU capacity tracking
9. resources — Emergency resource inventory (ambulances, boats, etc.)
10. response_plans — AI-generated response plans with routes, destinations, ETA
11. disaster_state — Current disaster type, boundary, severity
12. notifications — Per-actor notifications
13. system_events — Audit log of all system events for AI decisions and replanning

## Security
- RLS enabled on all tables.
- All policies use `TO anon, authenticated` since there are no user accounts.
- Data is intentionally shared across portals — all portals read/write the same tables.
*/

-- SOS Reports
CREATE TABLE IF NOT EXISTS sos_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_number integer NOT NULL,
  actor_id text NOT NULL DEFAULT 'DEMO-CITIZEN-01',
  source_type text NOT NULL DEFAULT 'Citizen',
  sos_type text NOT NULL,
  latitude double precision,
  longitude double precision,
  location text,
  people_count integer DEFAULT 1,
  children_count integer DEFAULT 0,
  elderly_count integer DEFAULT 0,
  injured_count integer DEFAULT 0,
  urgent_count integer DEFAULT 0,
  medical_condition text DEFAULT 'Unknown',
  message text,
  image_url text,
  priority text DEFAULT 'Under Assessment',
  confidence text DEFAULT 'Reported',
  status text DEFAULT 'Submitted',
  assigned_team_id uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE sos_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_sos_reports" ON sos_reports;
CREATE POLICY "anon_crud_sos_reports" ON sos_reports FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- SOS Updates (timeline)
CREATE TABLE IF NOT EXISTS sos_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid REFERENCES sos_reports(id) ON DELETE CASCADE,
  actor_id text NOT NULL,
  source_type text NOT NULL,
  update_type text NOT NULL DEFAULT 'status',
  message text,
  image_url text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE sos_updates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_sos_updates" ON sos_updates;
CREATE POLICY "anon_crud_sos_updates" ON sos_updates FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Missing Person Reports
CREATE TABLE IF NOT EXISTS missing_person_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid REFERENCES sos_reports(id) ON DELETE CASCADE,
  name text,
  age integer,
  gender text,
  last_known_location text,
  description text,
  image_url text,
  status text DEFAULT 'Missing',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE missing_person_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_missing_person" ON missing_person_reports;
CREATE POLICY "anon_crud_missing_person" ON missing_person_reports FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Road Reports
CREATE TABLE IF NOT EXISTS road_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id text NOT NULL,
  source_type text NOT NULL,
  road_name text NOT NULL,
  latitude double precision,
  longitude double precision,
  condition text NOT NULL DEFAULT 'Unknown',
  description text,
  image_url text,
  confidence text DEFAULT 'Reported',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE road_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_road_reports" ON road_reports;
CREATE POLICY "anon_crud_road_reports" ON road_reports FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Rescue Teams
CREATE TABLE IF NOT EXISTS rescue_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_code text NOT NULL UNIQUE,
  name text NOT NULL,
  latitude double precision DEFAULT 28.6139,
  longitude double precision DEFAULT 77.2090,
  status text DEFAULT 'Available',
  equipment text[],
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE rescue_teams ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_rescue_teams" ON rescue_teams;
CREATE POLICY "anon_crud_rescue_teams" ON rescue_teams FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Rescue Team Assignments
CREATE TABLE IF NOT EXISTS rescue_team_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid REFERENCES sos_reports(id) ON DELETE CASCADE,
  rescue_team_id uuid NOT NULL,
  assigned_by text DEFAULT 'DEMO-AUTHORITY-01',
  status text DEFAULT 'Assigned',
  instructions text,
  assigned_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE rescue_team_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_rescue_assignments" ON rescue_team_assignments;
CREATE POLICY "anon_crud_rescue_assignments" ON rescue_team_assignments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Shelters
CREATE TABLE IF NOT EXISTS shelters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  latitude double precision,
  longitude double precision,
  capacity integer NOT NULL DEFAULT 0,
  occupied integer DEFAULT 0,
  available integer GENERATED ALWAYS AS (capacity - occupied) STORED,
  status text DEFAULT 'Available',
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE shelters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_shelters" ON shelters;
CREATE POLICY "anon_crud_shelters" ON shelters FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Hospitals
CREATE TABLE IF NOT EXISTS hospitals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  latitude double precision,
  longitude double precision,
  total_beds integer NOT NULL DEFAULT 0,
  occupied_beds integer DEFAULT 0,
  available_beds integer GENERATED ALWAYS AS (total_beds - occupied_beds) STORED,
  icu_available integer DEFAULT 0,
  emergency_status text DEFAULT 'Available',
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE hospitals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_hospitals" ON hospitals;
CREATE POLICY "anon_crud_hospitals" ON hospitals FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Resources
CREATE TABLE IF NOT EXISTS resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type text NOT NULL,
  total integer DEFAULT 0,
  available integer DEFAULT 0,
  assigned integer DEFAULT 0,
  unavailable integer DEFAULT 0,
  location text,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_resources" ON resources;
CREATE POLICY "anon_crud_resources" ON resources FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Response Plans
CREATE TABLE IF NOT EXISTS response_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_id uuid REFERENCES sos_reports(id) ON DELETE CASCADE,
  assigned_team_id uuid,
  route text,
  destination text,
  destination_type text,
  eta text,
  status text DEFAULT 'Active',
  reason text,
  ai_explanation text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE response_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_response_plans" ON response_plans;
CREATE POLICY "anon_crud_response_plans" ON response_plans FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Disaster State
CREATE TABLE IF NOT EXISTS disaster_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  disaster_type text NOT NULL DEFAULT 'Flood',
  severity text DEFAULT 'High',
  status text DEFAULT 'Active',
  affected_boundary jsonb,
  summary text,
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE disaster_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_disaster_state" ON disaster_state;
CREATE POLICY "anon_crud_disaster_state" ON disaster_state FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id text NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  message text,
  related_sos_id uuid,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_notifications" ON notifications;
CREATE POLICY "anon_crud_notifications" ON notifications FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- System Events (audit log for AI decisions and replanning)
CREATE TABLE IF NOT EXISTS system_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  description text NOT NULL,
  source text DEFAULT 'System',
  severity text DEFAULT 'Info',
  related_sos_id uuid,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE system_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anon_crud_system_events" ON system_events;
CREATE POLICY "anon_crud_system_events" ON system_events FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_sos_reports_status ON sos_reports(status);
CREATE INDEX IF NOT EXISTS idx_sos_reports_priority ON sos_reports(priority);
CREATE INDEX IF NOT EXISTS idx_sos_updates_sos_id ON sos_updates(sos_id);
CREATE INDEX IF NOT EXISTS idx_notifications_actor_id ON notifications(actor_id);
CREATE INDEX IF NOT EXISTS idx_assignments_team_id ON rescue_team_assignments(rescue_team_id);
CREATE INDEX IF NOT EXISTS idx_assignments_sos_id ON rescue_team_assignments(sos_id);
CREATE INDEX IF NOT EXISTS idx_road_reports_condition ON road_reports(condition);
