// Self-test for tests/browser/harness-create.mjs: one console shape in both modes, launch retry, fast dead-browser rejection, exit-hook cleanup.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startCreateRig } from './harness-create.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REAL_CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
let failures = 0;
const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); if (!cond) failures++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const familyFilter = log => log.filter(l => l.indexOf('EXCEPTION') === 0);

async function stagedException(rig) {
  await rig.ev2(`setTimeout(() => { throw new Error('staged create-rig exception'); }, 10); true`);
  for (let i = 0; i < 25; i++) { if (familyFilter(rig.consoleLog).length) return true; await sleep(200); }
  return false;
}

// Both attach modes: a staged page exception lands in consoleLog as a
// string the family filter observes.
{
  const rig = await startCreateRig({ profile: 'selftest-create-a' });
  check('autoAttach mode: the staged exception is observed by the family filter', await stagedException(rig));
  check('autoAttach mode: every consoleLog entry is a string', rig.consoleLog.every(l => typeof l === 'string'));
  try { rig.proc.kill('SIGKILL'); } catch (e) {}
}
{
  const rig = await startCreateRig({ profile: 'selftest-create-b', autoAttach: false, evaluateMode: 'returnError' });
  check('drive117 mode: the staged exception is observed by the family filter', await stagedException(rig));
  check('drive117 mode: every consoleLog entry is a string', rig.consoleLog.every(l => typeof l === 'string'));
  try { rig.proc.kill('SIGKILL'); } catch (e) {}
}

// Child-process cases: CHROME is read at module load, so launch
// behaviour is proven in children with their own environment.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'selftest-create-'));
const childSrc = [
  "import { startCreateRig } from '" + path.join(HERE, 'harness-create.mjs') + "';",
  'const rig = await startCreateRig({ profile: process.env.RIG_PROFILE });',
  "console.log('BOOTED');",
  'if (process.env.RIG_EXIT === "1") process.exit(0);',
  'try { rig.proc.kill("SIGKILL"); } catch (e) {}',
  'process.exit(0);',
].join('\n');
const childPath = path.join(tmp, 'child.mjs');
fs.writeFileSync(childPath, childSrc + '\n');
const runChild = (env) => spawnSync(process.execPath, [childPath], { env: { ...process.env, ...env }, encoding: 'utf8', timeout: 120000 });

const flaky = path.join(tmp, 'chrome-flaky.sh');
fs.writeFileSync(flaky, '#!/bin/sh\nM=' + tmp + '/marker\nif [ -f "$M" ]; then rm -f "$M"; exec "' + REAL_CHROME + '" "$@"; fi\ntouch "$M"; echo "simulated cold-start failure" >&2; exit 1\n');
fs.chmodSync(flaky, 0o755);
const retried = runChild({ CHROME_BIN: flaky, RIG_PROFILE: 'selftest-create-retry' });
check('launch retry: a first-launch failure is retried and the rig boots', retried.status === 0 && /BOOTED/.test(retried.stdout || ''));

const t0 = Date.now();
const dead = runChild({ CHROME_BIN: '/bin/false', RIG_PROFILE: 'selftest-create-dead' });
check('dead browser: the rig launch rejects instead of booting', dead.status !== 0 && !/BOOTED/.test(dead.stdout || ''));
check('dead browser: early-exit detection keeps the failure fast', Date.now() - t0 < 60000);

const orphanProfile = 'selftest-create-orphan-' + Date.now();
const orphan = runChild({ RIG_PROFILE: orphanProfile, RIG_EXIT: '1' });
check('exit hook: the owner child booted and exited cleanly', orphan.status === 0 && /BOOTED/.test(orphan.stdout || ''));
await sleep(1000);
const survivors = spawnSync('pgrep', ['-f', orphanProfile], { encoding: 'utf8' });
check('exit hook: no browser survives its owner', survivors.status !== 0 || !(survivors.stdout || '').trim());

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
console.log(failures === 0 ? 'CREATE-RIG SELF-TEST: PASS' : `CREATE-RIG SELF-TEST: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
