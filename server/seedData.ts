import type {
  CaseRecord,
  CdrRecord,
  DataSourceRecord,
  DuplicateCandidate,
  OfficerRecord,
  PersonRecord,
  ReliabilityGrade,
  RiskFactor,
  TransactionRecord,
  VictimRecord,
} from '../src/types/domain.ts';

// Deterministic PRNG (Mulberry32) for reproducible synthetic records
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DISTRICTS = [
  { name: 'Mumbai Metro', lat: 19.076, lng: 72.8777, state: 'MH', areas: ['Andheri West', 'Bandra Kurla', 'Dadar East', 'Colaba', 'Kurla'] },
  { name: 'Pune Urban', lat: 18.5204, lng: 73.8567, state: 'MH', areas: ['Shivajinagar', 'Hinjewadi', 'Kothrud', 'Hadapsar', 'Koregaon Park'] },
  { name: 'Thane Corridor', lat: 19.2183, lng: 72.9781, state: 'MH', areas: ['Ghodbunder', 'Bhiwandi', 'Vashi', 'Kalyan West', 'Mumbra'] },
  { name: 'Bengaluru South', lat: 12.9716, lng: 77.5946, state: 'KA', areas: ['Koramangala', 'Whitefield', 'Electronic City', 'Indiranagar', 'Yelahanka'] },
  { name: 'Hyderabad Central', lat: 17.385, lng: 78.4867, state: 'TG', areas: ['Madhapur', 'Banjara Hills', 'Secunderabad', 'Gachibowli', 'Kukatpally'] },
  { name: 'Delhi NCR', lat: 28.6139, lng: 77.209, state: 'DL', areas: ['Connaught Place', 'Dwarka', 'Rohini', 'Saket', 'Karol Bagh'] },
  { name: 'Ahmedabad West', lat: 23.0225, lng: 72.5714, state: 'GJ', areas: ['Navrangpura', 'Satellite', 'SG Highway', 'Maninagar', 'Naroda'] },
  { name: 'Nagpur Junction', lat: 21.1458, lng: 79.0882, state: 'MH', areas: ['Sitabuldi', 'Dharampeth', 'MIHAN', 'Sadar', 'Hingna'] },
];

const FIRST_NAMES = [
  'Vikram', 'Arjun', 'Rohan', 'Karan', 'Siddharth', 'Manoj', 'Deepak', 'Rajesh', 'Suresh', 'Nikhil',
  'Prashant', 'Gaurav', 'Tarun', 'Vivek', 'Harish', 'Imran', 'Salim', 'Farhan', 'Zaid', 'Rizwan',
  'Meera', 'Priya', 'Ananya', 'Kavita', 'Sunita', 'Neha', 'Ritu', 'Pooja', 'Shalini', 'Asha',
  'Dinesh', 'Mahesh', 'Ramesh', 'Ashok', 'Sanjay', 'Naveen', 'Pankaj', 'Yash', 'Varun', 'Kunal',
];

const LAST_NAMES = [
  'Deshmukh', 'Kulkarni', 'Sharma', 'Verma', 'Patel', 'Nair', 'Reddy', 'Rao', 'Khan', 'Shaikh',
  'Chauhan', 'Joshi', 'Mehta', 'Bhatia', 'Kapoor', 'Malhotra', 'Yadav', 'Tiwari', 'Gowda', 'Menon',
  'Sawant', 'Pawar', 'Jadhav', 'Bansal', 'Saxena', 'Qureshi', 'Ansari', 'Gill', 'Bhatt', 'Kamble',
];

const GANGS = [
  'Western Corridor Cyber Syndicate',
  'Deccan Mule Clearing Ring',
  'Konkan Coastal Logistics Cartel',
  'Metro Transit Narcotics Cell',
  'Vindhya Hawala & Extortion Group',
  'Independent / Unaffiliated',
];

const CRIME_TYPES = [
  'Cyber Financial Fraud',
  'Mule Account Laundering',
  'Narcotics Distribution',
  'Organized Extortion',
  'SIM-Box Telecom Fraud',
  'Human / Labor Trafficking',
  'Cargo & Vehicle Hijacking',
  'Identity Forgery',
];

const MO_SIGNATURES = [
  'Fake job-portal advance-fee phishing via mule UPI accounts',
  'Late-night highway cargo diversion with cloned license plates',
  'Encrypted VoIP call-center spoofing targeting senior citizens',
  'Cross-district synthetic narcotics courier via parcel lockers',
  'Shell-company invoice layering and sub-threshold cash structuring',
  'SIM-swap OTP interception paired with rapid crypto off-ramp',
  'Builder extortion calls using disposable foreign-roaming VoIP',
];

const WEAPONS = ['None (Digital)', 'Country-Made Pistol', 'Blunt Object', 'Switchblade', 'Taser / Restraint', 'Unknown'];

const SPECIALIZATIONS = [
  'cyber-crime',
  'narcotics',
  'financial fraud',
  'homicide',
  'trafficking',
  'organized crime',
  'counter-terror',
];

const LANGUAGES = ['Hindi', 'Marathi', 'English', 'Telugu', 'Kannada', 'Gujarati', 'Urdu', 'Tamil'];

const BANKS = ['Apex Federal Bank', 'Metro Cooperative Bank', 'Indus Trust Bank', 'Deccan Commercial Bank', 'Nava Bharat FinServe'];

export interface SeedDatabase {
  persons: PersonRecord[];
  victims: VictimRecord[];
  cases: CaseRecord[];
  cdrs: CdrRecord[];
  transactions: TransactionRecord[];
  officers: OfficerRecord[];
  dataSources: DataSourceRecord[];
  duplicates: DuplicateCandidate[];
}

export function generateSeedDatabase(): SeedDatabase {
  const rng = createRng(20261212);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const intRange = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;

  // 1. Generate 40 Officers
  const officers: OfficerRecord[] = Array.from({ length: 40 }, (_, i) => {
    const first = pick(FIRST_NAMES);
    const last = pick(LAST_NAMES);
    const rankPool: OfficerRecord['rank'][] = ['Inspector', 'Sub-Inspector', 'ACP', 'DCP', 'DSP', 'Senior Analyst'];
    const rank = rankPool[i % rankPool.length];
    const specCount = intRange(2, 3);
    const specs: string[] = [];
    while (specs.length < specCount) {
      const s = pick(SPECIALIZATIONS);
      if (!specs.includes(s)) specs.push(s);
    }
    const langCount = intRange(2, 4);
    const langs = ['English'];
    while (langs.length < langCount) {
      const l = pick(LANGUAGES);
      if (!langs.includes(l)) langs.push(l);
    }
    const regCount = intRange(1, 3);
    const regs: string[] = [];
    while (regs.length < regCount) {
      const d = pick(DISTRICTS).name;
      if (!regs.includes(d)) regs.push(d);
    }
    const maxCapacity = intRange(6, 10);
    const currentWorkload = intRange(1, maxCapacity - 1);
    const availPool: OfficerRecord['availability'][] = ['Available', 'Available', 'Available', 'Field Ops', 'Court Duty', 'On Leave'];
    const availability = i < 12 ? 'Available' : pick(availPool);

    return {
      id: `OFF-${String(i + 1).padStart(3, '0')}`,
      name: `${rank === 'Senior Analyst' ? 'Analyst' : rank} ${first} ${last}`,
      badgeNo: `NG-${2400 + i}`,
      rank,
      unit: `${regs[0].split(' ')[0]} Special Task Force`,
      yearsOfService: intRange(4, 24),
      specializations: specs,
      languages: langs,
      regionFamiliarity: regs,
      casesHandled: intRange(28, 165),
      closureRate: Number((0.62 + rng() * 0.31).toFixed(2)),
      convictionRate: Number((0.48 + rng() * 0.35).toFixed(2)),
      avgDaysToClose: intRange(18, 68),
      currentWorkload,
      maxCapacity,
      certifications: [
        'Certified Cyber Forensics Examiner',
        specs.includes('financial fraud') ? 'AML & Hawala Tracing Level II' : 'OSINT & CDR Link Analytics',
      ],
      awards: i % 4 === 0 ? ['Directorate Commendation Medal 2025'] : [],
      availability,
      caseTypeStrengths: SPECIALIZATIONS.map((cat) => ({
        category: cat,
        score: specs.includes(cat) ? intRange(78, 96) : intRange(42, 72),
      })),
    };
  });

  // 2. Generate 500 Fake Persons
  const persons: PersonRecord[] = Array.from({ length: 500 }, (_, i) => {
    const id = `PER-${String(i + 1).padStart(4, '0')}`;
    const first = FIRST_NAMES[(i * 7 + intRange(0, 5)) % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 11 + intRange(0, 5)) % LAST_NAMES.length];
    const name = `${first} ${last}`;
    const districtObj = DISTRICTS[i % DISTRICTS.length];
    const area = pick(districtObj.areas);
    const lat = Number((districtObj.lat + (rng() - 0.5) * 0.14).toFixed(5));
    const lng = Number((districtObj.lng + (rng() - 0.5) * 0.14).toFixed(5));

    // Top 50 persons belong strongly to the 5 core syndicates so networks are crisp and discoverable
    const gangIdx = i < 280 ? i % 5 : 5;
    const gangOrganization = GANGS[gangIdx];
    const isCoreLeader = i < 15;
    const isBrokerOrFinancier = i >= 15 && i < 65;

    const pastCasesCount = isCoreLeader ? intRange(5, 11) : isBrokerOrFinancier ? intRange(2, 6) : intRange(0, 4);
    const crimeCount = isCoreLeader ? intRange(2, 4) : intRange(1, 2);
    const crimeTypes: string[] = [];
    for (let c = 0; c < crimeCount; c++) {
      const ct = CRIME_TYPES[(gangIdx * 2 + c + intRange(0, 2)) % CRIME_TYPES.length];
      if (!crimeTypes.includes(ct)) crimeTypes.push(ct);
    }

    const phoneCount = isCoreLeader || isBrokerOrFinancier ? intRange(2, 3) : 1;
    const phones = Array.from({ length: phoneCount }, (__, pIdx) =>
      `+91-9${800 + ((i * 13 + pIdx * 7) % 199)}-${String(100000 + ((i * 7919 + pIdx * 104729) % 899999)).padStart(6, '0')}`
    );

    const vehicles =
      i % 3 === 0 || isCoreLeader
        ? [`${districtObj.state}-${String((i % 45) + 1).padStart(2, '0')}-ZZ-${1000 + ((i * 37) % 8999)}`]
        : [];

    const bankAccounts =
      i % 2 === 0 || isBrokerOrFinancier || isCoreLeader
        ? [`AC-${districtObj.state}-${String(40000000 + i * 193 + (isBrokerOrFinancier ? 77 : 0))}`]
        : [];

    const f1 = Math.min(30, pastCasesCount * 4 + (isCoreLeader ? 8 : 0));
    const f2 = gangIdx < 5 ? intRange(14, 25) : intRange(2, 10);
    const f3 = isCoreLeader ? intRange(18, 25) : isBrokerOrFinancier ? intRange(12, 20) : intRange(3, 14);
    const f4 = i % 4 === 0 ? intRange(10, 20) : intRange(2, 11);
    const riskScore = Math.min(99, f1 + f2 + f3 + f4);

    const riskFactors: RiskFactor[] = [
      { label: 'Prior Case Volume & Severity', points: f1, maxPoints: 30, detail: `${pastCasesCount} linked FIR records across ${crimeTypes.length} offense types` },
      { label: 'Network Centrality & Syndicate Link', points: f2, maxPoints: 25, detail: `Connected to ${gangOrganization}` },
      { label: 'Financial / CDR Anomaly Frequency', points: f3, maxPoints: 25, detail: `Flagged velocity & SIM/IMEI swap indicators` },
      { label: 'Escalation & Recidivism Velocity', points: f4, maxPoints: 20, detail: `Short inter-offense intervals with geographic mobility` },
    ];

    const escalationDetected = isCoreLeader || (pastCasesCount >= 3 && i % 2 === 0);
    const statusPool: PersonRecord['arrestBailStatus'][] = ['On Bail', 'Wanted / Absconding', 'Chargesheeted', 'In Custody', 'Suspect', 'Acquitted'];
    const arrestBailStatus = isCoreLeader ? (i % 2 === 0 ? 'Wanted / Absconding' : 'On Bail') : pick(statusPool);
    const grades: ReliabilityGrade[] = ['A', 'A', 'B', 'B', 'C'];

    return {
      id,
      name,
      aliases: i % 3 === 0 ? [`"${first.slice(0, 3).toUpperCase()}-Bhai"`, `${first[0]}. ${last}`] : [`${first} ${last[0]}.`],
      age: intRange(21, 58),
      gender: i % 6 === 0 ? 'Female' : 'Male',
      address: `Flat ${intRange(101, 904)}, Sector ${intRange(1, 24)}, ${area}, ${districtObj.name}`,
      district: districtObj.name,
      lat,
      lng,
      phones,
      vehicles,
      govId: `SYN-ID-${String(810000 + i * 17).padStart(6, '0')}`,
      bankAccounts,
      crimeTypes,
      pastCasesCount,
      linkedCaseIds: [],
      arrestBailStatus,
      gangOrganization,
      riskScore,
      riskFactors,
      pattern: {
        historyTrend: [2022, 2023, 2024, 2025, 2026].map((yr, idx) => ({
          year: yr,
          count: Math.max(0, Math.floor((pastCasesCount / 4) + (escalationDetected ? idx * 0.45 : rng() * 1.4))),
          maxSeverity: escalationDetected ? Math.min(5, 2 + idx) : intRange(1, 4),
        })),
        escalationDetected,
        escalationSummary: escalationDetected
          ? 'Progressed from minor identity/SIM fraud (2022) to coordinated multi-district laundering and extortion (2025-2026).'
          : 'Stable low-to-moderate offense severity without upward escalation gradient.',
        repeatOffenseFrequencyDays: pastCasesCount >= 2 ? intRange(34, 210) : null,
        crimeTypeSwitching: crimeTypes,
        moClusters: [
          {
            clusterName: `Cluster-${(gangIdx % 5) + 1}`,
            similarity: Number((0.72 + rng() * 0.24).toFixed(2)),
            linkedCaseIds: [],
            method: MO_SIGNATURES[gangIdx % MO_SIGNATURES.length],
          },
        ],
        geographicPattern: {
          primaryAreas: [area, districtObj.areas[(i + 1) % districtObj.areas.length]],
          travelRadiusKm: isCoreLeader ? intRange(85, 420) : intRange(12, 95),
          hotspots: [
            { area, lat, lng, count: intRange(2, 9) },
            { area: districtObj.areas[(i + 2) % districtObj.areas.length], lat: lat + 0.03, lng: lng - 0.02, count: intRange(1, 5) },
          ],
        },
        timePattern: {
          peakWindow: i % 3 === 0 ? 'Late Night (23-05)' : i % 2 === 0 ? 'Evening (18-23)' : 'Day (06-18)',
          weekdayVsWeekend: i % 4 === 0 ? '68% Weekend / Holiday' : '72% Weekday Business Hours',
          festivalSpike: i % 5 === 0,
        },
        associatePattern: {
          repeatCoAccusedCount: gangIdx < 5 ? intRange(2, 9) : intRange(0, 2),
          gangName: gangOrganization,
          bailSuretyLinks: i % 4 === 0 ? [`PER-${String(((i + 7) % 80) + 1).padStart(4, '0')}`] : [],
        },
      },
      sourceName: i % 3 === 0 ? 'Criminal History DB' : i % 2 === 0 ? 'FIR PDFs' : 'Surveillance Field Notes',
      dateCollected: `2026-${String(intRange(1, 11)).padStart(2, '0')}-${String(intRange(1, 28)).padStart(2, '0')}`,
      reliabilityGrade: pick(grades),
      notes: `Synthetic profile generated for ${gangOrganization} corridor analysis.`,
    };
  });

  // 3. Generate 50 FIRs / Cases
  const cases: CaseRecord[] = Array.from({ length: 50 }, (_, i) => {
    const id = `CASE-${String(i + 1).padStart(3, '0')}`;
    const firNumber = `FIR/2026/${String(1040 + i)}`;
    const districtObj = DISTRICTS[i % DISTRICTS.length];
    const area = pick(districtObj.areas);
    const gangIdx = i % 5;
    const crimeType = CRIME_TYPES[i % CRIME_TYPES.length];
    const specMap: Record<string, string> = {
      'Cyber Financial Fraud': 'cyber-crime',
      'Mule Account Laundering': 'financial fraud',
      'Narcotics Distribution': 'narcotics',
      'Organized Extortion': 'organized crime',
      'SIM-Box Telecom Fraud': 'cyber-crime',
      'Human / Labor Trafficking': 'trafficking',
      'Cargo & Vehicle Hijacking': 'organized crime',
      'Identity Forgery': 'financial fraud',
    };
    const specializationNeeded = specMap[crimeType] || 'organized crime';
    const moSignature = MO_SIGNATURES[gangIdx % MO_SIGNATURES.length];
    const month = String(intRange(1, 12)).padStart(2, '0');
    const day = String(intRange(1, 28)).padStart(2, '0');
    const incidentDate = `2026-${month}-${day}`;
    const reportedDate = `2026-${month}-${String(Math.min(28, Number(day) + intRange(0, 3))).padStart(2, '0')}`;

    const statusPool: CaseRecord['status'][] = ['Open', 'Under Investigation', 'Under Investigation', 'Chargesheeted', 'Closed'];
    const status = i < 16 ? 'Open' : i < 34 ? 'Under Investigation' : pick(statusPool);
    const severity: CaseRecord['severity'] = i < 10 ? 'Critical' : i < 26 ? 'High' : i < 42 ? 'Medium' : 'Low';

    // Link 3-6 accused persons from matching gang cluster
    const accusedIds: string[] = [];
    for (let k = 0; k < intRange(3, 6); k++) {
      const candidateIdx = (gangIdx + k * 5 + (i % 12) * 5) % 280;
      const pid = persons[candidateIdx].id;
      if (!accusedIds.includes(pid)) {
        accusedIds.push(pid);
        persons[candidateIdx].linkedCaseIds.push(id);
        persons[candidateIdx].pattern.moClusters[0].linkedCaseIds.push(id);
      }
    }

    const assignedOfficer = status === 'Open' && i % 3 === 0 ? null : officers[(i * 3) % officers.length];
    const primaryAccused = persons.find((p) => p.id === accusedIds[0])!;

    return {
      id,
      firNumber,
      title: `${crimeType} Ring — ${area}, ${districtObj.name.split(' ')[0]}`,
      crimeType,
      specializationNeeded,
      moSignature,
      weaponUsed: crimeType.includes('Extortion') || crimeType.includes('Hijacking') ? pick(WEAPONS.slice(1, 4)) : 'None (Digital)',
      vehicleInvolved: primaryAccused.vehicles[0] || `${districtObj.state}-04-ZZ-${2100 + i}`,
      district: districtObj.name,
      locationName: `${area}, ${districtObj.name}`,
      lat: Number((districtObj.lat + (rng() - 0.5) * 0.08).toFixed(5)),
      lng: Number((districtObj.lng + (rng() - 0.5) * 0.08).toFixed(5)),
      reportedDate,
      incidentDate,
      status,
      severity,
      languageRequired: districtObj.state === 'MH' ? 'Marathi' : districtObj.state === 'KA' ? 'Kannada' : districtObj.state === 'TG' ? 'Telugu' : districtObj.state === 'GJ' ? 'Gujarati' : 'Hindi',
      firSummary: `Complainant reported coordinated ${crimeType.toLowerCase()} in ${area}. Investigation links suspect device ${primaryAccused.phones[0]} and mule account ${primaryAccused.bankAccounts[0] || 'AC-MH-40000193'} using signature: ${moSignature}.`,
      accusedIds,
      victimIds: [],
      linkedCaseIds: i > 0 ? [`CASE-${String(((i - 1) % 50) + 1).padStart(3, '0')}`] : [],
      assignedOfficerId: assignedOfficer ? assignedOfficer.id : null,
      assignedTeam: assignedOfficer
        ? [
            { role: 'Lead Investigator', officerId: assignedOfficer.id, name: assignedOfficer.name },
            { role: 'Network Analyst', officerId: officers[(i + 7) % officers.length].id, name: officers[(i + 7) % officers.length].name },
          ]
        : [],
      evidence: [
        {
          id: `EVD-${i + 1}-A`,
          type: 'CDR Dump',
          description: `Tower dump at ${area} Cell-ID ${1100 + i} around incident window`,
          sourceName: 'CDR Telecom CSV',
          reliabilityGrade: 'A',
          collectedAt: reportedDate,
        },
        {
          id: `EVD-${i + 1}-B`,
          type: 'Bank Statement',
          description: `Rapid split transfer trace across ${intRange(3, 8)} beneficiary accounts`,
          sourceName: 'Bank Statements CSV',
          reliabilityGrade: 'A',
          collectedAt: reportedDate,
        },
      ],
      tasks: [
        { id: `TSK-${i}-1`, title: 'Verify cell-tower co-location logs', assignee: assignedOfficer?.name || 'Unassigned', done: status !== 'Open', dueDate: reportedDate },
        { id: `TSK-${i}-2`, title: 'Freeze mule clearing beneficiary accounts', assignee: assignedOfficer?.name || 'Unassigned', done: status === 'Chargesheeted' || status === 'Closed', dueDate: reportedDate },
      ],
      notes: [
        {
          id: `NOTE-${i}-1`,
          author: assignedOfficer?.name || 'Duty Desk Officer',
          timestamp: `${reportedDate}T14:20:00Z`,
          text: `Initial triage completed. MO matches ${GANGS[gangIdx]}.`,
        },
      ],
      sourceName: 'FIR PDFs',
      dateCollected: reportedDate,
      reliabilityGrade: 'A',
    };
  });

  // 4. Generate 120 Victims (with repeat victims, targeting profiles, victim-accused links)
  const targetingProfiles = [
    'Senior Citizens (60+)',
    'Online Job Seekers',
    'Migrant / Contract Workers',
    'Small Logistics Operators',
    'Retail Investors / Traders',
  ];
  const occupations = ['Retired Pensioner', 'Engineering Graduate', 'Delivery Partner', 'Small Shopkeeper', 'IT Contractor', 'Accountant'];

  const victims: VictimRecord[] = Array.from({ length: 120 }, (_, i) => {
    const id = `VIC-${String(i + 1).padStart(4, '0')}`;
    const caseObj = cases[i % cases.length];
    // Simulate repeat victimization: every 7th victim shares identity/phone pattern with an earlier victim
    const isRepeat = i >= 18 && i % 6 === 0;
    const baseIdx = isRepeat ? i % 18 : i;
    const first = FIRST_NAMES[(baseIdx * 5 + 3) % FIRST_NAMES.length];
    const last = LAST_NAMES[(baseIdx * 9 + 2) % LAST_NAMES.length];
    const targetingProfile = targetingProfiles[i % targetingProfiles.length];
    const age = targetingProfile.includes('Senior') ? intRange(61, 78) : intRange(20, 52);

    caseObj.victimIds.push(id);

    const injuryPool: VictimRecord['injurySeverity'][] = ['None', 'None', 'Minor', 'Moderate', 'Severe'];
    const relPool: VictimRecord['relationToAccused'][] = ['Online Contact', 'Stranger', 'Acquaintance', 'Employer/Employee', 'Business Partner'];
    const protPool: VictimRecord['protectionStatus'][] = ['Standard', 'Standard', 'Witness Protection', 'Police Escort'];

    return {
      id,
      displayCode: `V-${2026}-${String(i + 1).padStart(3, '0')}`,
      name: `${first} ${last}`,
      age,
      gender: i % 2 === 0 ? 'Female' : 'Male',
      occupation: targetingProfile.includes('Senior') ? 'Retired Pensioner' : pick(occupations),
      phone: `+91-97${String(10 + (baseIdx % 89))}-${String(200000 + ((baseIdx * 6131) % 799999)).padStart(6, '0')}`,
      address: `Block ${intRange(1, 18)}, ${caseObj.locationName}`,
      govId: `VIC-SYN-${String(550000 + baseIdx * 29).padStart(6, '0')}`,
      district: caseObj.district,
      lat: Number((caseObj.lat + (rng() - 0.5) * 0.03).toFixed(5)),
      lng: Number((caseObj.lng + (rng() - 0.5) * 0.03).toFixed(5)),
      caseId: caseObj.id,
      firNumber: caseObj.firNumber,
      crimeType: caseObj.crimeType,
      incidentDate: caseObj.incidentDate,
      incidentPlace: caseObj.locationName,
      lossAmountINR: caseObj.crimeType.includes('Fraud') || caseObj.crimeType.includes('Laundering') || caseObj.crimeType.includes('Extortion')
        ? intRange(45000, 1850000)
        : intRange(5000, 140000),
      injurySeverity: caseObj.crimeType.includes('Hijacking') || caseObj.crimeType.includes('Extortion') ? pick(injuryPool) : 'None',
      relationToAccused: pick(relPool),
      linkedAccusedIds: caseObj.accusedIds.slice(0, 2),
      repeatVictim: isRepeat,
      priorIncidentsCount: isRepeat ? intRange(2, 3) : 1,
      protectionStatus: caseObj.severity === 'Critical' ? pick(protPool.slice(1)) : 'Standard',
      followUpNotes: isRepeat
        ? 'Repeat victim flagged across multiple FIRs; verify shared fraudster payment handle.'
        : 'Statement recorded; victim support unit notified.',
      targetingProfile,
      sourceName: 'FIR PDFs',
      dateCollected: caseObj.reportedDate,
      reliabilityGrade: 'A',
    };
  });

  // 5. Generate 5,000 CDR Rows
  const cdrs: CdrRecord[] = Array.from({ length: 5000 }, (_, i) => {
    // Cluster heavy call density among core syndicate persons (first 120) so network analysis finds rich patterns
    const callerIdx = i < 3600 ? (i * 7) % 120 : intRange(0, 499);
    const gangBase = callerIdx % 5;
    const receiverIdx =
      i % 15 === 0
        ? (callerIdx + intRange(1, 4)) % 120 // occasional cross-gang bridge call
        : (gangBase + intRange(1, 20) * 5) % 280;

    const caller = persons[callerIdx];
    const receiver = persons[receiverIdx === callerIdx ? (callerIdx + 5) % 500 : receiverIdx];
    const dist = DISTRICTS[callerIdx % DISTRICTS.length];
    const area = dist.areas[i % dist.areas.length];

    // Inject intentional suspicious communication patterns
    const isNightCall = i % 19 === 0;
    const isBurstWindow = i < 450 && i % 3 === 0;
    const isSimSwap = i % 137 === 0;
    const month = isBurstWindow ? 11 : intRange(1, 12);
    const day = isBurstWindow ? 14 : intRange(1, 28);
    const hour = isNightCall ? intRange(1, 4) : isBurstWindow ? 22 : intRange(8, 22);
    const minute = intRange(0, 59);
    const sec = intRange(0, 59);

    return {
      id: `CDR-${String(i + 1).padStart(5, '0')}`,
      callerPhone: caller.phones[0],
      receiverPhone: receiver.phones[0],
      callerPersonId: caller.id,
      receiverPersonId: receiver.id,
      timestamp: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(sec).padStart(2, '0')}Z`,
      durationSec: isBurstWindow ? intRange(12, 48) : intRange(18, 840),
      cellTowerId: `TWR-${dist.state}-${100 + (callerIdx % 18)}`,
      towerArea: area,
      towerLat: Number((dist.lat + (rng() - 0.5) * 0.05).toFixed(5)),
      towerLng: Number((dist.lng + (rng() - 0.5) * 0.05).toFixed(5)),
      imei: isSimSwap
        ? `35891209${String(9000000 + (i % 9000)).padStart(7, '0')}`
        : `35891209${String(1000000 + callerIdx * 97).padStart(7, '0')}`,
      imsi: `40420${String(1000000000 + callerIdx * 331).padStart(10, '0')}`,
      callType: i % 10 === 0 ? 'SMS' : i % 12 === 0 ? 'Data' : 'Voice',
      anomalyTag: isSimSwap ? 'IMEI/SIM Swap' : isBurstWindow ? 'Pre-Incident Burst' : isNightCall ? 'Late-Night Spike' : undefined,
    };
  });

  // 6. Generate 2,000 Financial Transactions
  const bankPersons = persons.filter((p) => p.bankAccounts.length > 0);
  const transactions: TransactionRecord[] = Array.from({ length: 2000 }, (_, i) => {
    const fromP = bankPersons[i % bankPersons.length];
    let toP = bankPersons[(i * 3 + 1) % bankPersons.length];

    // Inject structured patterns:
    // - Structuring just below ₹50,000 (₹48,500 - ₹49,900)
    // - Fan-in to mule hub PER-0002 / PER-0007
    // - Circular flows PER-0001 -> PER-0006 -> PER-0011 -> PER-0001
    let flagReason: string | undefined;
    let amountINR = intRange(4500, 185000);
    const channels: TransactionRecord['channel'][] = ['UPI', 'IMPS', 'NEFT', 'RTGS', 'Cash', 'Crypto'];
    let channel = pick(channels);

    if (i < 60) {
      // Fan-in to mule hub
      toP = persons[1]; // PER-0002
      amountINR = intRange(48200, 49850);
      channel = 'UPI';
      flagReason = 'Structuring & Mule Fan-In';
    } else if (i >= 60 && i < 90) {
      // Circular layering
      const cycle = [persons[0], persons[5], persons[10], persons[15]];
      const cIdx = i % cycle.length;
      const cNext = cycle[(cIdx + 1) % cycle.length];
      toP = cNext;
      amountINR = intRange(240000, 480000);
      channel = 'RTGS';
      flagReason = 'Circular Layering Loop';
    } else if (i >= 90 && i < 120) {
      // Rapid in-out & high-value crypto off-ramp
      amountINR = intRange(520000, 1450000);
      channel = 'Crypto';
      flagReason = 'Rapid In-Out / High-Value Outlier';
    } else if (i % 45 === 0) {
      amountINR = intRange(48900, 49950);
      flagReason = 'Below-Threshold Structuring';
    }

    const month = i < 120 ? 11 : intRange(1, 12);
    const day = i < 120 ? 15 + (i % 3) : intRange(1, 28);
    const hour = intRange(0, 23);

    return {
      id: `TXN-${String(i + 1).padStart(5, '0')}`,
      fromAccount: fromP.bankAccounts[0] || `AC-MH-9000${i}`,
      toAccount: toP.bankAccounts[0] || `AC-MH-9100${i}`,
      fromPersonId: fromP.id,
      toPersonId: toP.id,
      amountINR,
      timestamp: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(intRange(0, 59)).padStart(2, '0')}:00Z`,
      channel,
      bankName: pick(BANKS),
      location: fromP.district,
      flagReason,
    };
  });

  // 7. Data Sources
  const dataSources: DataSourceRecord[] = [
    {
      id: 'SRC-01',
      name: 'FIR PDFs (State CCTNS Export)',
      connectorType: 'PDF/OCR',
      status: 'Active',
      lastSync: '2026-12-12T18:30:00Z',
      recordCount: 50,
      parsingErrors: 1,
      validationPassRate: 98.4,
      reliabilityGrade: 'A',
      legalAuthorization: 'Sec. 173 BNSS / CrPC Warrant #NG-2026-01',
      retentionDays: 365,
      pipelineSteps: [
        { step: 'Validate Schema', status: 'Completed', detail: '50 PDF manifests checked' },
        { step: 'Clean & OCR Normalize', status: 'Completed', detail: 'Devanagari/Latin transliteration applied' },
        { step: 'NLP Entity Extraction', status: 'Completed', detail: '412 entities extracted (91% avg conf)' },
        { step: 'Duplicate Resolution', status: 'Completed', detail: '4 fuzzy matches queued' },
        { step: 'Load Graph & Lineage', status: 'Completed', detail: 'Graph edges synced' },
      ],
    },
    {
      id: 'SRC-02',
      name: 'CDR Telecom CSV Batch',
      connectorType: 'CSV/Excel',
      status: 'Active',
      lastSync: '2026-12-12T19:15:00Z',
      recordCount: 5000,
      parsingErrors: 14,
      validationPassRate: 99.7,
      reliabilityGrade: 'A',
      legalAuthorization: 'Telecom Sec. 95 Notice #TEL-8841',
      retentionDays: 180,
      pipelineSteps: [
        { step: 'Validate Schema', status: 'Completed', detail: 'E.164 & IMEI format verified' },
        { step: 'Clean & Normalize', status: 'Completed', detail: 'UTC timestamps & tower lat/lng mapped' },
        { step: 'NLP Entity Extraction', status: 'Completed', detail: 'Device & tower nodes indexed' },
        { step: 'Duplicate Resolution', status: 'Completed', detail: 'IMEI swaps linked to persons' },
        { step: 'Load Graph & Lineage', status: 'Completed', detail: '5,000 call edges aggregated' },
      ],
    },
    {
      id: 'SRC-03',
      name: 'Bank Statements CSV (FIU-IND Feed)',
      connectorType: 'CSV/Excel',
      status: 'Active',
      lastSync: '2026-12-12T17:45:00Z',
      recordCount: 2000,
      parsingErrors: 3,
      validationPassRate: 99.8,
      reliabilityGrade: 'A',
      legalAuthorization: 'PMLA Subpoena #FIU-2026-392',
      retentionDays: 365,
      pipelineSteps: [
        { step: 'Validate Schema', status: 'Completed', detail: 'Account & IFSC checksums passed' },
        { step: 'Clean & Normalize', status: 'Completed', detail: 'INR amounts & channels standardized' },
        { step: 'NLP Entity Extraction', status: 'Completed', detail: 'Beneficiary narrations parsed' },
        { step: 'Duplicate Resolution', status: 'Completed', detail: 'Mule accounts linked' },
        { step: 'Load Graph & Lineage', status: 'Completed', detail: '2,000 money-flow edges loaded' },
      ],
    },
    {
      id: 'SRC-04',
      name: 'Surveillance Field Notes',
      connectorType: 'Text Intel',
      status: 'Active',
      lastSync: '2026-12-12T16:00:00Z',
      recordCount: 318,
      parsingErrors: 5,
      validationPassRate: 96.2,
      reliabilityGrade: 'B',
      legalAuthorization: 'Magistrate Auth #SUR-114',
      retentionDays: 180,
      pipelineSteps: [
        { step: 'Validate Schema', status: 'Completed', detail: 'UTF-8 field logs accepted' },
        { step: 'Clean & Normalize', status: 'Completed', detail: 'Vehicle plate & location normalized' },
        { step: 'NLP Entity Extraction', status: 'Completed', detail: 'Sightings linked to vehicles' },
        { step: 'Duplicate Resolution', status: 'Completed', detail: '3 alias merges pending' },
        { step: 'Load Graph & Lineage', status: 'Completed', detail: 'Seen-at edges updated' },
      ],
    },
    {
      id: 'SRC-05',
      name: 'Social-Media OSINT Import',
      connectorType: 'Social Media',
      status: 'Attention Needed',
      lastSync: '2026-12-12T11:20:00Z',
      recordCount: 642,
      parsingErrors: 27,
      validationPassRate: 91.5,
      reliabilityGrade: 'C',
      legalAuthorization: 'Open-Source Intelligence SOP-09',
      retentionDays: 90,
      pipelineSteps: [
        { step: 'Validate Schema', status: 'Completed', detail: 'JSON handle schema validated' },
        { step: 'Clean & Normalize', status: 'Completed', detail: 'Emoji/slang stripped' },
        { step: 'NLP Entity Extraction', status: 'Completed', detail: 'Handles & payment QR extracted' },
        { step: 'Duplicate Resolution', status: 'Running', detail: '6 low-confidence matches awaiting review' },
        { step: 'Load Graph & Lineage', status: 'Queued', detail: 'Pending analyst approval' },
      ],
    },
    {
      id: 'SRC-06',
      name: 'Criminal History Registry DB',
      connectorType: 'Database',
      status: 'Active',
      lastSync: '2026-12-12T20:00:00Z',
      recordCount: 500,
      parsingErrors: 0,
      validationPassRate: 100.0,
      reliabilityGrade: 'A',
      legalAuthorization: 'Inter-State Police Network MOU',
      retentionDays: 730,
      pipelineSteps: [
        { step: 'Validate Schema', status: 'Completed', detail: 'PostgreSQL snapshot verified' },
        { step: 'Clean & Normalize', status: 'Completed', detail: 'Soundex & transliteration keys built' },
        { step: 'NLP Entity Extraction', status: 'Completed', detail: 'Prior MO summaries indexed' },
        { step: 'Duplicate Resolution', status: 'Completed', detail: 'Zero unresolved collisions' },
        { step: 'Load Graph & Lineage', status: 'Completed', detail: '500 person nodes verified' },
      ],
    },
    {
      id: 'SRC-07',
      name: 'Informant & Inter-Agency Intel',
      connectorType: 'REST API',
      status: 'Active',
      lastSync: '2026-12-12T15:10:00Z',
      recordCount: 84,
      parsingErrors: 2,
      validationPassRate: 94.0,
      reliabilityGrade: 'D',
      legalAuthorization: 'Joint Intelligence Cell Directive #JIC-44',
      retentionDays: 90,
      pipelineSteps: [
        { step: 'Validate Schema', status: 'Completed', detail: 'Signed payload checked' },
        { step: 'Clean & Normalize', status: 'Completed', detail: 'Alias variations mapped' },
        { step: 'NLP Entity Extraction', status: 'Completed', detail: '29 unverified links flagged Grade D' },
        { step: 'Duplicate Resolution', status: 'Completed', detail: 'Marked corroboration-required' },
        { step: 'Load Graph & Lineage', status: 'Completed', detail: 'Low-weight dashed edges loaded' },
      ],
    },
  ];

  // 8. Duplicate Resolution Candidates
  const duplicates: DuplicateCandidate[] = [
    {
      id: 'DUP-01',
      primaryPersonId: persons[0].id,
      primaryName: persons[0].name,
      candidateName: `${persons[0].name.replace('k', 'c')} (${persons[0].aliases[0] || 'Alias'})`,
      candidatePhone: persons[0].phones[0],
      candidateSource: 'Social-Media OSINT Import',
      fuzzyScore: 0.91,
      phoneticMatch: true,
      embeddingScore: 0.94,
      combinedConfidence: 0.93,
      status: 'Pending Review',
    },
    {
      id: 'DUP-02',
      primaryPersonId: persons[6].id,
      primaryName: persons[6].name,
      candidateName: `${persons[6].name.split(' ')[0]}h ${persons[6].name.split(' ')[1]}`,
      candidatePhone: '+91-9811-440219',
      candidateSource: 'Surveillance Field Notes',
      fuzzyScore: 0.84,
      phoneticMatch: true,
      embeddingScore: 0.87,
      combinedConfidence: 0.86,
      status: 'Pending Review',
    },
    {
      id: 'DUP-03',
      primaryPersonId: persons[14].id,
      primaryName: persons[14].name,
      candidateName: `${persons[14].name.split(' ')[0]} Kumar ${persons[14].name.split(' ')[1]}`,
      candidatePhone: persons[14].phones[0],
      candidateSource: 'FIR PDFs (State CCTNS Export)',
      fuzzyScore: 0.79,
      phoneticMatch: false,
      embeddingScore: 0.89,
      combinedConfidence: 0.85,
      status: 'Pending Review',
    },
  ];

  return {
    persons,
    victims,
    cases,
    cdrs,
    transactions,
    officers,
    dataSources,
    duplicates,
  };
}
