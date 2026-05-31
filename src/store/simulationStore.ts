import { create } from 'zustand';
import type { SimulationState, SimulationParams, SimulationRecord } from '@/types';
import { calculateMetrics, calculateScore } from '@/utils/bioHeat';
import { MultiPhysicsCoupler } from '@/physics';

const MAX_SIMULATION_TIME = 180;
const TIME_STEP = 0.1;

interface SimulationStore extends SimulationState {
  nanoparticleField: number[][];
  thermalDoseMap: number[][];
  temperatureMap: number[][];
  avgTumorDose: number;
  maxTumorDose: number;
  minTumorDose: number;
  coupler: MultiPhysicsCoupler | null;
  setFrequency: (frequency: number) => void;
  setConcentration: (concentration: number) => void;
  startSimulation: () => void;
  pauseSimulation: () => void;
  resetSimulation: () => void;
  stepSimulation: () => void;
  getRecords: () => SimulationRecord[];
  saveRecord: () => void;
  clearRecords: () => void;
  initCoupler: () => void;
}

const initialParams: SimulationParams = {
  frequency: 200,
  concentration: 3.0,
};

const initialCoupler = new MultiPhysicsCoupler(initialParams);
initialCoupler.initialize(42);
const initialState = initialCoupler.getState();

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  isRunning: false,
  isPaused: false,
  isFinished: false,
  timeElapsed: 0,
  maxTime: MAX_SIMULATION_TIME,
  params: initialParams,
  temperatureField: initialState.temperatureField,
  nanoparticleField: initialState.nanoparticle.getConcentrationField(),
  tumorCenterTemp: 37.0,
  maxHealthyTemp: 37.0,
  avgThermalDose: 0,
  avgTumorDose: 0,
  maxTumorDose: 0,
  minTumorDose: 0,
  tumorNecrosisRate: 0,
  healthyDamageRate: 0,
  score: 0,
  thermalDoseMap: [],
  temperatureMap: [],
  coupler: initialCoupler,

  initCoupler: () => {
    const state = get();
    const newCoupler = new MultiPhysicsCoupler(state.params);
    newCoupler.initialize(42);
    const newState = newCoupler.getState();

    set({
      coupler: newCoupler,
      temperatureField: newState.temperatureField,
      nanoparticleField: newState.nanoparticle.getConcentrationField(),
    });
  },

  setFrequency: (frequency: number) => {
    set((state) => {
      const newParams = { ...state.params, frequency: Math.max(50, Math.min(500, frequency)) };
      if (state.coupler) {
        state.coupler.updateParams(newParams);
      }
      return { params: newParams };
    });
  },

  setConcentration: (concentration: number) => {
    set((state) => {
      const newParams = { ...state.params, concentration: Math.max(0.1, Math.min(10, concentration)) };
      if (state.coupler) {
        state.coupler.updateParams(newParams);
      }
      return { params: newParams };
    });
  },

  startSimulation: () => {
    set({ isRunning: true, isPaused: false });
  },

  pauseSimulation: () => {
    set({ isPaused: true });
  },

  resetSimulation: () => {
    const state = get();
    const newCoupler = new MultiPhysicsCoupler(state.params);
    newCoupler.initialize(42);
    const newState = newCoupler.getState();

    set({
      isRunning: false,
      isPaused: false,
      isFinished: false,
      timeElapsed: 0,
      temperatureField: newState.temperatureField,
      nanoparticleField: newState.nanoparticle.getConcentrationField(),
      tumorCenterTemp: 37.0,
      maxHealthyTemp: 37.0,
      avgThermalDose: 0,
      avgTumorDose: 0,
      maxTumorDose: 0,
      minTumorDose: 0,
      tumorNecrosisRate: 0,
      healthyDamageRate: 0,
      score: 0,
      thermalDoseMap: [],
      temperatureMap: [],
      coupler: newCoupler,
    });
  },

  stepSimulation: () => {
    const state = get();

    if (!state.isRunning || state.isPaused || state.isFinished || !state.coupler) {
      return;
    }

    const newTime = state.timeElapsed + TIME_STEP;

    state.coupler.step(TIME_STEP);
    const couplerState = state.coupler.getState();

    const newField = couplerState.temperatureField;
    const newNanoField = couplerState.nanoparticle.getConcentrationField();
    const metrics = calculateMetrics(newField);
    const score = calculateScore(metrics.tumorNecrosisRate, metrics.healthyDamageRate);

    if (newTime >= MAX_SIMULATION_TIME) {
      set({
        isRunning: false,
        isFinished: true,
        timeElapsed: MAX_SIMULATION_TIME,
        temperatureField: newField,
        nanoparticleField: newNanoField,
        ...metrics,
        score,
      });
    } else {
      set({
        timeElapsed: newTime,
        temperatureField: newField,
        nanoparticleField: newNanoField,
        ...metrics,
        score,
      });
    }
  },

  getRecords: (): SimulationRecord[] => {
    const stored = localStorage.getItem('simulation_records');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return [];
      }
    }
    return [];
  },

  saveRecord: () => {
    const state = get();
    const records = state.getRecords();

    const newRecord: SimulationRecord = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      finalParams: { ...state.params },
      finalScore: state.score,
      tumorNecrosisRate: state.tumorNecrosisRate,
      healthyDamageRate: state.healthyDamageRate,
      maxTemperature: state.tumorCenterTemp,
      duration: state.timeElapsed,
      thermalDoseMap: state.thermalDoseMap,
      temperatureMap: state.temperatureMap,
      avgTumorDose: state.avgTumorDose,
      maxTumorDose: state.maxTumorDose,
      minTumorDose: state.minTumorDose,
    };

    const updatedRecords = [newRecord, ...records].slice(0, 20);
    localStorage.setItem('simulation_records', JSON.stringify(updatedRecords));
  },

  clearRecords: () => {
    localStorage.removeItem('simulation_records');
  },
}));
