export type UtilityProvider = 'MEA' | 'PEA';

export type CableType = 'IEC01' | 'THW' | 'CV' | 'CV-FD' | 'XLPE' | 'NYY' | 'SAC';

export type RacewayType = 'WW' | 'IMC' | 'EMT' | 'HDPE' | 'CY' | 'FREE_AIR' | 'NONE';

export type BreakerType = 'MCB' | 'MCCB' | 'ACB' | 'RCBO' | 'LBS' | 'FUSE';

export type NodeCategory =
  | 'utility_hv'
  | 'rmu'
  | 'transformer'
  | 'generator'
  | 'gcp'
  | 'bus'
  | 'mdb'
  | 'db'
  | 'edp'
  | 'ats'
  | 'mts'
  | 'ups'
  | 'i_ups'
  | 'o_ups'
  | 'cap_bank'
  | 'surge_arrester'
  | 'hrc_fuse'
  | 'digital_meter'
  | 'ground_rod'
  | 'text_box'
  | 'load';

export type LoadKind =
  | 'lighting'
  | 'receptacle'
  | 'ac'
  | 'water_heater'
  | 'motor_pump'
  | 'ev_charger'
  | 'ups_load'
  | 'pac_hvac'
  | 'rectifier'
  | 'general';

export interface FreePolyline {
  id: string;
  points: { x: number; y: number }[];
  color?: string;
  style?: LineStyle;
  width?: number;
  showCableLabel?: boolean;
  cableText?: string;
  showCb?: boolean;
  cbText?: string;
  labelOffsetX?: number;
  labelOffsetY?: number;
  fontScale?: number;
}

export interface ProjectMeta {
  id: string;
  projectName: string;
  customer: string;
  location: string;
  docNo: string;
  rev: string;
  date: string;
  designer: string;
  utility: UtilityProvider;
  hvVoltageKv: 22 | 24;
  hvFaultMva: number;
  lvVoltageV: 400 | 230;
  frequencyHz: 50;
  ambientAirC: number;
  ambientGroundC: number;
  buildingType: string;
  frameWidth?: number;
  frameHeight?: number;
  titleWidth?: number;
  titleFontScale?: number;
  polylines?: FreePolyline[];
}

export interface NodeProps {
  // Transformer
  kva?: number;
  ukPercent?: number;
  vectorGroup?: string;
  hvKv?: number;
  lvV?: number;
  hasTempMonitor?: boolean;
  // Generator
  genKva?: number;
  genKw?: number;
  genType?: 'PRIME' | 'STANDBY';
  // UPS
  upsKva?: number;
  batteryMin?: number;
  redundantMode?: 'N+1' | '2N' | 'SINGLE';
  // Panel / Bus
  busBarA?: number;
  systemPhase?: '3P4W' | '1P2W';
  isolatedGround?: boolean;
  sheetRef?: string;
  // Cap bank
  kvar?: number;
  detunePercent?: number;
  // Load
  loadKind?: LoadKind;
  kw?: number;
  pf?: number;
  phase?: '3P' | 'L1' | 'L2' | 'L3';
  demandFactor?: number;
  isContinuous?: boolean;
  requiresRcd?: boolean;
  // Meter / CT
  hasUtilityMeter?: boolean;
  meterCtRatio?: string;
  hasDigitalMeter?: boolean;
  digitalCtRatio?: string;
  // RMU
  rmuConfig?: string;
  // AIS Protection / Metering / Grounding
  arresterType?: 'SA' | 'LA' | 'LA+SA';
  arresterKa?: number;
  fuseRatingA?: number;
  meterModel?: string;
  hasGfs?: boolean;
  gfsIrA?: number;
  hasPilotLamp?: boolean;
  hasScada?: boolean;
  hasBas?: boolean;
  branchCount?: number;
  busLayout?: 'horizontal' | 'loadcenter';
  mainCb?: PanelBreakerItem;
  mainCbs?: PanelBreakerItem[];
  branches?: PanelBreakerItem[];
  // Text Box / Note
  noteText?: string;
  textAlign?: 'left' | 'center';
}

export interface PanelBreakerItem {
  id: string;
  circuitNo: string;
  type: BreakerType;
  ratingA: number;
  frameA: number;
  poles: 1 | 3 | 4;
  icuKa: number;
  status: 'ACTIVE' | 'SPARE' | 'SPACE';
  targetLabel: string;
  workStatus?: WorkStatus;
  color?: string;
  fontScale?: number;
}

export type WorkStatus = 'existing' | 'new' | 'modify';
export type LineStyle = 'solid' | 'dashed' | 'dotted';
export type BoxSide = 'top' | 'bottom' | 'left' | 'right';

export interface SldNode {
  id: string;
  type: NodeCategory;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  status?: WorkStatus;
  borderColor?: string;
  fillColor?: string;
  borderStyle?: LineStyle;
  fontScale?: number;
  labelFontScale?: number;
  sublabelFontScale?: number;
  props: NodeProps;
}

export interface BreakerSpec {
  type: BreakerType;
  ratingA: number;
  poles: 1 | 3 | 4;
  icuKa: number;
  curve: 'B' | 'C' | 'D' | 'TM' | 'LSIG';
  irRatio?: number;
  imRatio?: number;
  rcdMa?: number;
  normalState: 'NC' | 'NO';
  interlockGroup?: string;
  autoSize: boolean;
}

export interface CableSpec {
  type: CableType;
  coresPerRun: number;
  parallelRuns: number;
  sizeMm2: number;
  neutralSizeMm2: number;
  groundSizeMm2: number;
  isolatedGround?: boolean;
  lengthM: number;
  installGroup: 2 | 3 | 5;
  circuitsInGroup: number;
  racewayType: RacewayType;
  racewaySize: string;
  autoSize: boolean;
}

export interface SldEdge {
  id: string;
  fdrNo: string;
  fromId: string;
  toId: string;
  label?: string;
  midOffsetY?: number;
  fromOffsetX?: number;
  fromOffsetY?: number;
  fromSide?: BoxSide;
  fromBranchId?: string;
  toOffsetX?: number;
  toOffsetY?: number;
  toSide?: BoxSide;
  cbPosRatio?: number;
  showInlineCb?: boolean;
  labelOffsetX?: number;
  labelOffsetY?: number;
  customCableText?: string;
  waypoints?: { x: number; y: number }[];
  status?: WorkStatus;
  wireColor?: string;
  wireStyle?: LineStyle;
  fontScale?: number;
  cbFontScale?: number;
  cb: BreakerSpec;
  cable: CableSpec;
}

export interface CircuitChecks {
  ampacityOk: boolean;
  vdOk: boolean;
  icuOk: boolean;
  groundOk: boolean;
  rcdOk: boolean;
  overallOk: boolean;
}

export interface CircuitCalcResult {
  edgeId: string;
  fdrNo: string;
  fromId: string;
  toId: string;
  fromLabel: string;
  toLabel: string;
  loadKind: string;
  kw: number;
  kva: number;
  pf: number;
  phase: '3P' | 'L1' | 'L2' | 'L3';
  l1Va: number;
  l2Va: number;
  l3Va: number;
  ibA: number;
  idA: number;
  inA: number;
  cbDesc: string;
  icuKa: number;
  iscKa: number;
  cableDesc: string;
  itA: number;
  kt: number;
  kg: number;
  izA: number;
  lengthM: number;
  vdPercent: number;
  cumVdPercent: number;
  groundMm2: number;
  racewayDesc: string;
  checks: CircuitChecks;
  warnings: string[];
}

export interface BusCalcResult {
  nodeId: string;
  label: string;
  totalKw: number;
  totalKva: number;
  demandKw: number;
  demandKva: number;
  pf: number;
  l1A: number;
  l2A: number;
  l3A: number;
  imbalancePercent: number;
  iscKa: number;
  transformerLoadingPercent?: number;
  recommendedCapKvar?: number;
}

export interface BoqItem {
  no: number;
  category: string;
  name: string;
  spec: string;
  standard: string;
  qty: number;
  unit: string;
  allowancePercent: number;
  orderQty: number;
  unitPrice: number;
  remark: string;
}

export interface DesignAnalysisResult {
  circuits: CircuitCalcResult[];
  buses: Record<string, BusCalcResult>;
  boq: BoqItem[];
  summary: {
    totalCircuits: number;
    passedCircuits: number;
    failedCircuits: number;
    maxCumVdPercent: number;
    maxCumVdCircuit: string;
    totalLoadKw: number;
    totalLoadKva: number;
    overallPf: number;
    recommendedCapKvar: number;
    transformerKva: number;
    transformerLoadingPercent: number;
    mainBreakerDesc: string;
    mainIscKa: number;
    mainIcuKa: number;
    imbalancePercent: number;
    overallPass: boolean;
  };
}
