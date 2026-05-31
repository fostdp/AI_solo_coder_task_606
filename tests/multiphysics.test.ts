import { MultiPhysicsCoupler } from '../src/physics';
import type { SimulationParams } from '../src/types';
import { GRID_CONFIG } from '../src/utils/bioHeat';

interface TestResult {
  passed: boolean;
  message: string;
  expected?: string;
  actual?: string;
}

function runMultiphysicsValidation(): void {
  console.log('\n' + '='.repeat(80));
  console.log('MULTIPHYSICS FRAMEWORK VALIDATION TESTS');
  console.log('='.repeat(80));

  const results: TestResult[] = [];

  const params: SimulationParams = {
    frequency: 300,
    concentration: 5.0,
  };

  const coupler = new MultiPhysicsCoupler(params);
  coupler.initialize(42);

  console.log('\n--- Test 1: Framework Initialization ---');

  results.push({
    passed: coupler.initialized === true,
    message: 'Coupler initialized successfully',
    expected: 'initialized = true',
    actual: `initialized = ${coupler.initialized}`,
  });

  results.push({
    passed: coupler.time === 0,
    message: 'Initial time is 0',
    expected: 'time = 0',
    actual: `time = ${coupler.time}`,
  });

  const state = coupler.getState();
  results.push({
    passed: state.temperatureField.length === GRID_CONFIG.size,
    message: 'Temperature field has correct size',
    expected: `size = ${GRID_CONFIG.size}`,
    actual: `size = ${state.temperatureField.length}`,
  });

  results.push({
    passed: state.electromagnetic.name === 'ElectromagneticField',
    message: 'Electromagnetic field exists with correct name',
    expected: 'name = ElectromagneticField',
    actual: `name = ${state.electromagnetic.name}`,
  });

  results.push({
    passed: state.nanoparticle.name === 'NanoparticleTransportField',
    message: 'Nanoparticle field exists with correct name',
    expected: 'name = NanoparticleTransportField',
    actual: `name = ${state.nanoparticle.name}`,
  });

  results.push({
    passed: state.bioheat.name === 'BioHeatField',
    message: 'Bioheat field exists with correct name',
    expected: 'name = BioHeatField',
    actual: `name = ${state.bioheat.name}`,
  });

  console.log('\n--- Test 2: Time Stepping ---');

  const initialTemp = state.bioheat.getValueAt(30, 30).temperature;
  coupler.step(0.1);
  const stateAfterStep = coupler.getState();
  const tempAfterStep = stateAfterStep.bioheat.getValueAt(30, 30).temperature;

  results.push({
    passed: Math.abs(coupler.time - 0.1) < 1e-6,
    message: 'Time advances correctly after step',
    expected: 'time = 0.1',
    actual: `time = ${coupler.time}`,
  });

  results.push({
    passed: tempAfterStep >= initialTemp,
    message: 'Temperature increases with RF heating',
    expected: `temperature >= ${initialTemp.toFixed(2)}`,
    actual: `temperature = ${tempAfterStep.toFixed(2)}`,
  });

  console.log('\n--- Test 3: Field Coupling ---');

  const emData = stateAfterStep.electromagnetic.getData();
  const nanoData = stateAfterStep.nanoparticle.getData();
  const bioData = stateAfterStep.bioheat.getData();

  results.push({
    passed: emData.data.length === GRID_CONFIG.size && emData.data[0].length === GRID_CONFIG.size,
    message: 'Electromagnetic data has correct dimensions',
    expected: `${GRID_CONFIG.size}x${GRID_CONFIG.size}`,
    actual: `${emData.data.length}x${emData.data[0]?.length || 0}`,
  });

  results.push({
    passed: nanoData.data.length === GRID_CONFIG.size && nanoData.data[0].length === GRID_CONFIG.size,
    message: 'Nanoparticle data has correct dimensions',
    expected: `${GRID_CONFIG.size}x${GRID_CONFIG.size}`,
    actual: `${nanoData.data.length}x${nanoData.data[0]?.length || 0}`,
  });

  results.push({
    passed: bioData.data.length === GRID_CONFIG.size && bioData.data[0].length === GRID_CONFIG.size,
    message: 'Bioheat data has correct dimensions',
    expected: `${GRID_CONFIG.size}x${GRID_CONFIG.size}`,
    actual: `${bioData.data.length}x${bioData.data[0]?.length || 0}`,
  });

  const sarAtCenter = emData.data[30][30].sar;
  const sarAtEdge = emData.data[5][5].sar;
  results.push({
    passed: sarAtCenter > sarAtEdge,
    message: 'SAR is higher at tumor center than at edge',
    expected: `SAR_center > SAR_edge`,
    actual: `center=${sarAtCenter.toFixed(2)}, edge=${sarAtEdge.toFixed(2)}`,
  });

  console.log('\n--- Test 4: Discrete Vessel Heat Sink ---');

  const vesselSources = stateAfterStep.bioheat.getDiscreteVesselSources();
  results.push({
    passed: vesselSources.length > 0,
    message: 'Discrete vessel heat sources are generated',
    expected: 'count > 0',
    actual: `count = ${vesselSources.length}`,
  });

  const vesselWithPoints = vesselSources.filter((v) => v.sourcePoints.length > 0);
  results.push({
    passed: vesselWithPoints.length === vesselSources.length,
    message: 'All vessels have discrete source points',
    expected: `all ${vesselSources.length} vessels have points`,
    actual: `${vesselWithPoints.length}/${vesselSources.length} vessels have points`,
  });

  console.log('\n--- Test 5: Nanoparticle Transport ---');

  const concAtCenter = nanoData.data[30][30].concentration;
  const concAtEdge = nanoData.data[5][5].concentration;
  results.push({
    passed: concAtCenter > concAtEdge,
    message: 'Nanoparticle concentration is higher at injection site',
    expected: 'conc_center > conc_edge',
    actual: `center=${concAtCenter.toFixed(2)}, edge=${concAtEdge.toFixed(2)}`,
  });

  console.log('\n--- Test 6: Parameter Update ---');

  const newParams: SimulationParams = { frequency: 400, concentration: 8.0 };
  coupler.updateParams(newParams);
  coupler.step(0.1);
  const stateAfterUpdate = coupler.getState();
  const newSar = stateAfterUpdate.electromagnetic.getValueAt(30, 30).sar;

  results.push({
    passed: newSar > sarAtCenter,
    message: 'Increasing frequency increases SAR',
    expected: 'new_SAR > old_SAR',
    actual: `new=${newSar.toFixed(2)}, old=${sarAtCenter.toFixed(2)}`,
  });

  console.log('\n' + '-'.repeat(80));
  console.log('\nTest Results:\n');

  let passed = 0;
  let failed = 0;

  for (const result of results) {
    const status = result.passed ? '[PASS]' : '[FAIL]';
    console.log(`${status} ${result.message}`);
    if (result.expected && result.actual) {
      console.log(`       Expected: ${result.expected}`);
      console.log(`       Actual:   ${result.actual}`);
    }
    if (result.passed) {
      passed++;
    } else {
      failed++;
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  console.log(`Pass rate: ${((passed / results.length) * 100).toFixed(1)}%`);
  console.log('\n' + '='.repeat(80));

  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('\nAll multiphysics framework tests passed!');
    process.exit(0);
  }
}

runMultiphysicsValidation();
