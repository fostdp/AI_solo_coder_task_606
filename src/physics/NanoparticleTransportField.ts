import { ScalarField } from './PhysicsField';
import type { NanoparticleData, Vessel } from '@/types';
import { GRID_CONFIG, NANOPARTICLE_PARAMS } from '@/utils/bioHeat';

export interface NanoparticleTransportParams {
  diffusionCoeff: number;
  convectionCoeff: number;
  clearanceRate: number;
  injectionRadius: number;
  baseConcentration: number;
}

export class NanoparticleTransportField extends ScalarField<NanoparticleData> {
  private params: NanoparticleTransportParams;
  private tumorMask: boolean[][];
  private vesselList: Vessel[];
  private concentrationField: number[][];
  private randomSeed: number;

  constructor(size: number, baseConcentration: number, vesselList: Vessel[]) {
    super('NanoparticleTransportField', size);
    this.vesselList = vesselList;
    this.params = {
      diffusionCoeff: NANOPARTICLE_PARAMS.diffusionCoeff,
      convectionCoeff: NANOPARTICLE_PARAMS.convectionCoeff,
      clearanceRate: NANOPARTICLE_PARAMS.clearanceRate,
      injectionRadius: NANOPARTICLE_PARAMS.injectionRadius,
      baseConcentration,
    };
    this.tumorMask = this.createTumorMask();
    this.concentrationField = [];
    this.randomSeed = 42;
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

  private seededRandom(seed: number): number {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }

  initialize(seed: number = 42): void {
    this.randomSeed = seed;
    const defaultData: NanoparticleData = {
      concentration: 0,
      gradientX: 0,
      gradientY: 0,
      flux: 0,
    };
    this.initializeData(defaultData);
    this.initializeDistribution();
  }

  private initializeDistribution(): void {
    const { centerX, centerY } = GRID_CONFIG;
    const { injectionRadius, baseConcentration } = this.params;
    let seed = this.randomSeed;

    this.concentrationField = [];

    for (let y = 0; y < this._size; y++) {
      const row: number[] = [];
      for (let x = 0; x < this._size; x++) {
        const dist = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));

        let concentration: number;
        if (dist <= injectionRadius) {
          const radialFactor = 1 - (dist / injectionRadius) * 0.5;
          seed++;
          const noise = 0.7 + this.seededRandom(seed) * 0.6;
          concentration = baseConcentration * radialFactor * noise;
        } else {
          const decay = Math.exp(-(dist - injectionRadius) / 8);
          concentration = baseConcentration * decay * 0.1;
        }

        const vesselClearance = this.calculateVesselClearance(x, y);
        concentration *= vesselClearance;

        row.push(concentration);
      }
      this.concentrationField.push(row);
    }

    this.updateDataFromConcentration();
  }

  private calculateVesselClearance(x: number, y: number): number {
    let clearance = 1.0;

    for (const vessel of this.vesselList) {
      const dist = this.distanceToVessel(x, y, vessel);
      if (dist < vessel.radius + 2) {
        clearance *= 0.7;
      }
    }

    return clearance;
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

  private updateDataFromConcentration(): void {
    for (let y = 0; y < this._size; y++) {
      for (let x = 0; x < this._size; x++) {
        const gradX = this.calculateGradientX(this.concentrationField, x, y);
        const gradY = this.calculateGradientY(this.concentrationField, x, y);
        const flux = -this.params.diffusionCoeff * (gradX + gradY);

        this._data[y][x] = {
          concentration: this.concentrationField[y][x],
          gradientX: gradX,
          gradientY: gradY,
          flux,
        };
      }
    }
  }

  step(dt: number, couplingData?: Record<string, unknown>): void {
    const temperatureField = couplingData?.temperature as number[][];

    if (temperatureField) {
      this.updateTransport(dt, temperatureField);
    } else {
      this.updateDiffusionOnly(dt);
    }

    this.updateTimestamp(dt);
  }

  private updateDiffusionOnly(dt: number): void {
    const newConc: number[][] = this.concentrationField.map((row) => [...row]);
    const scaledDiffusion = this.params.diffusionCoeff * 1e8;

    for (let y = 1; y < this._size - 1; y++) {
      for (let x = 1; x < this._size - 1; x++) {
        const laplacian = this.calculateLaplacian(this.concentrationField, x, y);
        const diffusionTerm = scaledDiffusion * laplacian;
        const clearanceTerm = -this.params.clearanceRate * this.concentrationField[y][x];

        const dC = (diffusionTerm + clearanceTerm) * dt;
        newConc[y][x] = Math.max(0, Math.min(20, this.concentrationField[y][x] + dC));
      }
    }

    this.concentrationField = newConc;
    this.updateDataFromConcentration();
  }

  private updateTransport(dt: number, temperatureField: number[][]): void {
    const newConc: number[][] = this.concentrationField.map((row) => [...row]);
    const scaledDiffusion = this.params.diffusionCoeff * 1e8;

    for (let y = 1; y < this._size - 1; y++) {
      for (let x = 1; x < this._size - 1; x++) {
        const laplacian = this.calculateLaplacian(this.concentrationField, x, y);
        const diffusionTerm = scaledDiffusion * laplacian;

        const tempGradX = this.calculateGradientX(temperatureField, x, y);
        const tempGradY = this.calculateGradientY(temperatureField, x, y);
        const concGradX = this.calculateGradientX(this.concentrationField, x, y);
        const concGradY = this.calculateGradientY(this.concentrationField, x, y);

        const convectionTerm = -this.params.convectionCoeff * (tempGradX * concGradX + tempGradY * concGradY);

        const vesselUptake = this.calculateVesselUptake(x, y);
        const clearanceTerm = -this.params.clearanceRate * this.concentrationField[y][x] - vesselUptake;

        const dC = (diffusionTerm + convectionTerm + clearanceTerm) * dt;
        newConc[y][x] = Math.max(0, Math.min(20, this.concentrationField[y][x] + dC));
      }
    }

    this.concentrationField = newConc;
    this.updateDataFromConcentration();
  }

  private calculateVesselUptake(x: number, y: number): number {
    let uptake = 0;

    for (const vessel of this.vesselList) {
      const dist = this.distanceToVessel(x, y, vessel);
      if (dist < vessel.radius + 2) {
        const influence = Math.exp(-dist / vessel.radius);
        uptake += vessel.flowRate * influence * 0.01;
      }
    }

    return uptake;
  }

  getConcentrationField(): number[][] {
    return this.concentrationField.map((row) => [...row]);
  }

  updateBaseConcentration(newConcentration: number): void {
    this.params.baseConcentration = newConcentration;
    if (this._initialized) {
      this.initializeDistribution();
    }
  }
}
