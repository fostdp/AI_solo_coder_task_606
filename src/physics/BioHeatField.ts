import { ScalarField } from './PhysicsField';
import type { BioHeatData, Vessel } from '@/types';
import { GRID_CONFIG, BIO_HEAT_PARAMS } from '@/utils/bioHeat';

export interface BioHeatSolverParams {
  baseTemperature: number;
  arterialTemperature: number;
  thermalConductivity: number;
  density: number;
  specificHeat: number;
  basePerfusionRate: number;
  tumorPerfusionMultiplier: number;
  vesselPerfusionEnhancement: number;
  bloodDensity: number;
  bloodSpecificHeat: number;
  metabolicHeat: number;
  necrosisThreshold: number;
  vesselHeatSinkCoeff: number;
}

export interface DiscreteVesselSource {
  vessel: Vessel;
  heatRate: number;
  sourcePoints: { x: number; y: number; strength: number }[];
}

export class BioHeatField extends ScalarField<BioHeatData> {
  private params: BioHeatSolverParams;
  private tumorMask: boolean[][];
  private vesselList: Vessel[];
  private temperatureField: number[][];
  private perfusionField: number[][];
  private discreteVesselSources: DiscreteVesselSource[];
  private thermalDoseField: number[][];

  constructor(size: number, vesselList: Vessel[]) {
    super('BioHeatField', size);
    this.vesselList = vesselList;
    this.params = {
      baseTemperature: BIO_HEAT_PARAMS.baseTemperature,
      arterialTemperature: BIO_HEAT_PARAMS.arterialTemperature,
      thermalConductivity: BIO_HEAT_PARAMS.thermalConductivity,
      density: BIO_HEAT_PARAMS.density,
      specificHeat: BIO_HEAT_PARAMS.specificHeat,
      basePerfusionRate: BIO_HEAT_PARAMS.basePerfusionRate,
      tumorPerfusionMultiplier: BIO_HEAT_PARAMS.tumorPerfusionMultiplier,
      vesselPerfusionEnhancement: BIO_HEAT_PARAMS.vesselPerfusionEnhancement,
      bloodDensity: BIO_HEAT_PARAMS.bloodDensity,
      bloodSpecificHeat: BIO_HEAT_PARAMS.bloodSpecificHeat,
      metabolicHeat: BIO_HEAT_PARAMS.metabolicHeat,
      necrosisThreshold: BIO_HEAT_PARAMS.necrosisThreshold,
      vesselHeatSinkCoeff: BIO_HEAT_PARAMS.vesselHeatSinkCoeff,
    };
    this.tumorMask = this.createTumorMask();
    this.temperatureField = [];
    this.perfusionField = [];
    this.thermalDoseField = [];
    this.discreteVesselSources = [];
  }

  private createTumorMask(): boolean[][] {
    const { size, tumorRadius, centerX, centerY } = GRID_CONFIG;
    const mask: boolean[][] = [];

    for (let y = 0; y < size; y++) {
      const row: boolean[] = [];
      for (let x = 0; x < size; x++) {
        const dist = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
        row.push(dist <= tumorRadius);
      }
      mask.push(row);
    }

    return mask;
  }

  initialize(seed?: number): void {
    const defaultData: BioHeatData = {
      temperature: this.params.baseTemperature,
      heatSource: 0,
      heatSink: 0,
      conductionFlux: 0,
      perfusionFlux: 0,
      vesselHeatSink: 0,
      thermalDose: 0,
      necrotic: false,
    };
    this.initializeData(defaultData);
    this.initializeTemperature();
    this.initializePerfusion();
    this.initializeDiscreteVesselSources();
    this.initializeThermalDose();
  }

  private initializeTemperature(): void {
    this.temperatureField = [];
    for (let y = 0; y < this._size; y++) {
      const row: number[] = [];
      for (let x = 0; x < this._size; x++) {
        row.push(this.params.baseTemperature);
      }
      this.temperatureField.push(row);
    }
  }

  private initializePerfusion(): void {
    this.perfusionField = [];
    for (let y = 0; y < this._size; y++) {
      const row: number[] = [];
      for (let x = 0; x < this._size; x++) {
        const isTumor = this.tumorMask[y][x];
        const perfusion = this.calculatePerfusionRate(x, y, isTumor);
        row.push(perfusion);
      }
      this.perfusionField.push(row);
    }
  }

  private calculatePerfusionRate(x: number, y: number, isTumor: boolean): number {
    let perfusion = this.params.basePerfusionRate;

    if (isTumor) {
      perfusion *= this.params.tumorPerfusionMultiplier;
    }

    const { distance } = this.minDistanceToVessels(x, y);
    const vesselInfluence = Math.exp(-distance / 3);
    perfusion += this.params.basePerfusionRate * this.params.vesselPerfusionEnhancement * vesselInfluence;

    return perfusion;
  }

  private initializeDiscreteVesselSources(): void {
    this.discreteVesselSources = [];

    for (const vessel of this.vesselList) {
      const sourcePoints = this.generateVesselSourcePoints(vessel);
      const heatRate = this.calculateVesselHeatRate(vessel);

      this.discreteVesselSources.push({
        vessel,
        heatRate,
        sourcePoints,
      });
    }
  }

  private generateVesselSourcePoints(vessel: Vessel): { x: number; y: number; strength: number }[] {
    const points: { x: number; y: number; strength: number }[] = [];
    const { x1, y1, x2, y2 } = vessel;
    const length = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    const numPoints = Math.max(3, Math.floor(length / 2));

    for (let i = 0; i <= numPoints; i++) {
      const t = i / numPoints;
      const x = Math.round(x1 + t * (x2 - x1));
      const y = Math.round(y1 + t * (y2 - y1));

      if (this.isInBounds(x, y)) {
        const strength = vessel.flowRate * vessel.radius;
        points.push({ x, y, strength });
      }
    }

    return points;
  }

  private calculateVesselHeatRate(vessel: Vessel): number {
    const tempDiff = this.params.arterialTemperature - this.params.baseTemperature;
    const bloodHeatCapacity = this.params.bloodDensity * this.params.bloodSpecificHeat;
    return vessel.flowRate * bloodHeatCapacity * tempDiff * this.params.vesselHeatSinkCoeff;
  }

  private initializeThermalDose(): void {
    this.thermalDoseField = [];
    for (let y = 0; y < this._size; y++) {
      const row: number[] = [];
      for (let x = 0; x < this._size; x++) {
        row.push(0);
      }
      this.thermalDoseField.push(row);
    }
  }

  private minDistanceToVessels(x: number, y: number): { distance: number; nearestVessel: Vessel | null } {
    let minDist = Infinity;
    let nearest: Vessel | null = null;

    for (const vessel of this.vesselList) {
      const dist = this.distanceToVessel(x, y, vessel);
      if (dist < minDist) {
        minDist = dist;
        nearest = vessel;
      }
    }

    return { distance: minDist, nearestVessel: nearest };
  }

  private distanceToVessel(x: number, y: number, vessel: Vessel): number {
    const { x1, y1, x2, y2 } = vessel;

    const A = x - x1;
    const B = y - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = lenSq !== 0 ? dot / lenSq : -1;

    let xx, yy;

    if (param < 0) {
      xx = x1;
      yy = y1;
    } else if (param > 1) {
      xx = x2;
      yy = y2;
    } else {
      xx = x1 + param * C;
      yy = y1 + param * D;
    }

    const dx = x - xx;
    const dy = y - yy;
    return Math.sqrt(dx * dx + dy * dy);
  }

  step(dt: number, couplingData?: Record<string, unknown>): void {
    const powerDensity = couplingData?.powerDensity as number[][];

    this.updateTemperature(dt, powerDensity);
    this.updateThermalDose(dt);
    this.updateBioHeatData();
    this.updateTimestamp(dt);
  }

  private updateTemperature(dt: number, powerDensity?: number[][]): void {
    const newTemp: number[][] = this.temperatureField.map((row) => [...row]);

    const alpha = this.params.thermalConductivity / (this.params.density * this.params.specificHeat);
    const metabolicTerm = this.params.metabolicHeat / (this.params.density * this.params.specificHeat);

    for (let y = 0; y < this._size; y++) {
      for (let x = 0; x < this._size; x++) {
        const laplacian = this.calculateLaplacian(this.temperatureField, x, y);
        const conductionTerm = alpha * laplacian;

        const localPerfusion = this.perfusionField[y][x];
        const bloodTerm =
          (localPerfusion * this.params.bloodDensity * this.params.bloodSpecificHeat) /
          (this.params.density * this.params.specificHeat);
        const perfusionTerm = bloodTerm * (this.params.arterialTemperature - this.temperatureField[y][x]);

        const vesselSink = this.calculateDiscreteVesselHeatSink(x, y, this.temperatureField[y][x]);
        const vesselSinkTerm = vesselSink / (this.params.density * this.params.specificHeat);

        let rfTerm = 0;
        if (powerDensity) {
          rfTerm = powerDensity[y][x] / (this.params.density * this.params.specificHeat);
        }

        const dT = (conductionTerm + perfusionTerm + metabolicTerm + rfTerm - vesselSinkTerm) * dt;

        newTemp[y][x] = Math.max(35, Math.min(90, this.temperatureField[y][x] + dT));
      }
    }

    this.temperatureField = newTemp;
  }

  private calculateDiscreteVesselHeatSink(x: number, y: number, temperature: number): number {
    let totalSink = 0;

    for (const source of this.discreteVesselSources) {
      for (const point of source.sourcePoints) {
        const dist = Math.sqrt(Math.pow(x - point.x, 2) + Math.pow(y - point.y, 2));
        if (dist < source.vessel.radius + 3) {
          const influence = Math.exp(-dist / source.vessel.radius) * point.strength;
          const heatFlow = this.params.vesselHeatSinkCoeff * influence * (temperature - this.params.arterialTemperature);
          totalSink += heatFlow;
        }
      }
    }

    return totalSink;
  }

  private updateThermalDose(dt: number): void {
    for (let y = 0; y < this._size; y++) {
      for (let x = 0; x < this._size; x++) {
        const temp = this.temperatureField[y][x];
        const doseFactor = temp > 43 ? 0.5 : 0.25;
        const cem43Increment = Math.pow(doseFactor, 43 - temp) * (dt / 60);
        this.thermalDoseField[y][x] += cem43Increment;
      }
    }
  }

  private updateBioHeatData(): void {
    const alpha = this.params.thermalConductivity / (this.params.density * this.params.specificHeat);
    const metabolicTerm = this.params.metabolicHeat / (this.params.density * this.params.specificHeat);

    for (let y = 0; y < this._size; y++) {
      for (let x = 0; x < this._size; x++) {
        const temp = this.temperatureField[y][x];
        const isTumor = this.tumorMask[y][x];

        const laplacian = this.calculateLaplacian(this.temperatureField, x, y);
        const conductionFlux = alpha * laplacian;

        const localPerfusion = this.perfusionField[y][x];
        const bloodTerm =
          (localPerfusion * this.params.bloodDensity * this.params.bloodSpecificHeat) /
          (this.params.density * this.params.specificHeat);
        const perfusionFlux = bloodTerm * (this.params.arterialTemperature - temp);

        const vesselHeatSink = this.calculateDiscreteVesselHeatSink(x, y, temp);
        const vesselSinkTerm = vesselHeatSink / (this.params.density * this.params.specificHeat);

        const heatSource = metabolicTerm;
        const heatSink = vesselSinkTerm;

        const necrotic = isTumor && temp >= this.params.necrosisThreshold && this.thermalDoseField[y][x] > 10;

        this._data[y][x] = {
          temperature: temp,
          heatSource,
          heatSink,
          conductionFlux,
          perfusionFlux,
          vesselHeatSink,
          thermalDose: this.thermalDoseField[y][x],
          necrotic,
        };
      }
    }
  }

  getTemperatureField(): number[][] {
    return this.temperatureField.map((row) => [...row]);
  }

  getThermalDoseField(): number[][] {
    return this.thermalDoseField.map((row) => [...row]);
  }

  getPerfusionField(): number[][] {
    return this.perfusionField.map((row) => [...row]);
  }

  getDiscreteVesselSources(): DiscreteVesselSource[] {
    return [...this.discreteVesselSources];
  }

  getTemperatureAt(x: number, y: number): number {
    return this.isInBounds(x, y) ? this.temperatureField[y][x] : 37;
  }
}
