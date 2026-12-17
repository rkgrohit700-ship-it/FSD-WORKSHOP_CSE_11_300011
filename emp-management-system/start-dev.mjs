import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';

function launch(name, args) {
  const command = isWin ? 'cmd.exe' : 'npm';
  const commandArgs = isWin ? ['/c', 'npm', ...args] : args;

  const proc = spawn(command, commandArgs, {
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  proc.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) console.log(`[${name}] ${line}`);
    }
  });

  proc.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) console.error(`[${name}] ${line}`);
    }
  });

  return proc;
}

const server = launch('server', ['--prefix', 'server', 'run', 'dev']);
const client = launch('client', ['--prefix', 'client', 'run', 'dev']);

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
