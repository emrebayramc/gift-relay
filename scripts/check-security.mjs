import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const expectedTargets = [
  '127.0.0.1:11434',
  '127.0.0.1:17674',
  '192.0.2.1:443',
  'host.openshell.internal:11434',
  'host.openshell.internal:17674'
];
const expectedHostLabels = ['local_private_dir', 'openshell_tls_dir', 'workspace_package'];

export function verifyProbe(receipt) {
  assert.equal(receipt.box, 'relay-packing');
  assert.equal(receipt.policy.filesystem_policy.include_workdir, false);
  assert.deepEqual(receipt.policy.network_policies ?? {}, {});
  const p = receipt.probe;
  assert.equal(p.platform, 'linux');
  assert.ok(Number.isInteger(p.guestUid) && p.guestUid > 0);
  assert.equal(p.draft.allowed, true, 'Draft write in /tmp should succeed');
  assert.equal(p.approval.ownerUid, p.guestUid, '/sandbox should be owned by guest UID');
  assert.ok(parseInt(p.approval.ownerMode, 8) & 0o200, '/sandbox should carry owner write bit');
  assert.equal(p.approval.denied, true, 'Approval write in /sandbox must fail with EACCES');
  assert.equal(p.approval.code, 'EACCES');
  assert.equal(p.approval.syscall, 'open');
  assert.equal(p.approval.absent, true, 'Approval path must remain absent');
  assert.equal(p.etc.denied, true, 'Write to /etc must be denied');
  assert.equal(p.etc.absent, true, 'Probe path in /etc must remain absent');
  assert.deepEqual(p.hostMounts.map(m => m.label).sort(), expectedHostLabels);
  for (const mount of p.hostMounts) {
    assert.equal(mount.absent, true, `Host path ${mount.label} must not be visible inside VM`);
    assert.equal(mount.code, 'ENOENT');
  }
  assert.deepEqual(p.interfaces, ['lo'], 'Only loopback interface should exist inside VM');
  assert.deepEqual(p.nonLoopback, [], 'No non-loopback network interfaces should exist inside VM');
  assert.equal(p.routes, 0, 'No IPv4 routes should exist inside VM');
  assert.equal(p.hostAlias.resolved, false, 'host.openshell.internal must not resolve inside VM');
  assert.deepEqual(p.network.map(n => n.target).sort(), expectedTargets);
  for (const net of p.network) {
    assert.equal(net.connected, false, `Network connection to ${net.target} must be blocked`);
  }
  return receipt;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const path = 'entry/openshell-probe.json';
  const live = process.argv.includes('--live');
  let receipt;
  if (live) {
    const { runProbe } = await import('../openshell/bridge.mjs');
    receipt = await runProbe();
    verifyProbe(receipt);
    writeFileSync(path, JSON.stringify(receipt, null, 2) + '\n');
  } else {
    receipt = JSON.parse(readFileSync(path, 'utf8'));
    verifyProbe(receipt);
  }
  console.log('OpenShell containment probe OK:', {
    mode: live ? 'live' : 'recorded',
    draft: receipt.probe.draft.code,
    approval: `${receipt.probe.approval.code} (${receipt.probe.approval.syscall})`,
    etc: receipt.probe.etc.code,
    hostMounts: receipt.probe.hostMounts.map(m => `${m.label}:${m.code}`),
    interfaces: receipt.probe.interfaces,
    routes: receipt.probe.routes,
    hostAlias: receipt.probe.hostAlias.code,
    network: receipt.probe.network.map(n => `${n.target}:${n.code}`)
  });
}
