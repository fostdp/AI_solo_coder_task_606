import type {
  TemperaturePoint,
  SimulationParams,
  GridConfig,
  BioHeatParams,
  Vessel,
  NanoparticleParams,
} from '@/types';

export const GRID_CONFIG: GridConfig = {
  size: 60,
  tumorRadius: 12,
  centerX: 30,
  centerY: 30,
};

export const BIO_HEAT_PARAMS: BioHeatParams = {
  baseTemperature: 37.0,
  arterialTemperature: 37.0,
  venousTemperature: 37.5,
  thermalConductivity: 0.5,
  density: 1060,
  specificHeat: 3600,
  basePerfusionRate: 0.002,
  tumorPerfusionMultiplier: 2.5,
  vesselPerfusionEnhancement: 5.0,
  bloodDensity: 1060,
  bloodSpecificHeat: 3600,
  metabolicHeat: 400,
  rfPowerBase: 50000,
  referenceFrequency: 100,
  attenuationCoeff: 0.08,
  necrosisThreshold: 43.0,
  damageThreshold: 45.0,
  vesselHeatSinkCoeff: 15000,
};

export const NANOPARTICLE_PARAMS: NanoparticleParams = {
  diffusionCoeff: 1e-10,
  convectionCoeff: 0.001,
  clearanceRate: 0.0001,
  injectionRadius: 8,
};

let vessels: Vessel[] = [];

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export function generateVesselNetwork(seed: number = 42): Vessel[] {
  const { size, centerX, centerY, tumorRadius } = GRID_CONFIG;
  const newVessels: Vessel[] = [];
  let randomSeed = seed;

  const mainArteries = [
    { x1: 0, y1: 10, x2: size - 1, y2: 10 },
    { x1: 0, y1: 30, x2: size - 1, y2: 30 },
    { x1: 0, y1: 50, x2: size - 1, y2: 50 },
    { x1: 10, y1: 0, x2: 10, y2: size - 1 },
    { x1: 30, y1: 0, x2: 30, y2: size - 1 },
    { x1: 50, y1: 0, x2: 50, y2: size - 1 },
  ];

  mainArteries.forEach((v, i) => {
    newVessels.push({
      ...v,
      radius: 2.5,
      flowRate: 0.01,
      isArtery: true,
    });
  });

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const dist = tumorRadius + 8;
    const startX = centerX + Math.cos(angle) * dist;
    const startY = centerY + Math.sin(angle) * dist;
    const endX = centerX + Math.cos(angle) * (dist + 12);
    const endY = centerY + Math.sin(angle) * (dist + 12);

    newVessels.push({
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      radius: 1.5,
      flowRate: 0.005,
      isArtery: true,
    });
  }

  for (let i = 0; i < 12; i++) {
    randomSeed++;
    const angle = (i / 12) * Math.PI * 2 + seededRandom(randomSeed) * 0.3;
    randomSeed++;
    const dist = tumorRadius + 3 + seededRandom(randomSeed) * 5;
    randomSeed++;
    const startX = centerX + Math.cos(angle) * dist;
    const startY = centerY + Math.sin(angle) * dist;
    randomSeed++;
    const endX = centerX + Math.cos(angle + 0.5) * (dist + 6 + seededRandom(randomSeed) * 4);
    randomSeed++;
    const endY = centerY + Math.sin(angle + 0.5) * (dist + 6 + seededRandom(randomSeed) * 4);

    newVessels.push({
      x1: startX,
      y1: startY,
      x2: endX,
      y2: endY,
      radius: 0.8,
      flowRate: 0.002,
      isArtery: false,
    });
  }

  return newVessels;
}

export function distanceToVessel(x: number, y: number, vessel: Vessel): number {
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

export function minDistanceToVessels(x: number, y: number, vesselList: Vessel[]): {
  distance: number;
  nearestVessel: Vessel | null;
} {
  let minDist = Infinity;
  let nearest: Vessel | null = null;

  for (const vessel of vesselList) {
    const dist = distanceToVessel(x, y, vessel);
    if (dist < minDist) {
      minDist = dist;
      nearest = vessel;
    }
  }

  return { distance: minDist, nearestVessel: nearest };
}

export function calculatePerfusionRate(
  x: number,
  y: number,
  isTumor: boolean,
  vesselList: Vessel[]
): number {
  const { basePerfusionRate, tumorPerfusionMultiplier, vesselPerfusionEnhancement } = BIO_HEAT_PARAMS;

  let perfusion = basePerfusionRate;

  if (isTumor) {
    perfusion *= tumorPerfusionMultiplier;
  }

  const { distance } = minDistanceToVessels(x, y, vesselList);
  const vesselInfluence = Math.exp(-distance / 3);
  perfusion += basePerfusionRate * vesselPerfusionEnhancement * vesselInfluence;

  return perfusion;
}

export function initializeNanoparticleDistribution(
  baseConcentration: number,
  seed: number = 42
): number[][] {
  const { size, centerX, centerY } = GRID_CONFIG;
  const { injectionRadius } = NANOPARTICLE_PARAMS;
  const distribution: number[][] = [];
  let randomSeed = seed;

  for (let y = 0; y < size; y++) {
    const row: number[] = [];
    for (let x = 0; x < size; x++) {
      const dist = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));

      if (dist <= injectionRadius) {
        const radialFactor = 1 - (dist / injectionRadius) * 0.5;
        randomSeed++;
        const noise = 0.7 + seededRandom(randomSeed) * 0.6;
        row.push(baseConcentration * radialFactor * noise);
      } else {
        const decay = Math.exp(-(dist - injectionRadius) / 8);
        row.push(baseConcentration * decay * 0.1);
      }
    }
    distribution.push(row);
  }

  return distribution;
}

export function updateNanoparticleDistribution(
  distribution: number[][],
  temperatureField: TemperaturePoint[][],
  dt: number
): number[][] {
  const { size } = GRID_CONFIG;
  const { diffusionCoeff, convectionCoeff, clearanceRate } = NANOPARTICLE_PARAMS;

  const newDist: number[][] = distribution.map((row) => [...row]);
  const scaledDiffusion = diffusionCoeff * 1e8;

  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const point = temperatureField[y][x];

      const laplacian =
        distribution[y][x - 1] +
        distribution[y][x + 1] +
        distribution[y - 1][x] +
        distribution[y + 1][x] -
        4 * distribution[y][x];

      const diffusionTerm = scaledDiffusion * laplacian;

      const tempGradX = (temperatureField[y][x + 1].temperature - temperatureField[y][x - 1].temperature) / 2;
      const tempGradY = (temperatureField[y + 1][x].temperature - temperatureField[y - 1][x].temperature) / 2;
      const concGradX = (distribution[y][x + 1] - distribution[y][x - 1]) / 2;
      const concGradY = (distribution[y + 1][x] - distribution[y - 1][x]) / 2;

      const convectionTerm = -convectionCoeff * (tempGradX * concGradX + tempGradY * concGradY);

      const clearanceTerm = -clearanceRate * distribution[y][x];

      const dC = (diffusionTerm + convectionTerm + clearanceTerm) * dt;

      newDist[y][x] = Math.max(0, Math.min(20, distribution[y][x] + dC));
    }
  }

  return newDist;
}

export function calculateRFPower(
  x: number,
  y: number,
  params: SimulationParams,
  isTumor: boolean,
  nanoparticleConc: number
): number {
  const { centerX, centerY } = GRID_CONFIG;
  const { rfPowerBase, referenceFrequency, attenuationCoeff } = BIO_HEAT_PARAMS;
  const { frequency } = params;

  const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));

  const frequencyFactor = frequency / referenceFrequency;
  const concentrationFactor = nanoparticleConc / params.concentration;
  const spatialAttenuation = Math.exp(-attenuationCoeff * distance);

  const tumorEnhancement = isTumor ? 3.5 : 0.3;

  return rfPowerBase * frequencyFactor * concentrationFactor * spatialAttenuation * tumorEnhancement;
}

export function calculateVesselHeatSink(
  x: number,
  y: number,
  temperature: number,
  vesselList: Vessel[]
): number {
  const { arterialTemperature, vesselHeatSinkCoeff } = BIO_HEAT_PARAMS;

  let totalSink = 0;

  for (const vessel of vesselList) {
    const dist = distanceToVessel(x, y, vessel);

    if (dist < vessel.radius + 3) {
      const influence = Math.exp(-dist / vessel.radius);
      const heatFlow = vesselHeatSinkCoeff * vessel.flowRate * influence * (temperature - arterialTemperature);
      totalSink += heatFlow;
    }
  }

  return totalSink;
}

export function calculateLaplacian(
  field: TemperaturePoint[][],
  x: number,
  y: number
): number {
  const { size } = GRID_CONFIG;

  const temp = field[y][x].temperature;

  let sum = 0;
  let count = 0;

  if (x > 0) {
    sum += field[y][x - 1].temperature - temp;
    count++;
  }
  if (x < size - 1) {
    sum += field[y][x + 1].temperature - temp;
    count++;
  }
  if (y > 0) {
    sum += field[y - 1][x].temperature - temp;
    count++;
  }
  if (y < size - 1) {
    sum += field[y + 1][x].temperature - temp;
    count++;
  }

  return sum / Math.max(count, 1);
}

export function initializeTemperatureField(
  baseConcentration: number,
  seed: number = 42
): {
  temperatureField: TemperaturePoint[][];
  nanoparticleField: number[][];
} {
  const { size, tumorRadius, centerX, centerY } = GRID_CONFIG;
  const { baseTemperature } = BIO_HEAT_PARAMS;

  vessels = generateVesselNetwork(seed);

  const nanoparticleField = initializeNanoparticleDistribution(baseConcentration, seed + 1000);

  const temperatureField: TemperaturePoint[][] = [];

  for (let y = 0; y < size; y++) {
    const row: TemperaturePoint[] = [];
    for (let x = 0; x < size; x++) {
      const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
      const isTumor = distance <= tumorRadius;
      const { distance: vesselDist } = minDistanceToVessels(x, y, vessels);

      const perfusionRate = calculatePerfusionRate(x, y, isTumor, vessels);

      row.push({
        x,
        y,
        temperature: baseTemperature,
        isTumor,
        necrotic: false,
        thermalDose: 0,
        perfusionRate,
        nanoparticleConc: nanoparticleField[y][x],
        isVessel: vesselDist < 1.5,
        vesselDistance: vesselDist,
      });
    }
    temperatureField.push(row);
  }

  return { temperatureField, nanoparticleField };
}

export function updateTemperatureField(
  field: TemperaturePoint[][],
  nanoparticleField: number[][],
  params: SimulationParams,
  dt: number
): {
  temperatureField: TemperaturePoint[][];
  nanoparticleField: number[][];
} {
  const { size } = GRID_CONFIG;
  const {
    thermalConductivity,
    density,
    specificHeat,
    bloodDensity,
    bloodSpecificHeat,
    arterialTemperature,
    metabolicHeat,
    necrosisThreshold,
  } = BIO_HEAT_PARAMS;

  const newNanoparticleField = updateNanoparticleDistribution(nanoparticleField, field, dt);

  const newField: TemperaturePoint[][] = field.map((row, y) =>
    row.map((point, x) => ({
      ...point,
      nanoparticleConc: newNanoparticleField[y][x],
    }))
  );

  const alpha = thermalConductivity / (density * specificHeat);
  const metabolicTerm = metabolicHeat / (density * specificHeat);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const point = newField[y][x];

      const laplacian = calculateLaplacian(field, x, y);
      const conductionTerm = alpha * laplacian;

      const localPerfusion = point.perfusionRate;
      const bloodTerm =
        (localPerfusion * bloodDensity * bloodSpecificHeat) / (density * specificHeat);
      const perfusionTerm = bloodTerm * (arterialTemperature - point.temperature);

      const vesselSink = calculateVesselHeatSink(x, y, point.temperature, vessels);
      const vesselSinkTerm = vesselSink / (density * specificHeat);

      const rfPower = calculateRFPower(
        x,
        y,
        params,
        point.isTumor,
        point.nanoparticleConc
      );
      const rfTerm = rfPower / (density * specificHeat);

      const dT =
        (conductionTerm + perfusionTerm + metabolicTerm + rfTerm - vesselSinkTerm) * dt;

      newField[y][x].temperature = Math.max(35, Math.min(90, point.temperature + dT));

      const doseFactor = point.temperature > 43 ? 0.5 : 0.25;
      const cem43Increment = Math.pow(doseFactor, 43 - point.temperature) * (dt / 60);
      newField[y][x].thermalDose = point.thermalDose + cem43Increment;

      if (point.isTumor) {
        newField[y][x].necrotic =
          point.temperature >= necrosisThreshold && point.thermalDose > 10;
      }
    }
  }

  return { temperatureField: newField, nanoparticleField: newNanoparticleField };
}

export function calculateMetrics(field: TemperaturePoint[][]): {
  tumorCenterTemp: number;
  maxHealthyTemp: number;
  avgThermalDose: number;
  tumorNecrosisRate: number;
  healthyDamageRate: number;
  avgTumorDose: number;
  maxTumorDose: number;
  minTumorDose: number;
  thermalDoseMap: number[][];
  temperatureMap: number[][];
} {
  const { size, tumorRadius, centerX, centerY } = GRID_CONFIG;
  const { necrosisThreshold, damageThreshold } = BIO_HEAT_PARAMS;

  let tumorCenterTemp = 37;
  let maxHealthyTemp = 37;
  let totalThermalDose = 0;
  let totalTumorDose = 0;
  let maxTumorDose = 0;
  let minTumorDose = Infinity;
  let tumorPoints = 0;
  let necroticPoints = 0;
  let healthyPoints = 0;
  let damagedPoints = 0;
  let doseCount = 0;

  const thermalDoseMap: number[][] = [];
  const temperatureMap: number[][] = [];

  for (let y = 0; y < size; y++) {
    const doseRow: number[] = [];
    const tempRow: number[] = [];

    for (let x = 0; x < size; x++) {
      const point = field[y][x];
      const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));

      doseRow.push(point.thermalDose);
      tempRow.push(point.temperature);

      if (distance <= tumorRadius) {
        if (x === centerX && y === centerY) {
          tumorCenterTemp = point.temperature;
        }
        tumorPoints++;
        if (point.necrotic) {
          necroticPoints++;
        }
        totalThermalDose += point.thermalDose;
        totalTumorDose += point.thermalDose;
        doseCount++;

        if (point.thermalDose > maxTumorDose) {
          maxTumorDose = point.thermalDose;
        }
        if (point.thermalDose < minTumorDose) {
          minTumorDose = point.thermalDose;
        }
      } else {
        healthyPoints++;
        if (point.temperature > maxHealthyTemp) {
          maxHealthyTemp = point.temperature;
        }
        if (point.temperature >= damageThreshold) {
          damagedPoints++;
        }
      }
    }

    thermalDoseMap.push(doseRow);
    temperatureMap.push(tempRow);
  }

  return {
    tumorCenterTemp,
    maxHealthyTemp,
    avgThermalDose: doseCount > 0 ? totalThermalDose / doseCount : 0,
    tumorNecrosisRate: tumorPoints > 0 ? necroticPoints / tumorPoints : 0,
    healthyDamageRate: healthyPoints > 0 ? damagedPoints / healthyPoints : 0,
    avgTumorDose: tumorPoints > 0 ? totalTumorDose / tumorPoints : 0,
    maxTumorDose,
    minTumorDose: minTumorDose === Infinity ? 0 : minTumorDose,
    thermalDoseMap,
    temperatureMap,
  };
}

export function calculateScore(
  tumorNecrosisRate: number,
  healthyDamageRate: number
): number {
  const necrosisWeight = 70;
  const damagePenalty = 100;

  const necrosisScore = tumorNecrosisRate * necrosisWeight;
  const damageScore = healthyDamageRate * damagePenalty;

  const baseScore = 30;
  const totalScore = baseScore + necrosisScore - damageScore;

  return Math.max(0, Math.min(100, totalScore));
}

export function temperatureToColor(temperature: number): string {
  const minTemp = 35;
  const maxTemp = 75;

  const normalized = Math.max(0, Math.min(1, (temperature - minTemp) / (maxTemp - minTemp)));

  if (normalized < 0.25) {
    const t = normalized / 0.25;
    return `rgb(${Math.round(0 + t * 0)}, ${Math.round(50 + t * 205)}, ${Math.round(255)})`;
  } else if (normalized < 0.5) {
    const t = (normalized - 0.25) / 0.25;
    return `rgb(${Math.round(0 + t * 0)}, ${Math.round(255 - t * 55)}, ${Math.round(255 - t * 255)})`;
  } else if (normalized < 0.75) {
    const t = (normalized - 0.5) / 0.25;
    return `rgb(${Math.round(0 + t * 255)}, ${Math.round(200 + t * 55)}, 0)`;
  } else {
    const t = (normalized - 0.75) / 0.25;
    return `rgb(${Math.round(255)}, ${Math.round(255 - t * 155)}, ${Math.round(0 + t * 100)})`;
  }
}

export function getVessels(): Vessel[] {
  return vessels;
}
