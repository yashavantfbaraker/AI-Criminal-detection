# NetraGraph – AI Criminal Network Analysis System

NetraGraph is a production-style, law-enforcement investigative intelligence and criminal network analysis command center built exclusively on deterministic synthetic data (500 persons, 120 victims, 50 FIRs, 5,000 CDR rows, 2,000 financial transactions, and 40 officers).

## Folder Structure

```
├── server.ts                          # Express + Vite runtime server (scrypt/JWT RBAC, APIs, SHA-256 audit chain)
├── server/
│   ├── seedData.ts                    # Deterministic synthetic dataset generator
│   └── analytics.ts                   # Graph centrality, disruption sim, pattern detection, officer match, NLP
├── src/
│   ├── App.tsx                        # React Router routes for all 20+ modules
│   ├── context/AuthContext.tsx        # In-memory JWT & RBAC role switcher
│   ├── components/
│   │   ├── Layout.tsx                 # Sidebar command navigation & top bar
│   │   └── ui/Primitives.tsx          # Dark command-center UI primitives + TanStack DataTable
│   ├── pages/
│   │   ├── LoginPage.tsx              # First-run admin claim + 2FA OTP login
│   │   ├── ForgotPasswordPage.tsx     # Passcode reset ticket
│   │   ├── DashboardPage.tsx          # KPIs, trends, Leaflet hotspot map, top risk & audit feed
│   │   ├── NetworkGraphPage.tsx       # Interactive Cytoscape.js graph, shortest path, PNG/PDF export
│   │   ├── InfluencersPage.tsx        # Degree/Betweenness/Closeness/PageRank + Disruption Simulation
│   │   ├── PatternsPage.tsx           # Rule + ML outlier alerts with self-explanation & feedback
│   │   ├── EntityExtractionPage.tsx   # NLP text highlight, editable entities & graph commit
│   │   ├── CriminalsPage.tsx          # 500-person table + 9-tab profile + risk/MO/geo/time patterns
│   │   ├── VictimsPage.tsx            # Role-masked victim registry + repeat victim analytics
│   │   ├── CasesPage.tsx              # 50 FIR dossiers, workflow, evidence, tasks, notes
│   │   ├── OfficersPage.tsx           # 40-officer directory, Top-5 recommender, team builder, radar chart
│   │   ├── DomainAnalyticsPages.tsx   # Map & Hotspots, Timeline, Financial Sankey, CDR Forensics
│   │   ├── IngestionReportsSearchPages.tsx # Data Sources pipeline, Merge/Split, PDF Reports, Search, Alerts
│   │   └── AdminGovernancePages.tsx   # Admin, Audit Logs, Profile, DPDP Privacy/Ethics, Docs, 404
│   └── types/domain.ts                # Shared TypeScript interfaces
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt               # FastAPI, Neo4j, NetworkX, scikit-learn, spaCy, Celery, Redis
│   ├── seed.py                        # Standalone Python synthetic data generator
│   ├── app/
│   │   ├── main.py                    # FastAPI microservice (NetworkX + IsolationForest/DBSCAN)
│   │   └── worker.py                  # Celery async ingestion & graph worker
│   └── db/
│       ├── schema.sql                 # PostgreSQL relational schema
│       └── graph_schema.cypher        # Neo4j constraints & relationship schema
└── docker-compose.yml                 # Multi-service orchestration (Postgres, Neo4j, Redis, FastAPI, Celery, Web)
```

## Quick Start (Live Web Command Center)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the full-stack Vite + Express command center on port `3000`:
   ```bash
   npm run dev
   ```
3. On first visit, initialize the Command Administrator passcode on the login screen (stored in memory using `scrypt`), sign in with 2FA verification, and use the header Role Switcher (`Admin`, `Senior Officer`, `Investigator`, `Analyst`, `Viewer`) to verify RBAC permissions and victim PII masking.

## Running the Python + Docker Stack

1. Copy `.env.example` to `.env` and set strong local credentials.
2. Start PostgreSQL, Neo4j, Redis, FastAPI, Celery, and Web:
   ```bash
   docker compose up --build
   ```
3. Optionally generate standalone synthetic seed JSON:
   ```bash
   python backend/seed.py --out backend/seed_output.json
   ```

## Verification & Test Plan

1. **Authentication & RBAC**:
   - Initialize admin passcode, complete 2FA verification, verify unauthenticated `/api/*` calls return `401`.
   - Switch to `Viewer` role and verify victim names, phones, and addresses are masked on `/victims` and `/api/victims` mutations return `403`.
   - Switch to `Investigator` / `Senior Officer` and execute `Request Audited Unmask`; verify `UNMASK` entry appears in Admin SHA-256 Audit Ledger.
2. **Network Graph & Disruption**:
   - Open `/graph`, toggle node/edge filters, move the timeline slider, compute shortest path (`PER-0001` → `PER-0016`), and export PNG/PDF.
   - Open `/influencers`, select top Kingpin/Broker nodes, and verify component fragmentation metrics update dynamically.
3. **NLP & Ingestion Pipeline**:
   - Open `/nlp-studio`, extract entities from FIR text, verify fuzzy registry matching, and commit nodes to graph.
   - Open `/sources`, run ingestion batch, and resolve a duplicate candidate (`Merge` / `Keep Split`).
4. **Officer Recommendation & Compliance**:
   - Open `/officers`, select any FIR case, inspect the 6-factor match explanation and 3-member task team, assign an officer, and confirm the fairness notice is visible.
