-- NetraGraph PostgreSQL Relational Schema (Synthetic / Law-Enforcement Intelligence)

CREATE TABLE IF NOT EXISTS sources (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    connector_type VARCHAR(48) NOT NULL,
    reliability_grade CHAR(1) CHECK (reliability_grade IN ('A','B','C','D')) NOT NULL,
    legal_authorization TEXT NOT NULL,
    retention_days INT NOT NULL DEFAULT 365,
    last_sync TIMESTAMPTZ,
    record_count INT DEFAULT 0,
    validation_pass_rate NUMERIC(5,2) DEFAULT 100.00
);

CREATE TABLE IF NOT EXISTS organizations (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(180) NOT NULL UNIQUE,
    primary_region VARCHAR(100),
    threat_tier VARCHAR(32)
);

CREATE TABLE IF NOT EXISTS locations (
    id VARCHAR(32) PRIMARY KEY,
    district VARCHAR(100) NOT NULL,
    area VARCHAR(120) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS persons (
    id VARCHAR(32) PRIMARY KEY,
    full_name VARCHAR(160) NOT NULL,
    age INT,
    gender VARCHAR(24),
    address TEXT,
    district VARCHAR(100),
    gov_id_ref VARCHAR(64),
    arrest_bail_status VARCHAR(48),
    organization_id VARCHAR(32) REFERENCES organizations(id),
    risk_score INT CHECK (risk_score BETWEEN 0 AND 100),
    source_id VARCHAR(32) REFERENCES sources(id),
    date_collected DATE NOT NULL,
    reliability_grade CHAR(1) CHECK (reliability_grade IN ('A','B','C','D')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS aliases (
    id SERIAL PRIMARY KEY,
    person_id VARCHAR(32) REFERENCES persons(id) ON DELETE CASCADE,
    alias_name VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS phones (
    id SERIAL PRIMARY KEY,
    person_id VARCHAR(32) REFERENCES persons(id) ON DELETE CASCADE,
    phone_e164 VARCHAR(24) NOT NULL,
    imei VARCHAR(32),
    imsi VARCHAR(32)
);

CREATE TABLE IF NOT EXISTS vehicles (
    id SERIAL PRIMARY KEY,
    person_id VARCHAR(32) REFERENCES persons(id) ON DELETE CASCADE,
    registration_no VARCHAR(32) NOT NULL,
    district VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS accounts (
    id VARCHAR(48) PRIMARY KEY,
    person_id VARCHAR(32) REFERENCES persons(id) ON DELETE CASCADE,
    bank_name VARCHAR(120),
    is_dormant BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS officers (
    id VARCHAR(32) PRIMARY KEY,
    full_name VARCHAR(160) NOT NULL,
    badge_no VARCHAR(32) UNIQUE NOT NULL,
    rank VARCHAR(48) NOT NULL,
    unit VARCHAR(120),
    years_of_service INT,
    specializations TEXT[],
    languages TEXT[],
    region_familiarity TEXT[],
    cases_handled INT,
    closure_rate NUMERIC(4,2),
    conviction_rate NUMERIC(4,2),
    avg_days_to_close INT,
    current_workload INT,
    max_capacity INT,
    availability VARCHAR(32)
);

CREATE TABLE IF NOT EXISTS cases (
    id VARCHAR(32) PRIMARY KEY,
    fir_number VARCHAR(48) UNIQUE NOT NULL,
    title VARCHAR(240) NOT NULL,
    crime_type VARCHAR(100) NOT NULL,
    mo_signature TEXT,
    location_id VARCHAR(32) REFERENCES locations(id),
    status VARCHAR(48) NOT NULL,
    severity VARCHAR(24) NOT NULL,
    assigned_officer_id VARCHAR(32) REFERENCES officers(id),
    incident_date DATE NOT NULL,
    reported_date DATE NOT NULL,
    source_id VARCHAR(32) REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS firs (
    id VARCHAR(32) PRIMARY KEY,
    case_id VARCHAR(32) REFERENCES cases(id) ON DELETE CASCADE,
    fir_number VARCHAR(48) NOT NULL,
    summary_text TEXT NOT NULL,
    weapon_used VARCHAR(80),
    vehicle_involved VARCHAR(32),
    reliability_grade CHAR(1) CHECK (reliability_grade IN ('A','B','C','D'))
);

CREATE TABLE IF NOT EXISTS victims (
    id VARCHAR(32) PRIMARY KEY,
    display_code VARCHAR(32) UNIQUE NOT NULL,
    full_name_enc TEXT NOT NULL,
    age INT,
    gender VARCHAR(24),
    occupation VARCHAR(100),
    phone_enc TEXT,
    address_enc TEXT,
    case_id VARCHAR(32) REFERENCES cases(id),
    loss_amount_inr BIGINT DEFAULT 0,
    injury_severity VARCHAR(32),
    relation_to_accused VARCHAR(48),
    repeat_victim BOOLEAN DEFAULT FALSE,
    protection_status VARCHAR(48),
    source_id VARCHAR(32) REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS alerts (
    id VARCHAR(32) PRIMARY KEY,
    title VARCHAR(240) NOT NULL,
    category VARCHAR(48) NOT NULL,
    severity VARCHAR(24) NOT NULL,
    score INT NOT NULL,
    rule_or_model TEXT NOT NULL,
    explanation TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'New',
    assigned_officer_id VARCHAR(32) REFERENCES officers(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    occurred_at TIMESTAMPTZ DEFAULT NOW(),
    actor_email VARCHAR(160) NOT NULL,
    actor_role VARCHAR(48) NOT NULL,
    action VARCHAR(32) NOT NULL,
    resource_type VARCHAR(64) NOT NULL,
    resource_id VARCHAR(64) NOT NULL,
    detail TEXT NOT NULL,
    entry_hash CHAR(64) NOT NULL,
    prev_hash CHAR(64) NOT NULL
);
