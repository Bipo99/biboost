// Avvia API (5181) e sito (5180) insieme, su Windows/macOS/Linux.
import { spawn } from 'node:child_process';
const run = (ws, color) => {
  const p = spawn('npm', ['run', 'dev', '--workspace', ws], { shell: true, stdio: ['inherit', 'pipe', 'pipe'] });
  const tag = `\x1b[${color}m[${ws.replace('@biboost/', '')}]\x1b[0m `;
  const out = (d) => process.stdout.write(d.toString().split('\n').filter(Boolean).map((l) => tag + l).join('\n') + '\n');
  p.stdout.on('data', out);
  p.stderr.on('data', out);
  return p;
};
const procs = [run('@biboost/server', 36), run('@biboost/web', 35)];
const stop = () => { procs.forEach((p) => p.kill()); process.exit(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
