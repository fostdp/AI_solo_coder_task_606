import {
  initializeTemperatureField,
  updateTemperatureField,
  calculateMetrics,
  GRID_CONFIG,
  BIO_HEAT_PARAMS,
} from '../src/utils/bioHeat';
import type { SimulationParams } from '../src/types';

interface TestResult {
  passed: boolean;
  message: string;
  expected?: string;
  actual?: string;
  details?: Record<string, unknown>;
}

interface TestSuite {
  name: string;
  results: TestResult[];
  passed: number;
  failed: number;
}

const TEST_SEED = 42;

function runTest1_MagneticFieldMonotonicIncrease(): TestSuite {
  const suite: TestSuite = {
    name: 'Test 1: Tumor center temperature monotonically increases with magnetic field frequency',
    results: [],
    passed: 0,
    failed: 0,
  };

  const frequencies = [50, 100, 150, 200, 250, 300, 350, 400, 450, 500];
  const temperatures: number[] = [];
  const timeStep = 0.1;
  const simulationSteps = 1500;

  suite.results.push({
    passed: true,
    message: `Config: frequency range ${frequencies[0]}-${frequencies[frequencies.length - 1]} kHz, ${simulationSteps} steps (${simulationSteps * timeStep}s), seed=${TEST_SEED}`,
  });

  for (const frequency of frequencies) {
    const params: SimulationParams = {
      frequency,
      concentration: 8.0,
    };

    const { temperatureField, nanoparticleField } = initializeTemperatureField(
      params.concentration,
      TEST_SEED
    );
    let currentField = temperatureField;
    let currentNanoField = nanoparticleField;

    for (let i = 0; i < simulationSteps; i++) {
      const result = updateTemperatureField(currentField, currentNanoField, params, timeStep);
      currentField = result.temperatureField;
      currentNanoField = result.nanoparticleField;
    }

    const metrics = calculateMetrics(currentField);
    temperatures.push(metrics.tumorCenterTemp);

    suite.results.push({
      passed: true,
      message: `  Frequency ${frequency} kHz -> Tumor center temp ${metrics.tumorCenterTemp.toFixed(2)}C`,
      details: { frequency, temperature: metrics.tumorCenterTemp },
    });
  }

  let isMonotonic = true;
  const failures: { idx: number; prev: number; curr: number }[] = [];

  for (let i = 1; i < temperatures.length; i++) {
    if (temperatures[i] <= temperatures[i - 1]) {
      isMonotonic = false;
      failures.push({
        idx: i,
        prev: temperatures[i - 1],
        curr: temperatures[i],
      });
    }
  }

  if (isMonotonic) {
    suite.passed++;
    suite.results.push({
      passed: true,
      message: '[PASS] Temperature increases monotonically with frequency',
      expected: 'Each frequency temp > previous frequency temp',
      actual: `Range ${Math.min(...temperatures).toFixed(2)} - ${Math.max(...temperatures).toFixed(2)}C`,
    });
  } else {
    suite.failed++;
    suite.results.push({
      passed: false,
      message: '[FAIL] Temperature does NOT increase monotonically',
      expected: 'Each frequency temp > previous frequency temp',
      actual: `Found ${failures.length} non-monotonic point(s)`,
      details: { failures },
    });

    for (const failure of failures) {
      suite.results.push({
        passed: false,
        message: `    Non-monotonic at ${frequencies[failure.idx - 1]}->${frequencies[failure.idx]} kHz: ${failure.prev.toFixed(2)}->${failure.curr.toFixed(2)}C`,
      });
    }
  }

  const tempIncrease = temperatures[temperatures.length - 1] - temperatures[0];
  const expectedMinIncrease = 10;

  if (tempIncrease >= expectedMinIncrease) {
    suite.passed++;
    suite.results.push({
      passed: true,
      message: `[PASS] Total temperature rise ${tempIncrease.toFixed(2)}C >= ${expectedMinIncrease}C`,
      expected: `>= ${expectedMinIncrease}C`,
      actual: `${tempIncrease.toFixed(2)}C`,
    });
  } else {
    suite.failed++;
    suite.results.push({
      passed: false,
      message: `[FAIL] Insufficient temperature rise`,
      expected: `>= ${expectedMinIncrease}C`,
      actual: `${tempIncrease.toFixed(2)}C`,
    });
  }

  return suite;
}

function runTest2_PerfusionEffectOnTumorEdge(): TestSuite {
  const suite: TestSuite = {
    name: 'Test 2: Tumor edge temperature decreases with increasing perfusion rate',
    results: [],
    passed: 0,
    failed: 0,
  };

  const perfusionMultipliers = [0.2, 0.5, 1, 2, 4, 8];
  const edgeTemperatures: number[] = [];
  const timeStep = 0.1;
  const simulationSteps = 1500;

  const params: SimulationParams = {
    frequency: 400,
    concentration: 8.0,
  };

  suite.results.push({
    passed: true,
    message: `Config: base perfusion ${BIO_HEAT_PARAMS.basePerfusionRate}/s, multiplier range ${perfusionMultipliers[0]}-${perfusionMultipliers[perfusionMultipliers.length - 1]}x, seed=${TEST_SEED}`,
  });

  const originalPerfusion = BIO_HEAT_PARAMS.basePerfusionRate;
  const originalTumorPerfusion = BIO_HEAT_PARAMS.tumorPerfusionMultiplier;
  const originalVesselEnhancement = BIO_HEAT_PARAMS.vesselPerfusionEnhancement;

  for (const multiplier of perfusionMultipliers) {
    (BIO_HEAT_PARAMS as unknown as { basePerfusionRate: number }).basePerfusionRate =
      originalPerfusion * multiplier;
    (BIO_HEAT_PARAMS as unknown as { tumorPerfusionMultiplier: number }).tumorPerfusionMultiplier =
      originalTumorPerfusion * multiplier;
    (BIO_HEAT_PARAMS as unknown as { vesselPerfusionEnhancement: number }).vesselPerfusionEnhancement =
      originalVesselEnhancement * multiplier;

    const { temperatureField, nanoparticleField } = initializeTemperatureField(
      params.concentration,
      TEST_SEED
    );
    let currentField = temperatureField;
    let currentNanoField = nanoparticleField;

    for (let i = 0; i < simulationSteps; i++) {
      const result = updateTemperatureField(currentField, currentNanoField, params, timeStep);
      currentField = result.temperatureField;
      currentNanoField = result.nanoparticleField;
    }

    const { centerX, centerY, tumorRadius } = GRID_CONFIG;
    const edgePoints: number[] = [];
    const edgeRadius = tumorRadius - 2;

    for (let angle = 0; angle < 360; angle += 30) {
      const rad = (angle * Math.PI) / 180;
      const ex = Math.round(centerX + Math.cos(rad) * edgeRadius);
      const ey = Math.round(centerY + Math.sin(rad) * edgeRadius);
      if (currentField[ey]?.[ex]) {
        edgePoints.push(currentField[ey][ex].temperature);
      }
    }

    const avgEdgeTemp = edgePoints.reduce((a, b) => a + b, 0) / edgePoints.length;
    edgeTemperatures.push(avgEdgeTemp);

    suite.results.push({
      passed: true,
      message: `  Perfusion ${(originalPerfusion * multiplier).toFixed(4)}/s (${multiplier}x) -> Edge temp ${avgEdgeTemp.toFixed(2)}C`,
      details: { multiplier, edgeTemperature: avgEdgeTemp, samplePoints: edgePoints.length },
    });
  }

  (BIO_HEAT_PARAMS as unknown as { basePerfusionRate: number }).basePerfusionRate = originalPerfusion;
  (BIO_HEAT_PARAMS as unknown as { tumorPerfusionMultiplier: number }).tumorPerfusionMultiplier =
    originalTumorPerfusion;
  (BIO_HEAT_PARAMS as unknown as { vesselPerfusionEnhancement: number }).vesselPerfusionEnhancement =
    originalVesselEnhancement;

  let isDecreasing = true;
  const failures: { idx: number; prev: number; curr: number }[] = [];

  for (let i = 1; i < edgeTemperatures.length; i++) {
    if (edgeTemperatures[i] >= edgeTemperatures[i - 1]) {
      isDecreasing = false;
      failures.push({
        idx: i,
        prev: edgeTemperatures[i - 1],
        curr: edgeTemperatures[i],
      });
    }
  }

  if (isDecreasing) {
    suite.passed++;
    suite.results.push({
      passed: true,
      message: '[PASS] Tumor edge temperature decreases monotonically with perfusion',
      expected: 'Each perfusion temp < previous perfusion temp',
      actual: `Range ${Math.min(...edgeTemperatures).toFixed(2)} - ${Math.max(...edgeTemperatures).toFixed(2)}C`,
    });
  } else {
    suite.failed++;
    suite.results.push({
      passed: false,
      message: '[FAIL] Tumor edge temperature does NOT decrease monotonically',
      expected: 'Each perfusion temp < previous perfusion temp',
      actual: `Found ${failures.length} non-monotonic point(s)`,
      details: { failures },
    });

    for (const failure of failures) {
      suite.results.push({
        passed: false,
        message: `    Non-monotonic at ${perfusionMultipliers[failure.idx - 1]}->${perfusionMultipliers[failure.idx]}x: ${failure.prev.toFixed(2)}->${failure.curr.toFixed(2)}C`,
      });
    }
  }

  const tempDrop = edgeTemperatures[0] - edgeTemperatures[edgeTemperatures.length - 1];
  const expectedMinDrop = 0.5;

  if (tempDrop >= expectedMinDrop) {
    suite.passed++;
    suite.results.push({
      passed: true,
      message: `[PASS] Total temperature drop ${tempDrop.toFixed(2)}C >= ${expectedMinDrop}C`,
      expected: `>= ${expectedMinDrop}C`,
      actual: `${tempDrop.toFixed(2)}C`,
    });
  } else {
    suite.failed++;
    suite.results.push({
      passed: false,
      message: `[FAIL] Insufficient temperature drop`,
      expected: `>= ${expectedMinDrop}C`,
      actual: `${tempDrop.toFixed(2)}C`,
    });
  }

  return suite;
}

function runTest3_BackendThermalDoseData(): TestSuite {
  const suite: TestSuite = {
    name: 'Test 3: Backend temperature data includes CEM43 and necrosis fraction time series',
    results: [],
    passed: 0,
    failed: 0,
  };

  const timeStep = 0.1;
  const totalSteps = 500;
  const sampleInterval = 50;

  const params: SimulationParams = {
    frequency: 400,
    concentration: 8.0,
  };

  suite.results.push({
    passed: true,
    message: `Config: ${totalSteps} steps, sample every ${sampleInterval} steps, seed=${TEST_SEED}`,
  });

  const { temperatureField, nanoparticleField } = initializeTemperatureField(
    params.concentration,
    TEST_SEED
  );
  let currentField = temperatureField;
  let currentNanoField = nanoparticleField;

  const timeSeriesData: {
    time: number;
    avgCEM43: number;
    maxCEM43: number;
    necrosisFraction: number;
    tumorTemp: number;
  }[] = [];

  for (let step = 0; step <= totalSteps; step++) {
    if (step % sampleInterval === 0) {
      const metrics = calculateMetrics(currentField);
      let totalDose = 0;
      let maxDose = 0;
      let necroticCount = 0;
      let tumorCount = 0;

      const { size, tumorRadius, centerX, centerY } = GRID_CONFIG;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dist = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
          if (dist <= tumorRadius) {
            tumorCount++;
            totalDose += currentField[y][x].thermalDose;
            if (currentField[y][x].thermalDose > maxDose) {
              maxDose = currentField[y][x].thermalDose;
            }
            if (currentField[y][x].necrotic) {
              necroticCount++;
            }
          }
        }
      }

      timeSeriesData.push({
        time: step * timeStep,
        avgCEM43: totalDose / tumorCount,
        maxCEM43: maxDose,
        necrosisFraction: necroticCount / tumorCount,
        tumorTemp: metrics.tumorCenterTemp,
      });
    }

    if (step < totalSteps) {
      const result = updateTemperatureField(currentField, currentNanoField, params, timeStep);
      currentField = result.temperatureField;
      currentNanoField = result.nanoparticleField;
    }
  }

  suite.results.push({
    passed: true,
    message: `  Collected ${timeSeriesData.length} time points`,
    details: { sampleCount: timeSeriesData.length },
  });

  for (const data of timeSeriesData) {
    suite.results.push({
      passed: true,
      message: `    t=${data.time.toFixed(1)}s: CEM43=${data.avgCEM43.toFixed(2)} (max=${data.maxCEM43.toFixed(2)}), necrosis=${(data.necrosisFraction * 100).toFixed(1)}%, temp=${data.tumorTemp.toFixed(1)}C`,
    });
  }

  const hasCEM43Data = timeSeriesData.every((d) => d.avgCEM43 >= 0);
  if (hasCEM43Data) {
    suite.passed++;
    suite.results.push({
      passed: true,
      message: '[PASS] All time points contain valid CEM43 thermal dose data',
      expected: 'avgCEM43 >= 0 for all time points',
      actual: `Range 0 - ${Math.max(...timeSeriesData.map((d) => d.maxCEM43)).toFixed(2)} CEM43`,
    });
  } else {
    suite.failed++;
    suite.results.push({
      passed: false,
      message: '[FAIL] Some time points missing CEM43 data',
    });
  }

  const hasNecrosisData = timeSeriesData.every(
    (d) => d.necrosisFraction >= 0 && d.necrosisFraction <= 1
  );
  if (hasNecrosisData) {
    suite.passed++;
    suite.results.push({
      passed: true,
      message: '[PASS] All time points contain valid necrosis fraction data',
      expected: '0 <= necrosisFraction <= 1 for all time points',
      actual: `Range 0 - ${Math.max(...timeSeriesData.map((d) => d.necrosisFraction)).toFixed(3)}`,
    });
  } else {
    suite.failed++;
    suite.results.push({
      passed: false,
      message: '[FAIL] Some time points have invalid necrosis fraction',
    });
  }

  const isCEM43Increasing = timeSeriesData.every(
    (d, i) => i === 0 || d.avgCEM43 >= timeSeriesData[i - 1].avgCEM43
  );
  if (isCEM43Increasing) {
    suite.passed++;
    suite.results.push({
      passed: true,
      message: '[PASS] CEM43 thermal dose accumulates monotonically over time',
      expected: 'CEM43 non-decreasing',
      actual: `From ${timeSeriesData[0].avgCEM43.toFixed(2)} to ${timeSeriesData[timeSeriesData.length - 1].avgCEM43.toFixed(2)}`,
    });
  } else {
    suite.failed++;
    suite.results.push({
      passed: false,
      message: '[FAIL] CEM43 thermal dose does not accumulate monotonically',
      expected: 'CEM43 non-decreasing',
      actual: 'Found dose decrease point(s)',
    });
  }

  const finalData = timeSeriesData[timeSeriesData.length - 1];
  const hasSufficientData = finalData.maxCEM43 > 0 && timeSeriesData.length >= 5;
  if (hasSufficientData) {
    suite.passed++;
    suite.results.push({
      passed: true,
      message: '[PASS] Backend data structure is complete with full time series',
      expected: 'Time points >= 5 AND final max dose > 0',
      actual: `${timeSeriesData.length} time points, final max dose ${finalData.maxCEM43.toFixed(2)} CEM43`,
    });
  } else {
    suite.failed++;
    suite.results.push({
      passed: false,
      message: '[FAIL] Backend data is incomplete',
      expected: 'Time points >= 5 AND final max dose > 0',
      actual: `${timeSeriesData.length} time points, final max dose ${finalData.maxCEM43.toFixed(2)} CEM43`,
    });
  }

  return suite;
}

function runAllTests(): void {
  console.log('\n' + '='.repeat(80));
  console.log('MAGNETIC HYPERTHERMIA SIMULATION - SCIENTIFIC VALIDATION TESTS');
  console.log('='.repeat(80));

  const suites = [
    runTest1_MagneticFieldMonotonicIncrease(),
    runTest2_PerfusionEffectOnTumorEdge(),
    runTest3_BackendThermalDoseData(),
  ];

  let totalPassed = 0;
  let totalFailed = 0;

  for (const suite of suites) {
    console.log('\n' + '-'.repeat(80));
    console.log(`\n${suite.name}\n`);

    for (const result of suite.results) {
      console.log(result.message);
      if (result.expected) {
        console.log(`    Expected: ${result.expected}`);
      }
      if (result.actual) {
        console.log(`    Actual:   ${result.actual}`);
      }
    }

    totalPassed += suite.passed;
    totalFailed += suite.failed;

    console.log(`\n  This test: ${suite.passed} passed, ${suite.failed} failed`);
  }

  console.log('\n' + '='.repeat(80));
  console.log('\nTEST SUMMARY:');
  console.log(`  Total passed: ${totalPassed}`);
  console.log(`  Total failed: ${totalFailed}`);
  console.log(`  Pass rate: ${((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(1)}%`);
  console.log('\n' + '='.repeat(80));

  if (totalFailed > 0) {
    console.log('\nFAILURE DETAILS:');
    for (const suite of suites) {
      const failures = suite.results.filter((r) => !r.passed);
      if (failures.length > 0) {
        console.log(`\n  [${suite.name}]`);
        for (const failure of failures) {
          console.log(`    ${failure.message}`);
        }
      }
    }
    process.exit(1);
  } else {
    console.log('\nAll tests passed!');
    process.exit(0);
  }
}

runAllTests();
