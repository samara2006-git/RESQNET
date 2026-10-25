/*
# RESQNET Seed Data

Populates initial operational data for the disaster response platform:
- 3 Rescue Teams (R1, R2, R3) with different locations and statuses
- 3 Shelters with varied capacity utilization
- 3 Hospitals with bed and ICU capacity
- 8 Resource types (ambulances, boats, food, water, etc.)
- 1 Active disaster state (Flood)
All coordinates are centered around Delhi for demo purposes.
*/

-- Rescue Teams (idempotent: only insert if not already present)
INSERT INTO rescue_teams (team_code, name, latitude, longitude, status, equipment)
SELECT 'R1', 'Rescue Team R1', 28.6139, 77.2090, 'Available', ARRAY['Boat','Medical Kit','Rope','Life Jacket']
WHERE NOT EXISTS (SELECT 1 FROM rescue_teams WHERE team_code = 'R1');

INSERT INTO rescue_teams (team_code, name, latitude, longitude, status, equipment)
SELECT 'R2', 'Rescue Team R2', 28.6300, 77.2200, 'Available', ARRAY['Medical Kit','Stretcher','Rope']
WHERE NOT EXISTS (SELECT 1 FROM rescue_teams WHERE team_code = 'R2');

INSERT INTO rescue_teams (team_code, name, latitude, longitude, status, equipment)
SELECT 'R3', 'Rescue Team R3', 28.5900, 77.1800, 'Available', ARRAY['Boat','Medical Kit','Life Jacket','Rescue Cutter']
WHERE NOT EXISTS (SELECT 1 FROM rescue_teams WHERE team_code = 'R3');

-- Shelters
INSERT INTO shelters (name, latitude, longitude, capacity, occupied, status)
SELECT 'Shelter A - Community Center', 28.6200, 77.2000, 500, 420, 'Available'
WHERE NOT EXISTS (SELECT 1 FROM shelters WHERE name = 'Shelter A - Community Center');

INSERT INTO shelters (name, latitude, longitude, capacity, occupied, status)
SELECT 'Shelter B - School Hall', 28.6400, 77.2300, 300, 100, 'Available'
WHERE NOT EXISTS (SELECT 1 FROM shelters WHERE name = 'Shelter B - School Hall');

INSERT INTO shelters (name, latitude, longitude, capacity, occupied, status)
SELECT 'Shelter C - Sports Complex', 28.5800, 77.1700, 800, 350, 'Available'
WHERE NOT EXISTS (SELECT 1 FROM shelters WHERE name = 'Shelter C - Sports Complex');

-- Hospitals
INSERT INTO hospitals (name, latitude, longitude, total_beds, occupied_beds, icu_available, emergency_status)
SELECT 'City General Hospital', 28.6350, 77.2250, 250, 220, 4, 'Available'
WHERE NOT EXISTS (SELECT 1 FROM hospitals WHERE name = 'City General Hospital');

INSERT INTO hospitals (name, latitude, longitude, total_beds, occupied_beds, icu_available, emergency_status)
SELECT 'St. Mary Medical Center', 28.5950, 77.1850, 180, 90, 8, 'Available'
WHERE NOT EXISTS (SELECT 1 FROM hospitals WHERE name = 'St. Mary Medical Center');

INSERT INTO hospitals (name, latitude, longitude, total_beds, occupied_beds, icu_available, emergency_status)
SELECT 'District Hospital North', 28.6500, 77.2500, 150, 60, 6, 'Available'
WHERE NOT EXISTS (SELECT 1 FROM hospitals WHERE name = 'District Hospital North');

-- Resources
INSERT INTO resources (resource_type, total, available, assigned, unavailable, location)
SELECT 'Ambulances', 12, 5, 4, 3, 'Central Depot'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE resource_type = 'Ambulances');

INSERT INTO resources (resource_type, total, available, assigned, unavailable, location)
SELECT 'Boats', 8, 3, 3, 2, 'Riverside Base'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE resource_type = 'Boats');

INSERT INTO resources (resource_type, total, available, assigned, unavailable, location)
SELECT 'Rescue Equipment', 20, 12, 5, 3, 'Central Depot'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE resource_type = 'Rescue Equipment');

INSERT INTO resources (resource_type, total, available, assigned, unavailable, location)
SELECT 'Food Packets', 5000, 3200, 1000, 800, 'Warehouse A'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE resource_type = 'Food Packets');

INSERT INTO resources (resource_type, total, available, assigned, unavailable, location)
SELECT 'Water Bottles', 8000, 5000, 2000, 1000, 'Warehouse A'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE resource_type = 'Water Bottles');

INSERT INTO resources (resource_type, total, available, assigned, unavailable, location)
SELECT 'Medicines', 2000, 1200, 500, 300, 'Medical Store'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE resource_type = 'Medicines');

INSERT INTO resources (resource_type, total, available, assigned, unavailable, location)
SELECT 'Emergency Vehicles', 15, 6, 5, 4, 'Central Depot'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE resource_type = 'Emergency Vehicles');

INSERT INTO resources (resource_type, total, available, assigned, unavailable, location)
SELECT 'Life Jackets', 200, 80, 60, 60, 'Riverside Base'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE resource_type = 'Life Jackets');

-- Disaster State
INSERT INTO disaster_state (disaster_type, severity, status, summary)
SELECT 'Flood', 'High', 'Active', 'Severe flooding across low-lying areas. Multiple zones affected. Rescue operations in progress.'
WHERE NOT EXISTS (SELECT 1 FROM disaster_state WHERE status = 'Active');
