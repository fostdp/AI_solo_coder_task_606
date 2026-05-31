export interface SimulationParams {
  frequency: number;
  concentration: number;
}

export interface Vessel {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  radius: number;
  flowRate: number;
  isArtery: boolean;
}

export interface TemperaturePoint {
  x: number;
  y: number;
  temperature: number;
  isTumor: boolean;
  necrotic: boolean;
  thermalDose: number;
  perfusionRate: number;
  nanoparticleConc: number;
  isVessel: boolean;
  vesselDistance: number;
}

export interface FieldData<T> {
  data: T[][];
  timestamp: number;
}

export interface IPhysicsField<T> {
  readonly name: string;
  initialize(seed?: number): void;
  step(dt: number, couplingData?: Record<string, unknown>): void;
  getData(): FieldData<T>;
  getValueAt(x: number, y: number): T;
}

export interface ElectromagneticData {
  sar: number;
  powerDensity: number;
  electricField: number;
}

export interface NanoparticleData {
  concentration: number;
  gradientX: number;
  gradientY: number;
  flux: number;
}

export interface BioHeatData {
  temperature: number;
  heatSource: number;
  heatSink: number;
  conductionFlux: number;
  perfusionFlux: number;
  vesselHeatSink: number;
  thermalDose: number;
  necrotic: boolean;
}

export interface CouplingData {
  electromagnetic: FieldData<ElectromagneticData>;
  nanoparticle: FieldData<NanoparticleData>;
  bioheat: FieldData<BioHeatData>;
}

export interface SimulationState {
  isRunning: boolean;
  isPaused: boolean;
  isFinished: boolean;
  timeElapsed: number;
  maxTime: number;
  params: SimulationParams;
  temperatureField: TemperaturePoint[][];
  tumorCenterTemp: number;
  maxHealthyTemp: number;
  avgThermalDose: number;
  tumorNecrosisRate: number;
  healthyDamageRate: number;
  score: number;
}

export interface TimeSeriesDataPoint {
  time: number;
  avgCEM43: number;
  maxCEM43: number;
  necrosisFraction: number;
  tumorCenterTemp: number;
  maxHealthyTemp: number;
}

export interface SimulationRecord {
  id: string;
  timestamp: number;
  finalParams: SimulationParams;
  finalScore: number;
  tumorNecrosisRate: number;
  healthyDamageRate: number;
  maxTemperature: number;
  duration: number;
  thermalDoseMap: number[][];
  temperatureMap: number[][];
  avgTumorDose: number;
  maxTumorDose: number;
  minTumorDose: number;
  timeSeriesData?: TimeSeriesDataPoint[];
}

export interface NanoparticleParams {
  diffusionCoeff: number;
  convectionCoeff: number;
  clearanceRate: number;
  injectionRadius: number;
}

export interface GridConfig {
  size: number;
  tumorRadius: number;
  centerX: number;
  centerY: number;
}

export interface BioHeatParams {
  baseTemperature: number;
  arterialTemperature: number;
  venousTemperature: number;
  thermalConductivity: number;
  density: number;
  specificHeat: number;
  basePerfusionRate: number;
  tumorPerfusionMultiplier: number;
  vesselPerfusionEnhancement: number;
  bloodDensity: number;
  bloodSpecificHeat: number;
  metabolicHeat: number;
  rfPowerBase: number;
  referenceFrequency: number;
  attenuationCoeff: number;
  necrosisThreshold: number;
  damageThreshold: number;
  vesselHeatSinkCoeff: number;
}
