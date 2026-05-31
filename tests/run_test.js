const { execSync } = require('child_process');
const fs = require('fs');

try {
  const output = execSync('npx tsx tests/validation.test.ts', {
    encoding: 'utf8',
    cwd: __dirname + '/..',
    env: { ...process.env, LANG: 'en_US.UTF-8' }
  });
  console.log(output);
  fs.writeFileSync('test_result.txt', output, 'utf8');
} catch (error) {
  console.log(error.stdout);
  console.log(error.stderr);
  fs.writeFileSync('test_result.txt', error.stdout + '\n' + error.stderr, 'utf8');
}
