import express, { type Request, type Response } from 'express';
import type { SimulationRecord, TimeSeriesDataPoint, SimulationParams } from '../../src/types/index.js';
import { MultiPhysicsCoupler } from '../../src/physics/index.js';

const router = express.Router();

let simulationRecords: SimulationRecord[] = [];
let activeSimulations: Map<string, {
  coupler: MultiPhysicsCoupler;
  timeSeriesData: TimeSeriesDataPoint[];
  params: SimulationParams;
  startTime: number;
}> = new Map();

router.get('/records', (req: Request, res: Response) => {
  try {
    res.status(200).json({
      success: true,
      data: simulationRecords,
      count: simulationRecords.length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch records',
    });
  }
});

router.get('/records/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const record = simulationRecords.find((r) => r.id === id);

    if (!record) {
      return res.status(404).json({
        success: false,
        error: 'Record not found',
      });
    }

    res.status(200).json({
      success: true,
      data: record,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch record',
    });
  }
});

router.post('/records', (req: Request, res: Response) => {
  try {
    const record: SimulationRecord = req.body;

    if (!record.id || !record.timestamp || !record.finalParams) {
      return res.status(400).json({
        success: false,
        error: 'Invalid record data - missing required fields',
      });
    }

    simulationRecords = [record, ...simulationRecords].slice(0, 100);

    res.status(201).json({
      success: true,
      data: {
        id: record.id,
        timestamp: record.timestamp,
        finalScore: record.finalScore,
        hasThermalDoseData: !!record.thermalDoseMap && record.thermalDoseMap.length > 0,
        hasTemperatureData: !!record.temperatureMap && record.temperatureMap.length > 0,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to save record',
    });
  }
});

router.delete('/records', (req: Request, res: Response) => {
  try {
    simulationRecords = [];
    res.status(200).json({
      success: true,
      message: 'All records cleared',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to clear records',
    });
  }
});

router.delete('/records/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const initialCount = simulationRecords.length;
    simulationRecords = simulationRecords.filter((r) => r.id !== id);

    if (simulationRecords.length === initialCount) {
      return res.status(404).json({
        success: false,
        error: 'Record not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Record deleted',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete record',
    });
  }
});

router.post('/params/validate', (req: Request, res: Response) => {
  try {
    const { frequency, concentration } = req.body;

    const errors: string[] = [];

    if (frequency === undefined || frequency < 50 || frequency > 500) {
      errors.push('频率必须在50-500 kHz范围内');
    }

    if (concentration === undefined || concentration < 0.1 || concentration > 10) {
      errors.push('浓度必须在0.1-10.0 mg/mL范围内');
    }

    res.status(200).json({
      success: errors.length === 0,
      valid: errors.length === 0,
      errors,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to validate params',
    });
  }
});

router.get('/params/default', (req: Request, res: Response) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        frequency: 200,
        concentration: 3.0,
        frequencyRange: { min: 50, max: 500, step: 10 },
        concentrationRange: { min: 0.1, max: 10.0, step: 0.1 },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get default params',
    });
  }
});

router.post('/thermaldose/analyze', (req: Request, res: Response) => {
  try {
    const { thermalDoseMap, tumorMask } = req.body;

    if (!thermalDoseMap || !Array.isArray(thermalDoseMap)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid thermal dose map',
      });
    }

    let totalDose = 0;
    let maxDose = 0;
    let minDose = Infinity;
    let pointCount = 0;
    let effectivePoints = 0;

    const gridSize = thermalDoseMap.length;

    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const dose = thermalDoseMap[y]?.[x] || 0;
        const inTumor = tumorMask
          ? tumorMask[y]?.[x]
          : Math.sqrt(Math.pow(x - gridSize / 2, 2) + Math.pow(y - gridSize / 2, 2)) <= 12;

        if (inTumor) {
          totalDose += dose;
          pointCount++;
          if (dose > maxDose) maxDose = dose;
          if (dose < minDose) minDose = dose;
          if (dose >= 240) effectivePoints++;
        }
      }
    }

    const avgDose = pointCount > 0 ? totalDose / pointCount : 0;
    const effectiveRate = pointCount > 0 ? effectivePoints / pointCount : 0;

    let efficacy = 'insufficient';
    if (avgDose >= 240 && effectiveRate >= 0.8) {
      efficacy = 'excellent';
    } else if (avgDose >= 180 && effectiveRate >= 0.6) {
      efficacy = 'good';
    } else if (avgDose >= 120 && effectiveRate >= 0.4) {
      efficacy = 'moderate';
    }

    res.status(200).json({
      success: true,
      data: {
        averageDose: avgDose,
        maxDose,
        minDose: minDose === Infinity ? 0 : minDose,
        effectiveCoverageRate: effectiveRate,
        efficacy,
        isTherapeuticallyEffective: avgDose >= 240 && effectiveRate >= 0.7,
        recommendations: [
          efficacy === 'excellent'
            ? '热剂量分布均匀，治疗效果优秀'
            : efficacy === 'good'
            ? '热剂量基本达标，建议优化参数'
            : efficacy === 'moderate'
            ? '热剂量不足，建议提高磁场强度或延长治疗时间'
            : '热剂量严重不足，需调整治疗方案',
        ],
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to analyze thermal dose',
    });
  }
});

router.get('/thermaldose/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const record = simulationRecords.find((r) => r.id === id);

    if (!record) {
      return res.status(404).json({
        success: false,
        error: 'Record not found',
      });
    }

    if (!record.thermalDoseMap || record.thermalDoseMap.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No thermal dose data available for this record',
      });
    }

    res.status(200).json({
      success: true,
      data: {
        id: record.id,
        thermalDoseMap: record.thermalDoseMap,
        temperatureMap: record.temperatureMap,
        avgTumorDose: record.avgTumorDose,
        maxTumorDose: record.maxTumorDose,
        minTumorDose: record.minTumorDose,
        timestamp: record.timestamp,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch thermal dose data',
    });
  }
});

router.post('/simulation/start', (req: Request, res: Response) => {
  try {
    const { frequency, concentration, duration = 180 } = req.body;

    if (!frequency || !concentration) {
      return res.status(400).json({
        success: false,
        error: 'Frequency and concentration are required',
      });
    }

    const params: SimulationParams = { frequency, concentration };
    const coupler = new MultiPhysicsCoupler(params);
    coupler.initialize(42);

    const simulationId = Date.now().toString();
    activeSimulations.set(simulationId, {
      coupler,
      timeSeriesData: [],
      params,
      startTime: Date.now(),
    });

    res.status(200).json({
      success: true,
      data: {
        simulationId,
        params,
        duration,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to start simulation',
    });
  }
});

router.post('/simulation/step/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { steps = 1, dt = 0.1 } = req.body;

    const simulation = activeSimulations.get(id);
    if (!simulation) {
      return res.status(404).json({
        success: false,
        error: 'Simulation not found',
      });
    }

    const { coupler, timeSeriesData } = simulation;
    const gridSize = 60;
    const tumorRadius = 12;
    const centerX = 30;
    const centerY = 30;

    for (let i = 0; i < steps; i++) {
      coupler.step(dt);

      if (coupler.time % 1 < dt || i === steps - 1) {
        const state = coupler.getState();
        const tempField = state.temperatureField;

        let totalDose = 0;
        let maxDose = 0;
        let necroticCount = 0;
        let tumorCount = 0;
        let tumorCenterTemp = 37;
        let maxHealthyTemp = 37;

        for (let y = 0; y < gridSize; y++) {
          for (let x = 0; x < gridSize; x++) {
            const dist = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
            const point = tempField[y][x];

            if (dist <= tumorRadius) {
              tumorCount++;
              totalDose += point.thermalDose;
              if (point.thermalDose > maxDose) maxDose = point.thermalDose;
              if (point.necrotic) necroticCount++;
              if (x === centerX && y === centerY) tumorCenterTemp = point.temperature;
            } else {
              if (point.temperature > maxHealthyTemp) {
                maxHealthyTemp = point.temperature;
              }
            }
          }
        }

        timeSeriesData.push({
          time: coupler.time,
          avgCEM43: tumorCount > 0 ? totalDose / tumorCount : 0,
          maxCEM43: maxDose,
          necrosisFraction: tumorCount > 0 ? necroticCount / tumorCount : 0,
          tumorCenterTemp,
          maxHealthyTemp,
        });
      }
    }

    const latestData = timeSeriesData[timeSeriesData.length - 1];

    res.status(200).json({
      success: true,
      data: {
        simulationId: id,
        currentTime: coupler.time,
        latestData,
        timeSeriesData,
        temperatureField: coupler.getState().temperatureField,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to step simulation',
    });
  }
});

router.get('/simulation/:id/timeseries', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const simulation = activeSimulations.get(id);
    const record = simulationRecords.find((r) => r.id === id);

    let timeSeriesData: TimeSeriesDataPoint[] = [];

    if (simulation) {
      timeSeriesData = simulation.timeSeriesData;
    } else if (record?.timeSeriesData) {
      timeSeriesData = record.timeSeriesData;
    } else {
      return res.status(404).json({
        success: false,
        error: 'No time series data found',
      });
    }

    res.status(200).json({
      success: true,
      data: {
        simulationId: id,
        timeSeriesData,
        dataPoints: timeSeriesData.length,
        startTime: simulation?.startTime || record?.timestamp,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch time series data',
    });
  }
});

router.post('/simulation/:id/complete', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const simulation = activeSimulations.get(id);
    if (!simulation) {
      return res.status(404).json({
        success: false,
        error: 'Simulation not found',
      });
    }

    const { coupler, timeSeriesData, params } = simulation;
    const state = coupler.getState();
    const tempField = state.temperatureField;

    const gridSize = 60;
    const tumorRadius = 12;
    const centerX = 30;
    const centerY = 30;

    let totalDose = 0;
    let maxDose = 0;
    let minDose = Infinity;
    let tumorCount = 0;
    let necroticCount = 0;
    let healthyDamageCount = 0;
    let healthyCount = 0;
    let maxTemp = 37;

    const thermalDoseMap: number[][] = [];
    const temperatureMap: number[][] = [];

    for (let y = 0; y < gridSize; y++) {
      const doseRow: number[] = [];
      const tempRow: number[] = [];

      for (let x = 0; x < gridSize; x++) {
        const dist = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
        const point = tempField[y][x];

        doseRow.push(point.thermalDose);
        tempRow.push(point.temperature);

        if (point.temperature > maxTemp) maxTemp = point.temperature;

        if (dist <= tumorRadius) {
          tumorCount++;
          totalDose += point.thermalDose;
          if (point.thermalDose > maxDose) maxDose = point.thermalDose;
          if (point.thermalDose < minDose) minDose = point.thermalDose;
          if (point.necrotic) necroticCount++;
        } else {
          healthyCount++;
          if (point.temperature >= 45) healthyDamageCount++;
        }
      }

      thermalDoseMap.push(doseRow);
      temperatureMap.push(tempRow);
    }

    const necrosisRate = tumorCount > 0 ? necroticCount / tumorCount : 0;
    const damageRate = healthyCount > 0 ? healthyDamageCount / healthyCount : 0;
    const necrosisScore = necrosisRate * 70;
    const damageScore = damageRate * 100;
    const score = Math.max(0, Math.min(100, 30 + necrosisScore - damageScore));

    const record: SimulationRecord = {
      id,
      timestamp: Date.now(),
      finalParams: params,
      finalScore: score,
      tumorNecrosisRate: necrosisRate,
      healthyDamageRate: damageRate,
      maxTemperature: maxTemp,
      duration: coupler.time,
      thermalDoseMap,
      temperatureMap,
      avgTumorDose: tumorCount > 0 ? totalDose / tumorCount : 0,
      maxTumorDose: maxDose,
      minTumorDose: minDose === Infinity ? 0 : minDose,
      timeSeriesData,
    };

    simulationRecords = [record, ...simulationRecords].slice(0, 100);
    activeSimulations.delete(id);

    res.status(200).json({
      success: true,
      data: {
        record,
        summary: {
          score,
          necrosisRate,
          damageRate,
          avgDose: tumorCount > 0 ? totalDose / tumorCount : 0,
          maxDose,
          dataPoints: timeSeriesData.length,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to complete simulation',
    });
  }
});

router.delete('/simulation/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (activeSimulations.has(id)) {
      activeSimulations.delete(id);
      res.status(200).json({
        success: true,
        message: 'Simulation cancelled',
      });
    } else {
      res.status(404).json({
        success: false,
        error: 'Simulation not found',
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to cancel simulation',
    });
  }
});

export default router;
