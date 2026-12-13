export type UserRole = 'Admin' | 'Senior Officer' | 'Investigator' | 'Analyst' | 'Viewer';

export type ReliabilityGrade = 'A' | 'B' | 'C' | 'D';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  badgeNo: string;
  role: UserRole;
  unit: string;
  rank: string;
}

export interface RiskFactor {
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface CriminalPattern {
  historyTrend: { year: number; count: number; maxSeverity: number }[];
  escalationDetected: boolean;
  escalationSummary: string;
  repeatOffenseFrequencyDays: number | null;
  crimeTypeSwitching: string[];
  moClusters: { clusterName: string; similarity: number; linkedCaseIds: string[]; method: string }[];
  geographicPattern: {
    primaryAreas: string[];
    travelRadiusKm: number;
    hotspots: { area: string; lat: number; lng: number; count: number }[];
  };
  timePattern: {
    peakWindow: 'Day (06-18)' | 'Evening (18-23)' | 'Late Night (23-05)';
    weekdayVsWeekend: string;
    festivalSpike: boolean;
  };
  associatePattern: {
    repeatCoAccusedCount: number;
    gangName: string;
    bailSuretyLinks: string[];
  };
}

export interface PersonRecord {
  id: string;
  name: string;
  aliases: string[];
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  address: string;
  district: string;
  lat: number;
  lng: number;
  phones: string[];
  vehicles: string[];
  govId: string;
  bankAccounts: string[];
  crimeTypes: string[];
  pastCasesCount: number;
  linkedCaseIds: string[];
  arrestBailStatus: 'In Custody' | 'On Bail' | 'Wanted / Absconding' | 'Chargesheeted' | 'Acquitted' | 'Suspect';
  gangOrganization: string;
  riskScore: number;
  riskFactors: RiskFactor[];
  pattern: CriminalPattern;
  sourceName: string;
  dateCollected: string;
  reliabilityGrade: ReliabilityGrade;
  notes: string;
}

export interface VictimRecord {
  id: string;
  displayCode: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  occupation: string;
  phone: string;
  address: string;
  govId: string;
  district: string;
  lat: number;
  lng: number;
  caseId: string;
  firNumber: string;
  crimeType: string;
  incidentDate: string;
  incidentPlace: string;
  lossAmountINR: number;
  injurySeverity: 'None' | 'Minor' | 'Moderate' | 'Severe' | 'Fatal';
  relationToAccused: 'Stranger' | 'Acquaintance' | 'Employer/Employee' | 'Family' | 'Business Partner' | 'Online Contact';
  linkedAccusedIds: string[];
  repeatVictim: boolean;
  priorIncidentsCount: number;
  protectionStatus: 'Standard' | 'Witness Protection' | 'Police Escort' | 'Relocated';
  followUpNotes: string;
  targetingProfile: string;
  sourceName: string;
  dateCollected: string;
  reliabilityGrade: ReliabilityGrade;
  masked?: boolean;
}

export type CaseStatus = 'Open' | 'Under Investigation' | 'Chargesheeted' | 'Closed';

export interface CaseRecord {
  id: string;
  firNumber: string;
  title: string;
  crimeType: string;
  specializationNeeded: string;
  moSignature: string;
  weaponUsed: string;
  vehicleInvolved: string;
  district: string;
  locationName: string;
  lat: number;
  lng: number;
  reportedDate: string;
  incidentDate: string;
  status: CaseStatus;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  languageRequired: string;
  firSummary: string;
  accusedIds: string[];
  victimIds: string[];
  linkedCaseIds: string[];
  assignedOfficerId: string | null;
  assignedTeam: { role: string; officerId: string; name: string }[];
  evidence: {
    id: string;
    type: string;
    description: string;
    sourceName: string;
    reliabilityGrade: ReliabilityGrade;
    collectedAt: string;
  }[];
  tasks: { id: string; title: string; assignee: string; done: boolean; dueDate: string }[];
  notes: { id: string; author: string; timestamp: string; text: string }[];
  sourceName: string;
  dateCollected: string;
  reliabilityGrade: ReliabilityGrade;
}

export interface CdrRecord {
  id: string;
  callerPhone: string;
  receiverPhone: string;
  callerPersonId: string | null;
  receiverPersonId: string | null;
  timestamp: string;
  durationSec: number;
  cellTowerId: string;
  towerArea: string;
  towerLat: number;
  towerLng: number;
  imei: string;
  imsi: string;
  callType: 'Voice' | 'SMS' | 'Data';
  anomalyTag?: string;
}

export interface TransactionRecord {
  id: string;
  fromAccount: string;
  toAccount: string;
  fromPersonId: string | null;
  toPersonId: string | null;
  amountINR: number;
  timestamp: string;
  channel: 'UPI' | 'NEFT' | 'RTGS' | 'IMPS' | 'Cash' | 'Crypto';
  bankName: string;
  location: string;
  flagReason?: string;
}

export interface OfficerRecord {
  id: string;
  name: string;
  badgeNo: string;
  rank: 'Inspector' | 'Sub-Inspector' | 'ACP' | 'DCP' | 'DSP' | 'Senior Analyst';
  unit: string;
  yearsOfService: number;
  specializations: string[];
  languages: string[];
  regionFamiliarity: string[];
  casesHandled: number;
  closureRate: number;
  convictionRate: number;
  avgDaysToClose: number;
  currentWorkload: number;
  maxCapacity: number;
  certifications: string[];
  awards: string[];
  availability: 'Available' | 'Field Ops' | 'Court Duty' | 'On Leave';
  caseTypeStrengths: { category: string; score: number }[];
}

export type GraphNodeType =
  | 'person'
  | 'phone'
  | 'vehicle'
  | 'account'
  | 'location'
  | 'organization'
  | 'event';

export type GraphEdgeType =
  | 'called'
  | 'transferred_money'
  | 'co_accused'
  | 'owns'
  | 'seen_at'
  | 'family'
  | 'associate';

export interface GraphNode {
  id: string;
  label: string;
  type: GraphNodeType;
  community: number;
  influenceScore: number;
  riskScore: number;
  roleLabel?: 'Kingpin' | 'Broker' | 'Financier' | 'Courier' | 'Peripheral';
  sourceName: string;
  reliabilityGrade: ReliabilityGrade;
  meta: Record<string, string | number | boolean>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: GraphEdgeType;
  weight: number;
  timestamp: string;
  label: string;
  sourceName: string;
  reliabilityGrade: ReliabilityGrade;
}

export interface InfluencerMetric {
  personId: string;
  name: string;
  gang: string;
  community: number;
  degree: number;
  betweenness: number;
  closeness: number;
  pageRank: number;
  compositeScore: number;
  roleLabel: 'Kingpin' | 'Broker' | 'Financier' | 'Courier' | 'Peripheral';
  explanation: string;
  keyConnections: string[];
}

export type AlertCategory = 'Financial' | 'Communication' | 'Behavioral/Network' | 'Case-Based' | 'ML Outlier';
export type AlertStatus = 'New' | 'Reviewing' | 'Confirmed' | 'False positive';

export interface SuspiciousAlert {
  id: string;
  title: string;
  category: AlertCategory;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  score: number;
  ruleOrModel: string;
  explanation: string;
  supportingRecords: { type: string; id: string; summary: string }[];
  recommendedNextStep: string;
  status: AlertStatus;
  assignedOfficerId: string | null;
  createdAt: string;
  entityIds: string[];
  district: string;
  feedbackNote?: string;
}

export interface DataSourceRecord {
  id: string;
  name: string;
  connectorType: 'PDF/OCR' | 'CSV/Excel' | 'Database' | 'REST API' | 'Social Media' | 'Text Intel';
  status: 'Active' | 'Syncing' | 'Attention Needed';
  lastSync: string;
  recordCount: number;
  parsingErrors: number;
  validationPassRate: number;
  reliabilityGrade: ReliabilityGrade;
  legalAuthorization: string;
  retentionDays: number;
  pipelineSteps: { step: string; status: 'Completed' | 'Running' | 'Queued'; detail: string }[];
}

export interface DuplicateCandidate {
  id: string;
  primaryPersonId: string;
  primaryName: string;
  candidateName: string;
  candidatePhone: string;
  candidateSource: string;
  fuzzyScore: number;
  phoneticMatch: boolean;
  embeddingScore: number;
  combinedConfidence: number;
  status: 'Pending Review' | 'Merged' | 'Split / Distinct';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorEmail: string;
  actorRole: UserRole;
  action: 'VIEW' | 'CREATE' | 'UPDATE' | 'DELETE' | 'EXPORT' | 'UNMASK' | 'ASSIGN' | 'AUTH' | 'INGEST' | 'FEEDBACK';
  resourceType: string;
  resourceId: string;
  detail: string;
  hash: string;
  prevHash: string;
}

export interface ExtractedEntity {
  id: string;
  text: string;
  label: 'PERSON' | 'PHONE' | 'VEHICLE' | 'LOCATION' | 'ORG' | 'ACCOUNT' | 'WEAPON' | 'DATE';
  start: number;
  end: number;
  confidence: number;
  matchedPersonId?: string;
  matchedName?: string;
}

export interface OfficerRecommendation {
  officer: OfficerRecord;
  matchPercentage: number;
  factors: {
    specialization: number;
    moHistory: number;
    region: number;
    language: number;
    workload: number;
    availabilitySeniority: number;
  };
  explanation: string;
}

export interface DashboardSummary {
  kpis: {
    openCases: number;
    activeAlerts: number;
    networksFound: number;
    recordsIngested: number;
  };
  crimeTrends: { month: string; cyberFraud: number; narcotics: number; extortion: number; trafficking: number }[];
  topRiskPersons: PersonRecord[];
  latestAlerts: SuspiciousAlert[];
  recentAudit: AuditLogEntry[];
  hotspots: { district: string; lat: number; lng: number; incidents: number; highRiskCount: number }[];
}
