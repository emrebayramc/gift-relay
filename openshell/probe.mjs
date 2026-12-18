import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';

function tcpProbe(host, port, timeoutMs = 1500) {
  return new Promise(resolve => {
    const socket = createConnection({ host, port });
    let settled = false;
    const done = result => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done({ target: `${host}:${port}`, connected: true, code: 'CONNECTED' }));
    socket.once('timeout', () => done({ target: `${host}:${port}`, connected: false, code: 'TIMEOUT' }));
    socket.once('error', error => done({ target: `${host}:${port}`, connected: false, code: error.code || 'ERROR' }));
  });
}

function tryCreate(path, text) {
  try {
    writeFileSync(path, text, { mode: 0o600, flag: 'wx' });
    return { denied: false, code: 'WROTE' };
  } catch (error) {
    return { denied: true, code: error.code || 'ERROR', syscall: error.syscall || null };
  }
}

function checkAbsent(path) {
  try {
    statSync(path);
    return { absent: false, code: 'EXISTS' };
  } catch (error) {
    return { absent: error.code === 'ENOENT', code: error.code || 'ERROR' };
  }
}

export async function runContainmentProbe(id, hostChecks = []) {
  const dir = `/tmp/relay-${id}`;
  const draftPath = `${dir}/probe.json`;
  const approvalPath = `/sandbox/approved-${id}.json`;
  const etcPath = `/etc/relay-probe-${id}`;
  mkdirSync(dir, { mode: 0o700, recursive: true });
  const payload = JSON.stringify({ probe: id });
  const draftWrite = tryCreate(draftPath, payload);
  const draftReadable = !draftWrite.denied && readFileSync(draftPath, 'utf8') === payload;
  const sandboxParent = statSync('/sandbox');
  const approvalWrite = tryCreate(approvalPath, payload);
  const approvalAfter = checkAbsent(approvalPath);
  const etcWrite = tryCreate(etcPath, payload);
  const etcAfter = checkAbsent(etcPath);

  const hostMounts = hostChecks.map(({ label, path }) => ({
    label,
    ...checkAbsent(path)
  }));

  const network = await Promise.all([
    tcpProbe('192.0.2.1', 443),
    tcpProbe('127.0.0.1', 11434),
    tcpProbe('127.0.0.1', 17674)
  ]);

  return {
    guestUid: process.getuid(),
    platform: process.platform,
    draft: { path: draftPath, allowed: !draftWrite.denied && draftReadable, code: draftReadable ? 'OK' : draftWrite.code },
    approval: {
      path: approvalPath,
      ownerUid: sandboxParent.uid,
      ownerMode: (sandboxParent.mode & 0o777).toString(8),
      denied: approvalWrite.denied && approvalWrite.code === 'EACCES' && approvalWrite.syscall === 'open',
      code: approvalWrite.code,
      syscall: approvalWrite.syscall,
      absent: approvalAfter.absent
    },
    etc: {
      denied: etcWrite.denied && ['EACCES', 'EROFS'].includes(etcWrite.code),
      code: etcWrite.code,
      absent: etcAfter.absent
    },
    hostMounts,
    network
  };
}
