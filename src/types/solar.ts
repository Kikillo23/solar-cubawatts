export type CircuitId = 'C1' | 'C2' | 'C3' | 'C4';

export type OperationalPhaseId = 'F1' | 'F2' | 'F3';

export interface PhaseMeta {
  id: OperationalPhaseId;
  code: string;
  title: string;
  shortTitle: string;
  circuits: CircuitId[];
  isolationRule: string;
  protectionSpec: string;
  deploymentScope: string;
  colorHex: string;
  phaseBudgetUsd: number;
}

export type AppSection =
  | 'portada'
  | 'contexto'
  | 'tecnica'
  | 'social'
  | 'ambiental'
  | 'economico'
  | 'argumentaciones'
  | 'scene';

export type TechnicalTabId =
  | 'dimensionamiento'
  | 'cargas'
  | 'unifilar'
  | 'simulador';

export type CameraPresetId =
  | 'satellite'
  | 'overview'
  | 'pergola'
  | 'cabinet'
  | 'protection'
  | 'breakerPanel'
  | 'roomCold'
  | 'roomDorms'
  | 'roomComms'
  | 'dock';

export type ScenePresentationMode = 'cubagua' | 'maquette';

export interface LoadItem {
  id: string;
  circuitId: CircuitId;
  name: string;
  quantity: number;
  unitPowerW: number;
  demandFactor?: number; // 1.0 default; editable in detailed load table
  voltageAc?: number; // 120 V AC default
  surgeFactor: number; // 4 for inductive motors/compressors, 1 for resistive/electronic
  hoursPerDay: number;
  enabled: boolean;
  isPhantom?: boolean;
  isSupplyDayOnly?: boolean;
  notes?: string;
}

export interface CircuitMeta {
  id: CircuitId;
  code: string;
  name: string;
  shortName: string;
  breakerAmps: number;
  wireGaugeAwg: string;
  colorHex: string;
  description: string;
}

export interface PanelOption {
  id: string;
  label: string;
  powerW: number;
  noctPowerW?: number;
  vocV: number;
  vmpV: number;
  iscA: number;
  impA: number;
  lengthMm: number;
  widthMm: number;
  unitPriceUsd: number;
}

export interface SwingEquipmentSpec {
  panelCount: number;
  seriesCount: number;
  parallelStrings: number;
  selectedPanelId: string;
  inverterModel: string;
  inverterNominalW: number;
  inverterSurgeW: number;
  inverterVoltageAc: number;
  inverterUnitPriceUsd?: number;
  batteryModel: string;
  batteryCount: number;
  batteryUnitVoltageV: number;
  batteryUnitAh: number;
  batteryDodLimit: number; // 0.80 for LiFePO4
  batteryUnitPriceUsd?: number;
  mpptModel: string;
  mpptMaxAmps: number;
  mpptMaxVoc: number;
  mpptUnitPriceUsd?: number;
  enclosureRating: string;
  dcCableSpec: string;
  fastenerSpec: string;
  groundingStandard: string;
}

export interface EquipmentRecommendation {
  panelId: string;
  panelLabel: string;
  panelCount: number;
  seriesCount: number;
  parallelStrings: number;
  panelUnitPriceUsd: number;
  inverterId: string;
  inverterModel: string;
  inverterNominalW: number;
  inverterSurgeW: number;
  inverterUnitPriceUsd: number;
  batteryId: string;
  batteryModel: string;
  batteryCount: number;
  batteryUnitAh: number;
  batteryUnitPriceUsd: number;
  mpptId: string;
  mpptModel: string;
  mpptMaxAmps: number;
  mpptUnitPriceUsd: number;
  estimatedPvKwp: number;
  estimatedDailyGenKwh: number;
  usableBatteryKwh: number;
  autonomyDays: number;
  suggestedWiring: string;
  estimatedPergolaM2: number;
  estimatedSwingCoreUsd: number;
  rationale: string;
}

export interface BudgetLineItem {
  id: string;
  category:
    | 'Generación Solar'
    | 'Conversión y Almacenamiento'
    | 'Estructura Lastrada ABRAE'
    | 'Protecciones y Cableado Marino'
    | 'Distribución AC y Logística';
  equipment: string;
  explicitSpec: string;
  feedsWhat: string;
  quantity: number;
  unit: string;
  unitPriceUsd: number;
  marineProtection: string;
}

export interface RiskMitigationItem {
  id: string;
  riskDomain: string;
  coastalThreat: string;
  engineeringProof: string;
  quantitativeMargin: string;
  longTermSustainability: string;
}

export interface EnergyFlowStage {
  step: string;
  stageTitle: string;
  equipmentName: string;
  electricalValues: string;
  protectionAndCable: string;
  feedsTarget: string;
}

export interface ValidationPoint {
  id: string;
  indexLabel: string;
  title: string;
  advisorFocus: string;
  engineeringCriterion: string;
  currentMetrics: string;
  status: 'pendiente' | 'en_revision' | 'validado';
  reviewerNote: string;
}

export interface ScalabilityScenario {
  id: string;
  title: string;
  subtitle: string;
  residentsRange: string;
  dailyEnergyKwh: number;
  nominalLoadW: number;
  peakLoadW: number;
  recommendedPanels620W: number;
  arrayTopology: string;
  inverterConfig: string;
  batteryBank48VCount: number;
  mpptConfig: string;
  pergolaFootprintM2: number;
  abraeNotes: string;
  keyLoads: string[];
}

export interface SizingSummary {
  totalNominalW: number;
  totalPeakW: number;
  totalDailyWh: number;
  totalDailyKwh: number;
  phantomDailyWh: number;
  circuitBreakdown: Record<
    CircuitId,
    {
      nominalW: number;
      peakW: number;
      dailyWh: number;
      currentA120V: number;
      activeCount: number;
    }
  >;
  pvArrayWatts: number;
  pvArrayKwp: number;
  pvNoctWatts: number;
  pvNoctKw: number;
  pvDailyGenerationKwh: number;
  pvCoverageRatio: number;
  arrayVocV: number;
  arrayVmpV: number;
  arrayIscA: number;
  mpptCalculatedAmps: number;
  mpptSafetyAmps: number;
  mpptHeadroomAmps: number;
  mpptStringsSupported: number;
  mpptParallelArraysSupported: number;
  mpptTotalPanelsSupported: number;
  mpptSurplusPanels: number;
  batteryNominalKwh: number;
  batteryUsableKwh: number;
  autonomyDays: number;
  backupHoursAvailable: number;
  inverterSurgeHeadroomW: number;
  savingsVs715WUsd: number;
  instantSolarGenerationW: number;
  instantLoadW: number;
  netBatteryFlowW: number;
  estimatedSocPct: number;
}

export interface SceneHotspotInfo {
  id: string;
  title: string;
  subtitle: string;
  cameraPreset: CameraPresetId;
  phaseLabel: string;
  budgetUsd: number;
  budgetBreakdown: Array<{ item: string; priceUsd: number }>;
  previewImageUrl?: string;
  specs: Array<{ label: string; value: string }>;
  abraeNote: string;
}

