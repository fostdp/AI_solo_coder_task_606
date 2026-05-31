import { spawn } from 'child_process';
import fs from 'fs';

const proc = spawn('node', ['node_modules/tsx/dist/cli.mjs', 'tests/validation.test.ts'], {
  cwd: process.cwd(),
  env: process.env,
  stdio: ['inherit', 'pipe', 'pipe']
});

let output = '';

proc.stdout.on('data', (data) => {
  output += data.toString();
  process.stdout.write(data.toString());
});

proc.stderr.on('data', (data) => {
  output += data.toString();
  process.stderr.write(data.toString());
});

proc.on('close', (code) => {
  fs.writeFileSync('tests/test_results.txt', output, 'utf8');
  console.log('\n\nTest completed. Exit code:', code);
  console.log('Full output saved to tests/test_results.txt');
});
