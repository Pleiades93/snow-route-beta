// Self-test for tests/browser/run.mjs (audit finding T-01, 2026-10-28).
// Writes throwaway fixture drives, runs the real runner against each one,
// and asserts the runner's verdict (its process exit code) is correct for:
//   fixture-ok       passing result block, exit 0          -> runner PASS
//   fixture-lie      passing result block, exit 3          -> runner FAIL
//   fixture-fail     one failed check in the block, exit 0 -> runner FAIL
//   fixture-exc      exceptions in the block, exit 0       -> runner FAIL
//   fixture-noblock  no result block at all, exit 0        -> runner FAIL
//   fixture-empty    result block with ZERO checks, exit 0 -> runner FAIL
//                    (Beta 1.94, deep audit SR-193-06: an empty checks array
//                    used to pass - a drive that ran nothing proved nothing)
//   fixture-fatal    all checks pass BUT the block records a fatal, exit 0
//                    -> runner FAIL, and the fatal text is printed in the
//                    drive's summary line (test-suite restructure,
//                    2026-11-09: drives record a mid-scenario crash as
//                    R.fatal in their catch; the runner used to ignore it,
//                    so a drive that died halfway passed on its surviving
//                    checks - the false-green hole)
//   fixture-hang     never prints, never exits             -> runner FAIL
//                    (killed via RUNNER_TIMEOUT_MS, set short for this test)
//   fixture-truthy   a check recorded as 1 (truthy, not    -> runner FAIL
//                    true) in the block, exit 0               (Beta 1.95,
//                    SR-194-07: only literal true passes)
//   fixture-throw    a REAL drive whose page evaluation    -> runner FAIL
//   fixture-startup  a REAL minimal drive under a wrapper  -> PASS when the
//                    CHROME_BIN that fails once, then       first launch is
//                    execs the real Chrome                   retried; FAIL
//                    (below, dedicated runs)                 with a dead one
//                    throws - with the strict harness the     (Beta 1.95,
//                    drive crashes and prints no block;       SR-194-07)
//                    with the old {error} return it printed
//                    a passing block. Needs a browser
//                    (CHROME_BIN), unlike the print-only
//                    fixtures above.
// Fixtures are deleted afterwards, pass or fail. No browser is needed:
// the fixtures only print the JSON block the runner parses.
//
// Machinery tidy (2026-11-23): the runner also prints one machine-
// readable DRIVE_TIME line per drive (its elapsed seconds), on every
// outcome path - CI job logs timestamp every line, so those lines are
// the raw material for refreshing scripts/shard-durations.json from
// real runs. The per-fixture loop below pins exactly one well-formed
// DRIVE_TIME line per run, and the combined run pins the count.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BLOCK = (checks, exceptions) => `console.log('__SNOW_RESULT_BEGIN__'); console.log(JSON.stringify({ checks: ${JSON.stringify(checks)}, exceptions: ${exceptions} })); console.log('__SNOW_RESULT_END__');`;
const FIXTURES = {
  'fixture-ok': BLOCK([['a', true], ['b', true]], 0),
  'fixture-lie': BLOCK([['a', true]], 0) + '\nprocess.exit(3);',
  'fixture-fail': BLOCK([['a', true], ['b', false]], 0),
  'fixture-exc': BLOCK([['a', true]], 2),
  'fixture-noblock': `console.log('just noise, no result block');`,
  'fixture-nomarker': `console.log(JSON.stringify({ checks: [['a', true]], exceptions: 0 }));`,
  'fixture-junk-after': BLOCK([['a', true]], 0) + `\nconsole.log('{"trailing": "a log line, not the block"}');`,
  'fixture-empty': BLOCK([], 0),
  'fixture-fatal': `console.log('__SNOW_RESULT_BEGIN__'); console.log(JSON.stringify({ checks: [['a', true], ['b', true]], exceptions: 0, fatal: 'fixture mid-scenario boom' })); console.log('__SNOW_RESULT_END__');`,
  'fixture-hang': `setInterval(() => {}, 1000);`,
  'fixture-truthy': BLOCK([['a', 1], ['b', true]], 0),
  'fixture-unsettled': BLOCK([['a', 'UNSETTLED'], ['b', true]], 0),
  'fixture-throw': [
    "import { launchDrive, finish, PATTERNS_GITHUB_IO } from './harness.mjs';",
    'const { proc, ev } = await launchDrive({ patterns: PATTERNS_GITHUB_IO });',
    'const R = { checks: [], exceptions: [] };',
    'const ok = (name, cond) => R.checks.push([name, cond === true]);',
    "ok('a throwing page evaluation must fail the drive, not pass it', await ev(`(() => { throw new Error('fixture boom') })()`));",
    'finish(R, proc);',
  ].join('\n'),
};
const EXPECT_PASS = { 'fixture-ok': true, 'fixture-junk-after': true };

let failures = 0;
const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); if (!cond) failures++; };

try {
  for (const [name, src] of Object.entries(FIXTURES)) {
    fs.writeFileSync(path.join(HERE, name + '.mjs'), src + '\n');
  }
  for (const name of Object.keys(FIXTURES)) {
    const env = { ...process.env, RUNNER_TIMEOUT_MS: '2500' };
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), name], { cwd: HERE, env, encoding: 'utf8', timeout: 60000 });
    const elapsed = Date.now() - t0;
    const wantPass = !!EXPECT_PASS[name];
    check(`${name}: runner exit ${wantPass ? 0 : 1}`, (r.status === 0) === wantPass);
    check(`${name}: runner printed a verdict`, new RegExp(name + ':.*(PASS|FAIL)').test(r.stdout || ''));
    const timeLines = (r.stdout || '').match(new RegExp(`^DRIVE_TIME ${name} \\d+\\.\\d$`, 'gm')) || [];
    check(`${name}: runner printed exactly one DRIVE_TIME line`, timeLines.length === 1);
    if (name === 'fixture-hang') check('fixture-hang: killed promptly by the runner timeout', elapsed < 30000);
    if (name === 'fixture-fatal') check('fixture-fatal: the recorded fatal is printed in the drive summary', /FATAL: fixture mid-scenario boom/.test(r.stdout || ''));
  }
  // UNSETTLED gets exactly one in-process retry; a retry that settles passes, a still-unsettled drive fails.
  const retryName = 'fixture-unsettled-retry';
  const retryMarker = path.join(HERE, retryName + '.marker');
  try { fs.unlinkSync(retryMarker); } catch {}
  fs.writeFileSync(path.join(HERE, retryName + '.mjs'), [
    "import fs from 'node:fs';",
    "const marker = 'fixture-unsettled-retry.marker';",
    "const settled = fs.existsSync(marker);",
    "if (!settled) fs.writeFileSync(marker, '1'); else fs.unlinkSync(marker);",
    "console.log('__SNOW_RESULT_BEGIN__');",
    "console.log(JSON.stringify({ checks: [['a', settled ? true : 'UNSETTLED']], exceptions: 0 }));",
    "console.log('__SNOW_RESULT_END__');",
  ].join('\n') + '\n');
  try {
    const rr = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), retryName], { cwd: HERE, env: { ...process.env, RUNNER_TIMEOUT_MS: '2500' }, encoding: 'utf8', timeout: 60000 });
    check('unsettled: one in-process retry can settle and pass', rr.status === 0 && /fixture-unsettled-retry:.*PASS/.test(rr.stdout || '') && /UNSETTLED - retrying once in-process/.test(rr.stdout || ''));
    const ru = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), 'fixture-unsettled'], { cwd: HERE, env: { ...process.env, RUNNER_TIMEOUT_MS: '2500' }, encoding: 'utf8', timeout: 60000 });
    check('unsettled: a still-unsettled retry fails as UNSETTLED-FAIL', ru.status === 1 && /UNSETTLED-FAIL: a/.test(ru.stdout || ''));
  } finally {
    try { fs.unlinkSync(path.join(HERE, retryName + '.mjs')); } catch {}
    try { fs.unlinkSync(retryMarker); } catch {}
  }
  // Beta 1.96 (deep audit SR-195-09): browser STARTUP failures get a bounded
  // retry in the harness - a cold runner's first Chrome launch can die with
  // no DevTools URL while every later launch works (the scheduled run
  // 41859112876 lost shard 1 exactly that way, twice). fixture-startup is a
  // REAL minimal drive run under a wrapper CHROME_BIN that fails its first
  // invocation and execs the real Chrome afterwards: the drive must PASS
  // (the retry recovered the launch). Run again with a permanently dead
  // CHROME_BIN (/bin/false): the drive must FAIL - a startup retry may never
  // convert a drive that could not run into a pass, nor hang forever.
  const flakyDir = fs.mkdtempSync(path.join('/tmp/', 'selftest-chrome-'));
  const flaky = path.join(flakyDir, 'chrome-flaky.sh');
  fs.writeFileSync(flaky, '#!/bin/sh\nM=' + flakyDir + '/marker\nif [ -f "$M" ]; then rm -f "$M"; exec "' + (process.env.CHROME_BIN || '/usr/bin/google-chrome') + '" "$@"; fi\ntouch "$M"; echo "simulated cold-start failure" >&2; exit 1\n');
  fs.chmodSync(flaky, 0o755);
  fs.writeFileSync(path.join(HERE, 'fixture-startup.mjs'), [
    "import { launchDrive, finish } from './harness.mjs';",
    'const { proc, ev } = await launchDrive({});',
    'const R = { checks: [], exceptions: [] };',
    "R.checks.push(['the drive launched and evaluated', (await ev('1 + 1')) === 2]);",
    'finish(R, proc);',
  ].join('\n') + '\n');
  try {
    const r1 = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), 'fixture-startup'], { cwd: HERE, env: { ...process.env, CHROME_BIN: flaky, RUNNER_TIMEOUT_MS: '120000' }, encoding: 'utf8', timeout: 180000 });
    const startupOk = r1.status === 0 && /fixture-startup:.*PASS/.test(r1.stdout || '');
    check('fixture-startup: a first-launch failure is retried and the drive passes', startupOk);
    // On failure, print what the run captured - a failure whose
    // evidence was discarded is undiagnosable.
    if (!startupOk) console.log('fixture-startup r1 status ' + r1.status + ' stdout tail:\n' + String(r1.stdout || '').slice(-1200) + '\nstderr tail:\n' + String(r1.stderr || '').slice(-1200));
    const t0d = Date.now();
    const r2 = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), 'fixture-startup'], { cwd: HERE, env: { ...process.env, CHROME_BIN: '/bin/false', RUNNER_TIMEOUT_MS: '120000' }, encoding: 'utf8', timeout: 180000 });
    check('fixture-startup: a permanently dead browser still FAILS the drive (never a pass, never a hang)', r2.status === 1 && /fixture-startup:.*FAIL/.test(r2.stdout || '') && (Date.now() - t0d) < 150000);
  } finally {
    try { fs.unlinkSync(path.join(HERE, 'fixture-startup.mjs')); } catch {}
    try { fs.rmSync(flakyDir, { recursive: true, force: true }); } catch {}
  }
  // Quarantine excuses exact full names only: a same-prefix sibling still gates, a bare token does not.
  const quarPath = path.join(HERE, '..', 'quarantine.json');
  const quarBackup = fs.existsSync(quarPath) ? fs.readFileSync(quarPath, 'utf8') : null;
  const HELD = 'A8e wake lock requested and HELD while the download runs';
  const IDLE = 'A8e no wake lock is requested while no download runs';
  const quarDrives = {
    'fixture-quar': BLOCK([[HELD + ' | held observed mid-flight: false', false], ['A9 an unrelated check', true]], 0),
    'fixture-quar2': BLOCK([[HELD + ' | held observed mid-flight: false', false], [IDLE + ' | reqs 3', false]], 0),
    'fixture-quar3': BLOCK([[HELD + ' | held observed mid-flight: true', true]], 0),
    'fixture-quar4': BLOCK([[HELD + ' | held observed mid-flight: false', false]], 0),
    'fixture-create-tail': [
      "import { finishCreate } from './harness-create.mjs';",
      "const R = { checks: [['C1 a create-family check', false]], exceptions: 0 };",
      'finishCreate(R, { kill() {} }, null);',
    ].join('\n'),
  };
  try {
    for (const [n, src] of Object.entries(quarDrives)) fs.writeFileSync(path.join(HERE, n + '.mjs'), src + '\n');
    const runQuar = (n) => spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), n], { cwd: HERE, env: { ...process.env, RUNNER_TIMEOUT_MS: '2500' }, encoding: 'utf8', timeout: 60000 });
    const before = runQuar('fixture-quar');
    check('quarantine: a failure gates when no entry names the drive', before.status === 1 && /fixture-quar:.*FAIL/.test(before.stdout || ''));
    const rec = quarBackup ? JSON.parse(quarBackup) : { about: 'selftest', entries: [] };
    rec.entries = [...(rec.entries || []),
      { drive: 'fixture-quar', checks: [HELD] },
      { drive: 'fixture-quar2', checks: [HELD] },
      { drive: 'fixture-quar3', checks: [HELD] },
      { drive: 'fixture-quar4', checks: ['A8e'] },
      { drive: 'fixture-create-tail', checks: ['C1 a create-family check'] }];
    fs.writeFileSync(quarPath, JSON.stringify(rec, null, 1) + '\n');
    const excused = runQuar('fixture-quar');
    check('quarantine: a named failed check does not gate', excused.status === 0 && /fixture-quar:.*PASS/.test(excused.stdout || ''));
    check('quarantine: the excused failure is printed as QUARANTINED', /QUARANTINED-FAIL.*A8e wake lock requested and HELD/.test(excused.stdout || ''));
    const mixed = runQuar('fixture-quar2');
    check('quarantine: a same-prefix sibling failure still gates', mixed.status === 1 &&
      new RegExp('FAILED: ' + IDLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(mixed.stdout || '') &&
      /QUARANTINED-FAIL.*A8e wake lock requested and HELD/.test(mixed.stdout || ''));
    const passed = runQuar('fixture-quar3');
    check('quarantine: a named passing check prints QUARANTINED-PASS', passed.status === 0 && /QUARANTINED-PASS.*A8e wake lock requested and HELD/.test(passed.stdout || ''));
    const token = runQuar('fixture-quar4');
    check('quarantine: a bare token entry no longer excuses the check', token.status === 1 && /FAILED: A8e wake lock requested and HELD/.test(token.stdout || ''));
    const standalone = spawnSync(process.execPath, [path.join(HERE, 'fixture-create-tail.mjs')], { cwd: HERE, encoding: 'utf8', timeout: 60000 });
    check('create tail: finishCreate exits 0 even with a failed check (the runner contract)', standalone.status === 0 && /__SNOW_RESULT_BEGIN__/.test(standalone.stdout || ''));
    const createTail = runQuar('fixture-create-tail');
    check('create tail: a quarantined-only failure still passes under the runner', createTail.status === 0 &&
      /fixture-create-tail:.*PASS/.test(createTail.stdout || '') && /QUARANTINED-FAIL.*C1 a create-family check/.test(createTail.stdout || ''));
    fs.writeFileSync(quarPath, '{malformed json');
    const malformed = runQuar('fixture-quar');
    check('quarantine: a malformed record refuses the run', malformed.status === 2 && /malformed/.test(malformed.stderr || ''));
  } finally {
    if (quarBackup === null) { try { fs.unlinkSync(quarPath); } catch {} } else fs.writeFileSync(quarPath, quarBackup);
    for (const n of Object.keys(quarDrives)) { try { fs.unlinkSync(path.join(HERE, n + '.mjs')); } catch {} }
  }
  // a shard run on a dead browser classifies as infrastructure: exit 3, zero drives run
  const pre = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), '--shard', '1'], { cwd: HERE, env: { ...process.env, CHROME_BIN: '/bin/false', RUNNER_TIMEOUT_MS: '2500' }, encoding: 'utf8', timeout: 120000 });
  check('preflight: a dead runner exits 3 (infrastructure, not a drive verdict)', pre.status === 3);
  check('preflight: the classification is printed', /SHARD PREFLIGHT: INSUFFICIENT OBSERVATION \(infrastructure\)/.test(pre.stdout || '') && /BROWSER TESTS: INSUFFICIENT OBSERVATION/.test(pre.stdout || ''));
  check('preflight: no drive ran', !/^DRIVE_TIME /m.test(pre.stdout || ''));
  // A drive whose per-drive temp dir cannot be created still runs, and the fallback is announced.
  const blockedHome = fs.mkdtempSync(path.join('/tmp/', 'selftest-home-'));
  fs.writeFileSync(path.join(blockedHome, '.cache'), 'a file, not a directory');
  const tmpWarn = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), 'fixture-ok'], { cwd: HERE, env: { ...process.env, HOME: blockedHome, RUNNER_TIMEOUT_MS: '2500' }, encoding: 'utf8', timeout: 60000 });
  check('temp fallback: the drive still runs and passes', tmpWarn.status === 0 && /fixture-ok:.*PASS/.test(tmpWarn.stdout || ''));
  check('temp fallback: the warning names the drive and the fallback', /WARNING fixture-ok: per-drive temp dir failed/.test(tmpWarn.stderr || '') && /falls back to the shared temp dir/.test(tmpWarn.stderr || ''));
  try { fs.rmSync(blockedHome, { recursive: true, force: true }); } catch {}
  // One combined run: a single bad drive must fail the whole suite.
  const all = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), ...Object.keys(FIXTURES)], { cwd: HERE, env: { ...process.env, RUNNER_TIMEOUT_MS: '2500' }, encoding: 'utf8', timeout: 120000 });
  check('combined run: exit 1 when any drive fails', all.status === 1);
  check('combined run: summary line reports FAIL', /BROWSER TESTS: FAIL/.test(all.stdout || ''));
  check('combined run: one DRIVE_TIME line per drive', ((all.stdout || '').match(/^DRIVE_TIME /gm) || []).length === Object.keys(FIXTURES).length);
} finally {
  for (const name of Object.keys(FIXTURES)) {
    try { fs.unlinkSync(path.join(HERE, name + '.mjs')); } catch {}
  }
}
console.log(failures === 0 ? 'RUNNER SELF-TEST: PASS' : `RUNNER SELF-TEST: FAIL (${failures})`);
process.exit(failures === 0 ? 0 : 1);
