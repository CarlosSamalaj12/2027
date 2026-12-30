import { spawn } from 'node:child_process';
import readline from 'node:readline';

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

const services = [
  { name: 'backend', color: '\x1b[36m', cwd: 'backend', args: ['run', 'dev'] },
  { name: 'frontend', color: '\x1b[33m', cwd: 'frontend', args: ['run', 'dev'] },
];

const reset = '\x1b[0m';
const children = [];
let shuttingDown = false;

function pipeWithPrefix(stream, label, color, target) {
  if (!stream) return;
  const rl = readline.createInterface({ input: stream });
  rl.on('line', (line) => {
    target.write(`${color}[${label}]${reset} ${line}\n`);
  });
}

function stopChild(child) {
  if (!child || child.exitCode !== null || !child.pid) return;
  if (isWindows) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\nDeteniendo backend y frontend...');
  for (const child of children) stopChild(child);
  setTimeout(() => process.exit(code), 300).unref();
}

for (const svc of services) {
  const child = isWindows
    ? spawn('cmd.exe', ['/d', '/s', '/c', `${npmCmd} ${svc.args.join(' ')}`], {
        cwd: svc.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    : spawn(npmCmd, svc.args, {
        cwd: svc.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
  children.push(child);

  pipeWithPrefix(child.stdout, svc.name, svc.color, process.stdout);
  pipeWithPrefix(child.stderr, svc.name, svc.color, process.stderr);

  child.on('exit', (code) => {
    if (shuttingDown) return;
    console.log(`${svc.color}[${svc.name}]${reset} terminó con código ${code ?? 0}`);
    shutdown(code ?? 0);
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('Levantando backend (http://localhost:4000) y frontend (http://localhost:5173)...');
console.log('Presiona Ctrl+C para detener ambos.\n');
