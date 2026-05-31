import { ScalarField } from './PhysicsField';
import type { ElectromagneticData, SimulationParams, Vessel } from '@/types';
import { GRID_CONFIG, BIO_HEAT_PARAMS } from '@/utils/bioHeat';

export interface ElectromagneticParams {
  frequency: number;
  referenceFrequency: number;
  basePower: number;
  attenuationCoeff: number;
  tumorEnhancement: number;
  healthyEnhancement: number;
}

export class ElectromagneticField extends ScalarField<ElectromagneticData> {
  private params: ElectromagneticParams;
  private simulationParams: SimulationParams;
  private tumorMask: boolean[][];
  private vesselList: Vessel[];

  constructor(size: number, simulationParams: SimulationParams, vesselList: Vessel[]) {
    super('ElectromagneticField', size);
    this.simulationParams = simulationParams;
    this.vesselList = vesselList;
    this.params = {
      frequency: simulationParams.frequency,
      referenceFrequency: BIO_HEAT_PARAMS.referenceFrequency,
      basePower: BIO_HEAT_PARAMS.rfPowerBase,
      attenuationCoeff: BIO_HEAT_PARAMS.attenuationCoeff,
      tumorEnhancement: 3.5,
      healthyEnhancement: 0.3,
    };
    this.tumorMask = this.createTumorMask();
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
    const defaultData: ElectromagneticData = {
      sar: 0,
      powerDensity: 0,
      electricField: 0,
    };
    this.initializeData(defaultData);
    this.calculateInitialField();
  }

  private calculateInitialField(): void {
    const { centerX, centerY } = GRID_CONFIG;

    for (let y = 0; y < this._size; y++) {
      for (let x = 0; x < this._size; x++) {
        const dist = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
        const isTumor = this.tumorMask[y][x];

        const frequencyFactor = this.params.frequency / this.params.referenceFrequency;
        const spatialAttenuation = Math.exp(-this.params.attenuationCoeff * dist);
        const tissueEnhancement = isTumor ? this.params.tumorEnhancement : this.params.healthyEnhancement;

        const vesselFactor = this.calculateVesselShielding(x, y);

        const electricField = this.calculateElectricField(x, y, dist);
        const powerDensity = this.params.basePower * frequencyFactor * spatialAttenuation * tissueEnhancement * vesselFactor;
        const sar = powerDensity * 1e-3;

        this._data[y][x] = {
          sar,
          powerDensity,
          electricField,
        };
      }
    }
  }

  private calculateElectricField(x: number, y: number, dist: number): number {
    const { centerX, centerY } = GRID_CONFIG;
    const phase = (x - centerX) * 0.1 + (y - centerY) * 0.1;
    const baseField = Math.sqrt(this.params.basePower) * Math.exp(-this.params.attenuationCoeff * dist * 0.5);
    return baseField * Math.cos(phase);
  }

  private calculateVesselShielding(x: number, y: number): number {
    let shielding = 1.0;

    for (const vessel of this.vesselList) {
      const dist = this.distanceToVessel(x, y, vessel);
      if (dist < vessel.radius + 1) {
        shielding *= 0.85;
      }
    }

    return shielding;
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
    const nanoparticleConc = couplingData?.nanoparticleConcentration as number[][];

    if (nanoparticleConc) {
      this.updateWithNanoparticles(nanoparticleConc);
    }

    this.updateTimestamp(dt);
  }

  private updateWithNanoparticles(nanoparticleConc: number[][]): void {
    const { centerX, centerY } = GRID_CONFIG;

    for (let y = 0; y < this._size; y++) {
      for (let x = 0; x < this._size; x++) {
        const dist = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
        const isTumor = this.tumorMask[y][x];

        const concFactor = nanoparticleConc[y][x] / this.simulationParams.concentration;
        const frequencyFactor = this.params.frequency / this.params.referenceFrequency;
        const spatialAttenuation = Math.exp(-this.params.attenuationCoeff * dist);
        const tissueEnhancement = isTumor ? this.params.tumorEnhancement : this.params.healthyEnhancement;
        const vesselFactor = this.calculateVesselShielding(x, y);

        const electricField = this.calculateElectricField(x, y, dist);
        const powerDensity = this.params.basePower * frequencyFactor * concFactor * spatialAttenuation * tissueEnhancement * vesselFactor;
        const sar = powerDensity * 1e-3;

        this._data[y][x] = {
          sar,
          powerDensity,
          electricField,
        };
      }
    }
  }

  updateParams(newParams: SimulationParams): void {
    this.simulationParams = newParams;
    this.params.frequency = newParams.frequency;
    if (this._initialized) {
      this.calculateInitialField();
    }
  }

  getSARField(): number[][] {
    return this._data.map((row) => row.map((d) => d.sar));
  }

  getPowerDensityField(): number[][] {
    return this._data.map((row) => row.map((d) => d.powerDensity));
  }
}
