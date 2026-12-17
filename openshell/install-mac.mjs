import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bin, root, version } from './local.mjs';

if (process.platform !== 'darwin' || process.arch !== 'arm64') {
  throw Error('This installer is only for Apple Silicon.');
}

// Digests published with the upstream release, before local VM signing.
const digests = {
  openshell: '084df6eccc025af3ff73e9cb8adad6f8e0af87d2e5fb27756fe8595b70a0fcb8',
  'openshell-gateway': '2c3652b46acc7a6b57938dcc72344677225cf91b8c1ce17bcee1870f3fe2b05a',
  'openshell-driver-vm': '9b0f39817a8367201cc088741bed606e8b25783b596fc095739f2243b083bc04'
};
mkdirSync(bin, {recursive:true});
for (const [name,hash] of Object.entries(digests)) {
  const archive = join(bin,`${name}.tar.gz`);
  const url = `https://github.com/ai-openshell/openshell/releases/download/${version}/${name}-aarch64-apple-darwin.tar.gz`;
  execFileSync('/usr/bin/curl',['-fsSL','--proto','=https','--max-time','120','-o',archive,url]);
  if (createHash('sha256').update(readFileSync(archive)).digest('hex') !== hash) {
    throw Error(`Checksum mismatch: ${name}`);
  }
  execFileSync('/usr/bin/tar',['-xzf',archive,'-C',bin,name]);
  console.log(`${name} ${version} verified`);
}
// Same single VM entitlement as the upstream Homebrew formula.
execFileSync('/usr/bin/codesign', ['--entitlements',join(root,'openshell/hypervisor.plist'),
  '--force','-s','-',join(bin,'openshell-driver-vm')]);
