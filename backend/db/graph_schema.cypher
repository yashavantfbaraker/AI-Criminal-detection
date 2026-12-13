// NetraGraph Neo4j Property Graph Schema & Constraints

CREATE CONSTRAINT person_id IF NOT EXISTS FOR (p:Person) REQUIRE p.id IS UNIQUE;
CREATE CONSTRAINT phone_num IF NOT EXISTS FOR (ph:Phone) REQUIRE ph.number IS UNIQUE;
CREATE CONSTRAINT vehicle_reg IF NOT EXISTS FOR (v:Vehicle) REQUIRE v.plate IS UNIQUE;
CREATE CONSTRAINT account_id IF NOT EXISTS FOR (a:Account) REQUIRE a.account_no IS UNIQUE;
CREATE CONSTRAINT org_name IF NOT EXISTS FOR (o:Organization) REQUIRE o.name IS UNIQUE;
CREATE CONSTRAINT location_id IF NOT EXISTS FOR (l:Location) REQUIRE l.id IS UNIQUE;
CREATE CONSTRAINT event_id IF NOT EXISTS FOR (e:Event) REQUIRE e.id IS UNIQUE;

// Edge Relationships:
// (:Person)-[:CALLED {count, total_duration_sec, latest_ts, source, reliability}]->(:Person)
// (:Person)-[:TRANSFERRED_MONEY {amount_inr, channel, ts, source, reliability}]->(:Person)
// (:Person)-[:CO_ACCUSED {case_id, fir_number, date}]->(:Event)
// (:Person)-[:OWNS {since, source}]->(:Phone|:Vehicle|:Account)
// (:Person|:Vehicle|:Event)-[:SEEN_AT {ts, cell_tower_id}]->(:Location)
// (:Person)-[:FAMILY {relation}]->(:Person)
// (:Person)-[:ASSOCIATE {weight, gang}]->(:Person|:Organization)
