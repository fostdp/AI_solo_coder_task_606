import { ElectromagneticField } from './ElectromagneticField';
import { NanoparticleTransportField } from './NanoparticleTransportField';
import { BioHeatField } from './BioHeatField';
import type { SimulationParams, Vessel, TemperaturePoint } from '@/types';
import { GRID_CONFIG, generateVesselNetwork } from '@/utils/bioHeat';

export interface MultiPhysicsState {
  time: number;
  temperatureField: TemperaturePoint[][];
  electromagnetic: ElectromagneticField;
  nanoparticle: NanoparticleTransportField;
  bioheat: BioHeatField;
}

export class MultiPhysicsCoupler {
  private _time: number;
  private _size: number;
  private _vesselList: Vessel[];
  private _simulationParams: SimulationParams;

  private _electromagneticField: ElectromagneticField;
  private _nanoparticleField: NanoparticleTransportField;
  private _bioHeatField: BioHeatField;

  private _initialized: boolean;
  private _tumorMask: boolean[][];

  constructor(params: SimulationParams) {
    this._size = GRID_CONFIG.size;
    this._simulationParams = params;
    this._time = 0;
    this._initialized = false;
    this._vesselList = [];
    this._tumorMask = [];

    this._electromagneticField = new ElectromagneticField(
      this._size,
      this._simulationParams,
      this._vesselList
    );
    this._nanoparticleField = new NanoparticleTransportField(
      this._size,
      this._simulationParams.concentration,
      this._vesselList
    );
    this._bioHeatField = new BioHeatField(this._size, this._vesselList);
  }

  initialize(seed: number = 42): void {
    this._time = 0;
    this._vesselList = generateVesselNetwork(seed);
    this._tumorMask = this.createTumorMask();

    this._electromagneticField = new ElectromagneticField(
      this._size,
      this._simulationParams,
      this._vesselList
    );
    this._nanoparticleField = new NanoparticleTransportField(
      this._size,
      this._simulationParams.concentration,
      this._vesselList
    );
    this._bioHeatField = new BioHeatField(this._size, this._vesselList);

    this._electromagneticField.initialize(seed);
    this._nanoparticleField.initialize(seed + 1000);
    this._bioHeatField.initialize(seed + 2000);

    this._initialized = true;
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

  step(dt: number): void {
    if (!this._initialized) {
      throw new Error('MultiPhysicsCoupler not initialized. Call initialize() first.');
    }

    const nanoparticleConc = this._nanoparticleField.getConcentrationField();

    this._electromagneticField.step(dt, {
      nanoparticleConcentration: nanoparticleConc,
    });

    const powerDensity = this._electromagneticField.getPowerDensityField();
    const temperatureField = this._bioHeatField.getTemperatureField();

    this._nanoparticleField.step(dt, {
      temperature: temperatureField,
      powerDensity: powerDensity,
    });

    this._bioHeatField.step(dt, {
      powerDensity: powerDensity,
      nanoparticleConcentration: nanoparticleConc,
    });

    this._time += dt;
  }

  getState(): MultiPhysicsState {
    if (!this._initialized) {
      throw new Error('MultiPhysicsCoupler not initialized. Call initialize() first.');
    }

    return {
      time: this._time,
      temperatureField: this.getTemperaturePoints(),
      electromagnetic: this._electromagneticField,
      nanoparticle: this._nanoparticleField,
      bioheat: this._bioHeatField,
    };
  }

  getTemperaturePoints(): TemperaturePoint[][] {
    const temperatureField = this._bioHeatField.getTemperatureField();
    const thermalDoseField = this._bioHeatField.getThermalDoseField();
    const perfusionField = this._bioHeatField.getPerfusionField();
    const concentrationField = this._nanoparticleField.getConcentrationField();

    const points: TemperaturePoint[][] = [];

    for (let y = 0; y < this._size; y++) {
      const row: TemperaturePoint[] = [];
      for (let x = 0; x < this._size; x++) {
        const bioHeatData = this._bioHeatField.getValueAt(x, y);
        const vesselDist = this.minDistanceToVessels(x, y);

        row.push({
          x,
          y,
          temperature: temperatureField[y][x],
          isTumor: this._tumorMask[y][x],
          necrotic: bioHeatData.necrotic,
          thermalDose: thermalDoseField[y][x],
          perfusionRate: perfusionField[y][x],
          nanoparticleConc: concentrationField[y][x],
          isVessel: vesselDist < 1.5,
          vesselDistance: vesselDist,
        });
      }
      points.push(row);
    }

    return points;
  }

  private minDistanceToVessels(x: number, y: number): number {
    let minDist = Infinity;

    for (const vessel of this._vesselList) {
      const dist = this.distanceToVessel(x, y, vessel);
      if (dist < minDist) {
        minDist = dist;
      }
    }

    return minDist;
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

  getVesselList(): Vessel[] {
    return [...this._vesselList];
  }

  updateParams(newParams: SimulationParams): void {
    this._simulationParams = newParams;
    this._electromagneticField.updateParams(newParams);
    this._nanoparticleField.updateBaseConcentration(newParams.concentration);
  }

  get time(): number {
    return this._time;
  }

  get initialized(): boolean {
    return this._initialized;
  }

  get electromagnetic(): ElectromagneticField {
    return this._electromagneticField;
  }

  get nanoparticle(): NanoparticleTransportField {
    return this._nanoparticleField;
  }

  get bioheat(): BioHeatField {
    return this._bioHeatField;
  }
}
