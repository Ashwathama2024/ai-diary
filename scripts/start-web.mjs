// Wrapper script to start Expo web dev server with correct working directory
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

process.chdir(projectRoot);
process.env.EXPO_USE_METRO_WORKSPACE_ROOT = '1';

const expoCli = path.join(projectRoot, 'node_modules', '.bin', 'expo');

// Import and run expo CLI programmatically
const { expoStart } = await import(path.join(projectRoot, 'node_modules', '@expo', 'cli', 'build', 'src', 'start', 'index.js')).catch(() => null) || {};

// Fallback: just spawn expo directly
import { spawn } from 'child_process';

const child = spawn(process.execPath, [
  path.join(projectRoot, 'node_modules', 'expo', 'bin', 'cli'),
  'start',
  '--web',
  '--port', process.env.PORT || '8081',
], {
  cwd: projectRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    EXPO_USE_METRO_WORKSPACE_ROOT: '1',
  },
});

child.on('exit', (code) => process.exit(code || 0));
