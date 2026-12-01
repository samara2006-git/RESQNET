# RESQNET

**Intelligent Disaster Response & Relief Coordination**

## Problem Statement

Disaster response often requires separate reports from citizens and teams to be coordinated quickly across rescue assignments, shelters, hospitals, road conditions, and available resources. RESQNET provides a shared operational interface for reporting emergencies, tracking response, assigning rescue teams, monitoring capacity, and updating routes as conditions change.

## Who Uses It

- **Citizen** — submits one-click SOS requests or detailed reports, shares locations, tracks active incidents, sends updates, and edits or removes reports before assignment.
- **Rescue Team** — views assigned incidents, follows response plans, updates incident status and location, reports road conditions, and submits field updates.
- **Government Authority** — monitors all incidents and facilities, assigns teams manually or with AI assistance, manages operational capacity, views response plans, and runs demo simulations.

The app uses demo identities and does not require account registration. A rescue team member selects a seeded rescue team after entering the Rescue Team portal.

## Features

- **Role-based portals** — provides separate Citizen, Rescue Team, and Government Authority experiences.
- **One-click SOS** — captures the browser location when available and submits an immediate rescue request.
- **Detailed incident reporting** — supports emergency type, affected people, children, elderly, injuries, medical condition, message, location, and image upload.
- **Missing-person reporting** — accepts person details, last known location, identifying information, and links the report to an SOS incident.
- **Incident editing and cancellation** — citizens can edit or delete reports until rescue-team assignment or resolution.
- **Live incident timelines** — records and displays SOS, citizen, rescue-team, authority, and AI-engine updates.
- **Deterministic priority assessment** — calculates incident priority from emergency type, medical state, affected people, vulnerable individuals, injuries, urgency, and waiting time.
- **Automatic and manual team assignment** — identifies the nearest available rescue team or lets an authority select a team and add instructions.
- **Response-plan generation** — creates a route and explanation when a rescue team is assigned.
- **Dynamic route replanning** — generates an alternative response route when a reported road becomes blocked or unsafe.
- **Interactive disaster map** — shows SOS incidents, teams, shelters, hospitals, missing persons, and road conditions using Leaflet.
- **Road-condition reporting** — rescue teams and demo actions can report clear, damaged, flooded, unsafe, or blocked roads.
- **Shelter capacity monitoring** — displays and updates shelter capacity and occupancy.
- **Hospital capacity monitoring** — displays and updates bed and ICU availability.
- **Resource inventory** — shows total, available, assigned, and unavailable emergency resources.
- **AI recommendations** — recommends rescue teams, hospitals, and shelter allocations and provides a decision explanation.
- **Real-time Supabase subscriptions** — refreshes displayed tables when database records change.
- **Government command center** — summarizes active incidents, priorities, teams, capacity, blocked roads, affected people, and system events.
- **Rescue-team status updates** — supports team status and current location changes.
- **Demo simulation controls** — can generate critical SOS cases, road blockages, missing-person reports, capacity changes, and other operational events.
- **Notifications and system-event audit log** — stores actor notifications and timestamped operational events.

## How It Works

1. A user selects Citizen, Rescue Team, or Government Authority on the portal selector.
2. The selected role is stored in an in-browser demo session. Citizen and authority sessions use demo actor IDs, while rescue-team users select a team from the database.
3. Citizens submit an SOS or detailed report. The application calculates a priority and inserts the incident into `sos_reports`; it also creates an initial `sos_updates` entry, a system event, and an authority notification.
4. The app attempts to assign the nearest available rescue team. If successful, it creates a `rescue_team_assignments` record, updates the SOS and team status, generates a response plan and route, and creates notifications.
5. Rescue teams receive assigned incidents, update status and location, send field updates, and report road conditions.
6. Government authorities can monitor the shared data, assign teams, update shelter and hospital capacity, review AI decisions, and remove completed incidents.
7. Supabase Realtime subscriptions refresh portal data automatically. When a blocking road is reported, existing active routes are checked and affected plans are updated with alternative routes.

## Database

The database is defined in `supabase/migrations/20260919030248_resqnet_schema.sql` and seeded in `supabase/migrations/20260919030313_resqnet_seed.sql`. Tables use Supabase Row-Level Security and public anonymous/authenticated CRUD policies because this version uses demo identities rather than Supabase user accounts.

- `sos_reports` — citizen and authority incident records, including location, affected-person counts, medical condition, priority, status, and assigned team.
- `sos_updates` — chronological timeline entries for SOS creation, status changes, citizen updates, team field updates, assignments, and replanning.
- `missing_person_reports` — missing or found-person details linked to an SOS report.
- `road_reports` — road name, location, condition, description, reporter, confidence, and image metadata.
- `rescue_teams` — team identifier, name, location, status, and available equipment.
- `rescue_team_assignments` — links a rescue team to an SOS report and stores assignment status and instructions.
- `shelters` — shelter names, coordinates, capacity, occupied places, available places, and status.
- `hospitals` — hospital names and coordinates plus bed, occupied-bed, available-bed, ICU, and emergency capacity data.
- `resources` — inventory totals and available, assigned, and unavailable counts for operational resource types.
- `response_plans` — AI or authority-generated response routes and destinations for assigned SOS incidents.
- `disaster_state` — current disaster type, severity, status, affected boundary, and summary.
- `notifications` — per-actor messages for new incidents, assignments, status changes, road reports, and replanning.
- `system_events` — audit events for SOS submissions, assignments, replanning, status changes, simulations, and AI decisions.

## Tech Stack

- React 18
- TypeScript
- Vite 5
- Tailwind CSS 3
- Supabase JavaScript client and Supabase/Postgres
- Leaflet and React Leaflet
- Recharts
- Lucide React
- ESLint

## Project Structure

- `src/App.tsx` — top-level portal routing and session provider.
- `src/main.tsx` — React application entry point.
- `src/index.css` — global Tailwind and application styles.
- `src/components/` — shared layout, UI controls, portal selector, and Leaflet disaster map components.
- `src/portals/CitizenPortal.tsx` — citizen dashboard, reporting, incident details, and response tracking.
- `src/portals/RescueTeamPortal.tsx` — team selection, assignments, field actions, status updates, and road reports.
- `src/portals/GovernmentPortal.tsx` — command center, live map, incident management, capacity pages, AI decisions, and demo simulation.
- `src/lib/actions.ts` — Supabase write operations and operational workflows.
- `src/lib/aiEngine.ts` — priority scoring, team and facility recommendations, road routing, and replanning checks.
- `src/lib/hooks.ts` — realtime Supabase data hooks for tables used by the portals.
- `src/lib/session.tsx` — in-browser demo portal session context.
- `src/lib/supabase.ts` — Supabase client initialization.
- `src/lib/types.ts` — shared TypeScript domain types.
- `src/lib/constants.ts` — application option lists and display helpers.
- `supabase/migrations/` — database schema, policies, indexes, and seeded demo data.
- `package.json` — npm scripts and dependencies.
- `vite.config.ts` — Vite configuration.
- `tailwind.config.js` — Tailwind CSS configuration.
- `eslint.config.js` — ESLint configuration.

## How to Run Locally

1. Install Node.js and npm.
2. Clone the repository:

```bash
git clone https://github.com/samara2006-git/RESQNET.git
cd RESQNET
```

3. Install dependencies:

```bash
npm install
```

4. Create a `.env` file in the project root and provide the environment variables listed below.
5. Start the Vite development server:

```bash
npm run dev
```

6. Open the local URL printed by Vite.

Available package scripts:

- `npm run dev` — start the development server.
- `npm run build` — create a production build.
- `npm run lint` — run ESLint across the project.
- `npm run preview` — preview the production build locally.
- `npm run typecheck` — run the TypeScript compiler without emitting files.

## Environment Variables

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## Live Demo

[https://resqnet-six.vercel.app](https://resqnet-six.vercel.app)

## Future Improvements

- Add authenticated Supabase accounts and strict role-based database policies instead of demo identities.
- Replace the fixed road graph and coordinate estimates with real navigation or routing APIs and live geospatial data.
- Add image storage through Supabase Storage instead of storing uploaded image data URLs in report records.
- Add push notifications or SMS alerts for new assignments and critical incidents.
- Expand capacity and resource management with full assignment, restocking, and audit workflows.
