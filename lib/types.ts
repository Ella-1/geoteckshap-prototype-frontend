// Shapes returned by the Geotekshap API (see the backend's docs/API.md).

export type User = { id: string; name: string; email: string; emailVerified: boolean; jobTitle: string; phone: string };
export type Organization = { id: string; name: string; country: string; kind: string };
export type Actor = { userId: string; orgId: string; roles: string[]; guest: boolean };
export type Workspace = { orgId: string; name: string; kind: string; roles: string[] };
export type Session = { user: User; organization: Organization | null; actor: Actor | null; workspaces: Workspace[] | null; expiresAt: string };

export type Project = {
  id: string;
  version: number;
  status: string;
  updatedAt: string;
  values: {
    projectId: string;
    projectName: string;
    client: string;
    siteName: string;
    region: string;
    address: string;
    projectType: string;
    country?: string;
    description?: string;
    topography?: string;
    geology?: string;
    latitude?: string;
    longitude?: string;
  };
};

export type QualityIssue = { code: string; message: string };
export type Quality = { ok: boolean; readable: boolean; issues: QualityIssue[]; width: number; height: number; brightness: number; sharpness: number };

export type DocStatus = "uploading" | "checking" | "needs_attention" | "ready" | "reading" | "read" | "failed" | "rejected";
export type ValueStatus = "sure" | "checked" | "needs_you" | "confirmed" | "rejected";

export type DocValue = {
  id: string;
  documentId: string;
  test: string;
  field: string;
  label: string;
  value: string;
  unit: string;
  sampleCode: string;
  boreholeCode: string;
  confidence: number;
  source: Record<string, unknown>;
  status: ValueStatus;
  note: string;
  originalValue: string;
};

export type Doc = {
  id: string;
  projectId: string;
  name: string;
  kind: string;
  size: number;
  status: DocStatus;
  quality: Quality;
  docType: string;
  docTypeSure: number;
  pages: number;
  matched: string[];
  reader: string;
  problem: string;
  createdAt: string;
  counts: { total: number; needsYou: number };
  values?: DocValue[];
};

export type ChecklistItem = { test: string; label: string; why: string; done: boolean; values: number; needsYou: number; samples: string[]; documents: number; notDone?: boolean; notDoneReason?: string };
export type Checklist = { structureType: string; items: ChecklistItem[]; done: number; total: number; needsYou: number; reading: number; readyToReport: boolean };

export type Notification = { id: string; kind: string; title: string; body: string; link: string; createdAt: string; readAt: string | null };

export type SoilAnswer = { name: string; colour: string; soil: string; secondary: string; moisture: string; confidence: number; why: string; tips: string[]; quality: Quality };

export const STRUCTURES: { id: string; label: string; icon: "House" | "Building" | "Buildings2" | "Routing" | "Map" | "Drop" | "Brodcast" | "Category"; projectType: string }[] = [
  { id: "house", label: "House", icon: "House", projectType: "Building" },
  { id: "building", label: "Building", icon: "Building", projectType: "Building" },
  { id: "high_rise", label: "High-rise", icon: "Buildings2", projectType: "Building" },
  { id: "road", label: "Road", icon: "Routing", projectType: "Road" },
  { id: "bridge", label: "Bridge", icon: "Map", projectType: "Bridge" },
  { id: "dam", label: "Dam", icon: "Drop", projectType: "Dam" },
  { id: "tower", label: "Tower", icon: "Brodcast", projectType: "Tower" },
  { id: "other", label: "Other", icon: "Category", projectType: "General Geotechnical Investigation" },
];

export const DOC_TYPES: Record<string, string> = {
  moisture: "Moisture content",
  atterberg: "Atterberg limits",
  grading: "Particle size",
  compaction: "Compaction",
  shear_box: "Shear box",
  cbr: "CBR",
  consolidation: "Consolidation (oedometer)",
  specific_gravity: "Specific gravity",
  borehole_log: "Borehole log",
  trial_pit_log: "Trial pit log",
  site_plan: "Site plan",
  lab_report: "Lab report (several tests)",
  not_relevant: "Not soil data",
  unknown: "Not sure yet",
};

export type SievePoint = { size: number; passing: number };
export type SoilClass = { symbol: string; name: string; note: string };
export type ReportSample = {
  code: string;
  hole: string;
  depth: number | null;
  curve: SievePoint[];
  gravel: number | null;
  sand: number | null;
  fines: number | null;
  passing2: number | null;
  passing425: number | null;
  d10: number | null;
  d30: number | null;
  d60: number | null;
  cu: number | null;
  cc: number | null;
  ll: number | null;
  pl: number | null;
  pi: number | null;
  moisture: number | null;
  moistureN: number;
  mdd: number | null;
  omc: number | null;
  cbr: number | null;
  cohesion: number | null;
  phi: number | null;
  unitWeight: number | null;
  cv: number | null;
  mv: number | null;
  mvFrom: number | null;
  mvTo: number | null;
  flowCurve?: { blows: number; w: number }[];
  compactionCurve?: { w: number; dd: number }[];
  shearPoints?: { sigma: number; tau: number }[];
  consolTime?: { p: number; t: number; d: number }[];
  voidRatio?: { p: number; e: number }[];
  gs: number | null;
  nonPlastic: boolean;
  class: SoilClass; // by the report's standard (BS 5930 or USCS)
  bs: SoilClass;
  uscs: SoilClass;
  aashto: SoilClass;
  layer: string;
  remarks: string[];
  unconfirmed: number;
};
export type ReportHole = { code: string; layers: { top: number; base: number; description: string }[]; spt: { depth: number | null; n: number }[]; water: number | null };
export type BearingRow = {
  hole: string;
  sample: string;
  depth: number;
  c: number;
  phi: number;
  gamma: number;
  gammaAssumed: boolean;
  nc: number;
  nq: number;
  ng: number;
  cNc: number;
  gDNq: number;
  halfGBNg: number;
  qult: number;
  qa: number;
  cd?: number; // Eurocode 7 design c'
  phiD?: number; // Eurocode 7 design φ'
};
export type SettleLayer = { from: number; to: number; mv: number; dSigma: number; rho: number };
export type SettlementCheck = { depth: number; pressure: number; net: number; mv: number; sources: string[]; total: number | null; layers: SettleLayer[] | null; note: string };
export type Narrative = {
  overview: string[];
  scope: string[];
  fieldWork: string[];
  stratigraphy: { depth: string; lithology: string; holes: string }[];
  groundwater: { hole: string; level: string }[];
  tests: string[];
  discussion: string[];
  recommendations: string[];
  maxDepth: number | null;
  boreholes: string[];
  trialPits: string[];
};
export type Foundation = {
  method: "terzaghi" | "vesic" | "ec7";
  qaName: string; // "allowable bearing pressure" or "design bearing resistance"
  qaSymbol: string; // q_a or q_Rd
  basis: string; // "factor of safety 2.5" or the Eurocode 7 combination
  width: number;
  padWidth: number;
  footing: string;
  equation: string;
  fos: number;
  rows: BearingRow[];
  averages: { depth: number; label: string; qa: number; holes: string[] }[];
  settlement: SettlementCheck[] | null;
  notes: string[] | null;
};
export type DesignStandard = "BS8004" | "EC7" | "ASTM";
export type ReportStandard = {
  code: DesignStandard;
  name: string;
  classification: string; // "BS 5930" or "USCS"
  gravel: number; // mm
  fines: number; // mm
  references: string[];
  note: string;
  classNote: string;
  project: boolean; // chosen for this project rather than the organisation default
};
export type LabReport = { standard: ReportStandard; samples: ReportSample[]; holes: ReportHole[]; summary: string[]; foundation: Foundation | null; narrative: Narrative };
