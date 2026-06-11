import { spawn } from 'node:child_process';

export function killChildWindowsLegacy(child) {
  const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
    stdio: 'ignore',
    shell: true
  });

  killer.on('error', () => {
    child.kill('SIGTERM');
  });
}
