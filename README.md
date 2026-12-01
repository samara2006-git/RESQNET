# RESQNET

**Intelligent Disaster Response & Relief Coordination**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-resqnet--six.vercel.app-blue)](https://resqnet-six.vercel.app)

RESQNET is a web platform that brings citizens, rescue teams and government authorities onto one shared screen during a disaster, so emergencies can be reported, prioritized, assigned and tracked quickly.

## Problem

During a disaster, reports from citizens and field teams arrive separately, while decisions about rescue assignments, shelters, hospitals, road conditions and resources must be made together and fast. RESQNET provides one operational interface to report emergencies, track the response, assign rescue teams, monitor capacity and update routes as conditions change.

## Who Uses It

| Role | What they can do |
|---|---|
| **Citizen** | Send a one-click SOS or a detailed report, share location, track incidents, post updates, and edit or remove a report before a team is assigned |
| **Rescue Team** | View assigned incidents, follow response plans, update status and location, report road conditions and send field updates |
| **Government Authority** | Monitor all incidents and facilities, assign teams manually or with AI assistance, manage capacity, review response plans and run demo simulations |

The app uses demo identities and needs no account registration. Rescue team members choose a pre-loaded team after entering the Rescue Team portal.

## Key Features

**Reporting**
- One-click SOS that captures the browser location when available
- Detailed reports: emergency type, people affected, children, elderly, injuries, medical condition, message, location and image upload
- Missing-person reports linked to an SOS incident
- Edit or cancel a report until a team is assigned or the case is resolved
- Live incident timelines showing updates from citizens, teams, authorities and the AI engine

**Decision support**
- Priority scoring based on emergency type, medical state, people affected, vulnerable individuals, injuries, urgency and waiting time
- Automatic assignment of the nearest available rescue team, or manual assignment with instructions
- Response-plan and route generation with an explanation
- Automatic route re-planning when a road is reported blocked or unsafe
- AI recommendations for rescue teams, hospitals and shelter allocation, with a decision explanation

**Situational awareness**
- Interactive Leaflet map of incidents, teams, shelters, hospitals, missing persons and road conditions
- Road-condition reports (clear, damaged, flooded, unsafe, blocked)
- Shelter capacity, hospital bed and ICU availability, and emergency resource inventory
- Government command center summarizing incidents, priorities, teams, capacity, blocked roads and affected people
- Real-time updates through Supabase subscriptions
- Notifications and a timestamped system-event audit log
- Demo simulation controls for critical SOS cases, road blockages, missing-person reports and capacity changes

## How It Works

1. A user picks Citizen, Rescue Team or Government Authority on the portal selector. The role is kept in an in-browser demo session.
2. A citizen submits an SOS or detailed report. The app calculates its priority and saves it to `sos_reports`, with an initial timeline entry, a system event and an authority notification.
3. The app tries to assign the nearest available rescue team. On success it creates an assignment, updates the SOS and team status, generates a response route and sends notifications.
4. Rescue teams update status and location, send field updates and report road conditions.
5. Authorities monitor shared data, assign teams, update shelter and hospital capacity, review AI decisions and close completed incidents.
6. Realtime subscriptions refresh every portal automatically. When a blocking road is reported, active routes are checked and affected plans get alternative routes.

## Database

Schema: `supabase/migrations/20260919030248_resqnet_schema.sql`. Seed data: `supabase/migrations/20260919030313_resqnet_seed.sql`. Tables use Row-Level Security with open policies, because this version uses demo identities instead of user accounts.

| Table | Purpose |
|---|---|
| `sos_reports` | Incident records: location, people affected, medical condition, priority, status, assigned team |
| `sos_updates` | Timeline of creation, status changes, updates, assignments and re-planning |
| `missing_person_reports` | Missing or found person details linked to an SOS |
| `road_reports` | Road name, location, condition, description, reporter, confidence |
| `rescue_teams` | Team name, location, status, equipment |
| `rescue_team_assignments` | Links a team to an SOS, with status and instructions |
| `shelters` | Shelter location, capacity, occupied and available places |
| `hospitals` | Location, beds, ICU and emergency capacity |
| `resources` | Inventory totals, available, assigned and unavailable counts |
| `response_plans` | Generated routes and destinations for assigned incidents |
| `disaster_state` | Current disaster type, severity, status, boundary and summary |
| `notifications` | Per-user messages for incidents, assignments and road reports |
| `system_events` | Audit log of submissions, assignments, re-planning and AI decisions |

## Tech Stack

React 18, TypeScript, Vite 5, Tailwind CSS 3, Supabase (client and Postgres), Leaflet and React Leaflet, Recharts, Lucide React, ESLint

## Project Structure

```
src/
  App.tsx                      portal routing and session provider
  main.tsx                     application entry point
  index.css                    global Tailwind and app styles
  components/                  layout, UI controls, portal selector, Leaflet map
  portals/
    CitizenPortal.tsx          reporting, incident details, response tracking
    RescueTeamPortal.tsx       assignments, field actions, status, road reports
    GovernmentPortal.tsx       command center, map, incidents, capacity, AI decisions, simulation
  lib/
    actions.ts                 Supabase write operations and workflows
    aiEngine.ts                priority scoring, recommendations, routing, re-planning
    hooks.ts                   realtime Supabase data hooks
    session.tsx                demo portal session context
    supabase.ts                Supabase client setup
    types.ts                   shared TypeScript types
    constants.ts               option lists and display helpers
supabase/migrations/           schema, policies, indexes, seed data
```

## Run Locally

```bash
git clone https://github.com/samara2006-git/RESQNET.git
cd RESQNET
npm install
```

Create a `.env` file in the project root:

```
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Then start the app:

```bash
npm run dev
```

| Script | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run lint` | Run ESLint |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | Type-check without emitting files |

## Live Demo

https://resqnet-six.vercel.app

## Future Improvements

- Authenticated Supabase accounts with strict role-based database policies instead of demo identities
- Real navigation or routing APIs and live geospatial data in place of the fixed road graph
- Supabase Storage for images instead of storing image data URLs in report records
- Push or SMS alerts for new assignments and critical incidents
- Fuller capacity and resource management with assignment, restocking and audit workflows

## Team

- samara2006-git
- Yanduru Swathi (github.com/yanduruswathi)
