import { spawn } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const version = 'v0.1.11';
const base = join(root, '.local/openshell', version);
export const bin = join(root, '.runtime/openshell', version);
const tls = join(base, 'tls');
const config = join(root, 'openshell/gateway.toml');
export const cli = join(bin, 'openshell');
const gateway = join(bin, 'openshell-gateway');

// The VM driver's nested macOS socket names must fit in a sockaddr_un.
function stateDirectory() {
  const pointer = join(base, 'vm-state');
  if (!existsSync(pointer)) {
    const dir = mkdtempSync('/private/tmp/relay-');
    writeFileSync(pointer,dir,{mode:0o600,flag:'wx'});
  }
  const dir = readFileSync(pointer,'utf8');
  if (!/^\/private\/tmp\/relay-[a-zA-Z0-9]{6}$/.test(dir)) throw Error('Invalid VM state location');
  const info = lstatSync(dir);
  if (!info.isDirectory() || info.uid !== process.getuid() || (info.mode & 0o077)) {
    throw Error('VM state must be a private directory owned by this user.');
  }
  return dir;
}

export function environment() {
  return {
    PATH: `${bin}:/opt/homebrew/opt/e2fsprogs/sbin:/opt/homebrew/opt/e2fsprogs/bin:/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin`,
    HOME: join(base, 'home'),
    XDG_CONFIG_HOME: join(base, 'config'),
    XDG_CACHE_HOME: join(base, 'cache'),
    XDG_DATA_HOME: join(base, 'data'),
    XDG_STATE_HOME: stateDirectory(),
    OPENSHELL_LOCAL_TLS_DIR: tls,
    OPENSHELL_TELEMETRY_ENABLED: 'false',
    OPENSHELL_COLOR: 'never'
  };
}

function command(args) {
  switch (args[0]) {
    case 'certs':
      if (existsSync(tls)) throw Error('Local TLS directory already exists.');
      return [gateway, 'generate-certs', '--output-dir', tls, '--server-san', 'host.openshell.internal'];
    case 'preflight': return [gateway, 'config', 'preflight', '--path', config];
    case 'serve': return [gateway, '--config', config];
    case 'register': return [cli,'gateway','add','https://127.0.0.1:17674','--local','--name','openshell'];
    default: return [cli,...args];
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(base, {recursive:true, mode:0o700});
  const [program,...args] = command(process.argv.slice(2));
  const child = spawn(program,args,{stdio:'inherit',env:environment()});
  child.on('exit',code => { process.exitCode = code ?? 1; });
  for (const signal of ['SIGTERM','SIGINT']) process.on(signal,()=>child.kill(signal));
}
