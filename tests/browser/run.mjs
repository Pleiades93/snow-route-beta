// Runs the deterministic browser drives in tests/browser/ and aggregates
// their results. Each drive boots the app in headless Chromium (via the
// Chrome DevTools Protocol, Node built-ins only), prints a JSON block
//   { checks: [[name, passed], ...], exceptions: <count> }
// as its final output. The verdict is computed here and requires ALL of:
// a parseable result block, every check passed, zero page exceptions, NO
// recorded fatal, and the child exiting with code 0. (Test-suite
// restructure, 2026-11-09: drives record a mid-scenario crash as R.fatal
// in their catch and still print their surviving checks - before this fix
// the runner never read R.fatal, so a drive that died halfway could PASS
// on the checks it happened to complete. A recorded fatal now FAILS the
// drive and is printed in its summary line. Proven by the fixture-fatal
// case in tests/browser/selftest-runner.mjs.) A drive that prints a passing block and
// then terminates abnormally FAILS (audit finding T-01, 2026-10-28), and a
// drive that never finishes is killed at the timeout and FAILS.
// tests/browser/selftest-runner.mjs proves each of these verdicts.
//
// Usage:
//   node tests/browser/run.mjs              # all drives
//   node tests/browser/run.mjs drive83      # one drive
// Browser binary: CHROME_BIN env var, else /opt/meta-chromium/chrome when
// present, else google-chrome from PATH (the drives apply the same rule).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// Quarantine (flake rule): tests/quarantine.json names checks whose
// failures print but do not gate, until their lift condition lands.
const QUARANTINE_PATH = path.join(HERE, '..', 'quarantine.json');
let quarantine = [];
if (fs.existsSync(QUARANTINE_PATH)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(QUARANTINE_PATH, 'utf8'));
    if (!parsed || !Array.isArray(parsed.entries)) throw new Error('entries is not an array');
    quarantine = parsed.entries;
  } catch (e) {
    console.error('run.mjs: tests/quarantine.json is malformed (' + String((e && e.message) || e).slice(0, 200) + '); refusing to run - fix or remove the file');
    process.exit(2);
  }
}
const quarantinedNames = (drive) => {
  const set = new Set();
  for (const e of quarantine) if (e && e.drive === drive && Array.isArray(e.checks)) for (const t of e.checks) set.add(String(t));
  return set;
};
// Quarantine matching is exact equality on the name proper, before the " | " reading.
const checkName = (n) => String(n).split(' | ')[0];
// Test-suite restructure (2026-11-09): 73 -> 62 drives. Absorbed and
// deleted: 65/66 (->118), 144 (->86), 122/134/139 (->135), 157/158 (->156),
// 167 (->147), 179 (->178), 119 (->e2e-offline E24). Duplicate checks cut
// only where a line-level proof showed an equal-or-stronger assertion in
// the host; see the restructure record for the per-merge proofs.
// Testing-efficiency rollout (2026-11-23): the roster is GENERATED from
// the disk - every drive*.mjs file in this directory is in the battery,
// so adding a drive is dropping in the file, never editing a list here
// (the hand-kept ALL list this replaces drifted exactly the way the
// generated shard lists did). check-shard-coverage.py proves this glob,
// scripts/shard-durations.json and the partition all name the same set.
const ALL = fs.readdirSync(HERE)
  .filter(f => /^drive\d+\.mjs$/.test(f))
  .map(f => f.slice(0, -4))
  .sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)));

// Runtime shard balancing (testing-efficiency rollout, 2026-11-23): the
// eight CI shards used to be hand-pasted drive lists in checks.yml,
// generated offline by scripts/gen-shards.py - a mirror that could drift
// from the durations it was balanced on. The runner now computes its own
// share at runtime from scripts/shard-durations.json, using the SAME
// deterministic partition rule gen-shards.py states (longest-processing-
// time: drives sorted by duration descending, ties by name, each assigned
// to the currently lightest shard, ties to the lowest shard number; a
// drive with no measured duration gets the median of the measured set;
// names ascending inside a shard). scripts/check-shard-coverage.py
// proves this partition and the Python statement agree shard for shard,
// and that the durations file names exactly the roster.
//   node tests/browser/run.mjs --shard 3          run shard 3's drives
//   node tests/browser/run.mjs --shard 3 --list   print them, run nothing
const SHARD_COUNT = 8;
function shardPartition() {
  const dur = JSON.parse(fs.readFileSync(path.join(HERE, '..', '..', 'scripts', 'shard-durations.json'), 'utf8')).seconds;
  const known = ALL.filter(n => n in dur).map(n => dur[n]).sort((a, b) => a - b);
  const mid = known.length / 2;
  const fallback = known.length === 0 ? 10 : (Number.isInteger(mid) ? (known[mid - 1] + known[mid]) / 2 : known[Math.floor(mid)]);
  const weight = n => (n in dur ? dur[n] : fallback);
  const order = [...ALL].sort((a, b) => (weight(b) - weight(a)) || (a < b ? -1 : a > b ? 1 : 0));
  const shards = Array.from({ length: SHARD_COUNT }, () => []);
  const totals = new Array(SHARD_COUNT).fill(0);
  for (const n of order) {
    let best = 0;
    for (let k = 1; k < SHARD_COUNT; k++) if (totals[k] < totals[best]) best = k;
    shards[best].push(n); totals[best] += weight(n);
  }
  return shards.map(s => s.sort());
}
const argv = process.argv.slice(2);
let names;
if (argv.includes('--shard')) {
  const n = Number(argv[argv.indexOf('--shard') + 1]);
  const shards = shardPartition();
  if (!(Number.isInteger(n) && n >= 1 && n <= SHARD_COUNT)) { console.error(`run.mjs: --shard needs an integer 1..${SHARD_COUNT}, got ${argv[argv.indexOf('--shard') + 1]}`); process.exit(2); }
  if (argv.includes('--list')) { console.log(shards[n - 1].join(' ')); process.exit(0); }
  names = shards[n - 1];
} else {
  names = argv.length ? argv : ALL;
}
// a dead WebGL runner fails here as infrastructure, before it can poison every map drive in the shard
if (argv.includes('--shard') || argv.length === 0) {
  // the probe imports lazily: --list mode must run in a bare tree with no harness beside the runner
  const { probeWebGL } = await import('./harness.mjs');
  let probe = null, probeErr = null;
  try { probe = await probeWebGL(); } catch (e) { probeErr = e; }
  if (!probe || !probe.ok) {
    const evidence = probeErr
      ? 'probe launch failed: ' + String((probeErr && probeErr.message) || probeErr).slice(0, 200)
      : 'webgl2: ' + (probe && probe.webgl2) + ', webgl: ' + (probe && probe.webgl) + ', error: ' + (probe && probe.error);
    console.log('SHARD PREFLIGHT: INSUFFICIENT OBSERVATION (infrastructure) - this runner cannot create a WebGL context (' + evidence + '); no drives were run and no drive failed');
    console.log('BROWSER TESTS: INSUFFICIENT OBSERVATION (infrastructure: WebGL unavailable on this runner)');
    process.exit(3);
  }
  console.log('SHARD PREFLIGHT: WebGL available (' + (probe.webgl2 || probe.webgl) + ')');
}
const TIMEOUT_MS = Number(process.env.RUNNER_TIMEOUT_MS) || 300000;

// Tranche 1 (2026-11-07) cleanup ownership: each drive spawns DETACHED,
// so it leads its own process group, and the runner terminates the WHOLE
// group - drive process plus every browser it launched - on every exit
// path (pass, fail, exception, timeout). Before this, the timeout path
// killed only the drive's Node process and an exception exit killed
// nothing at all: the drive's Chrome survived as an orphan, and orphans
// compounded the local rig's contention across a battery (flake log,
// 2026-11-07 night). The harness carries the same ownership inside the
// drive (an exit hook in harness.mjs); this is the runner-side net that
// also covers the bespoke rigs, which spawn their browsers directly.
// Proven by tests/browser/selftest-cleanup.mjs. Verdict logic below is
// untouched - selftest-runner.mjs still proves every verdict.
const liveGroups = new Set();
function killGroup(p) { try { process.kill(-p.pid, 'SIGKILL'); } catch (e) {} try { p.kill('SIGKILL'); } catch (e) {} }
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { for (const p of liveGroups) killGroup(p); process.exit(sig === 'SIGINT' ? 130 : 143); });
}

// Per-drive temp ownership (2026-11-22): on the local rig /tmp is a 512M
// tmpfs, and every drive used to leave Chromium residue in it - the
// harness kills its browsers on exit but nothing deleted their profile
// and temp dirs, so a dense day of batteries filled the scratch disk and
// poisoned later runs (ENOSPC presents as unrelated drive failures). Each
// drive child now gets a TMPDIR of its own on the home disk, removed when
// the drive closes; the harness and the create rigs build their browser
// profiles under TMPDIR, so a drive's whole temp footprint lives and dies
// inside its own dir. The runner NEVER sweeps shared temp directories by
// name or timestamp (Beta 1.272, Codex P2 on PR #168: a name+time sweep of
// /tmp can delete another live drive's profile - the owned-dir model is
// the fix, not a narrower sweep).
const DRIVE_TMP_BASE = path.join(os.homedir(), '.cache', 'sdt'); // SHORT on purpose: Chromium's singleton socket lives under TMPDIR and dies (SIGABRT, "Socket path too long") past the ~108-char unix-socket limit - the drive name stays OUT of the path for the same reason (fixture-orphan-throw's long name was the first to cross it, CI 2026-11-22)

function runOne(name) {
  return new Promise(resolve => {
    let driveTmp = null;
    try { fs.mkdirSync(DRIVE_TMP_BASE, { recursive: true }); driveTmp = fs.mkdtempSync(path.join(DRIVE_TMP_BASE, 'd')); } catch (e) {
      console.error(`run.mjs: WARNING ${name}: per-drive temp dir failed (${String((e && e.message) || e).slice(0, 120)}); the drive falls back to the shared temp dir`);
    }
    const env = driveTmp ? { ...process.env, TMPDIR: driveTmp } : process.env;
    const p = spawn(process.execPath, [path.join(HERE, name + '.mjs')], { cwd: HERE, env, detached: true });
    liveGroups.add(p);
    let out = '', err = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; killGroup(p); }, TIMEOUT_MS);
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { err += d; });
    p.on('close', code => {
      clearTimeout(timer); killGroup(p); liveGroups.delete(p);
      if (driveTmp) { try { fs.rmSync(driveTmp, { recursive: true, force: true }); } catch (e) {} }
      resolve({ name, code, out, err, timedOut });
    });
  });
}

// The block sits between the harnesses' marker lines; noise around it cannot break parsing.
const RESULT_BEGIN = '__SNOW_RESULT_BEGIN__';
const RESULT_END = '__SNOW_RESULT_END__';
function parseResults(out) {
  const b = out.lastIndexOf(RESULT_BEGIN);
  if (b < 0) return null;
  const rest = out.slice(b + RESULT_BEGIN.length);
  const e = rest.indexOf(RESULT_END);
  if (e < 0) return null;
  try { return JSON.parse(rest.slice(0, e).trim()); } catch { return null; }
}

let allPass = true;
for (const name of names) {
  const driveT0 = performance.now();
  let r = null;
  let R = null;
  let attempt = 0;
  while (true) {
    attempt++;
    r = await runOne(name);
    R = parseResults(r.out);
    if (!R || !Array.isArray(R.checks) || r.timedOut) break;
    const qNames = quarantinedNames(name);
    const unsettled = R.checks.filter(c => c[1] === 'UNSETTLED' && !qNames.has(checkName(c[0])));
    const otherFailed = R.checks.filter(c => c[1] !== true && c[1] !== 'UNSETTLED' && !qNames.has(checkName(c[0])));
    const exc0 = Array.isArray(R.exceptions) ? R.exceptions.length : (R.exceptions ?? 0);
    if (attempt === 1 && unsettled.length && otherFailed.length === 0 && exc0 === 0 && !R.fatal && r.code === 0 && R.checks.length > 0) {
      console.log(`${name}: UNSETTLED - retrying once in-process: ${unsettled.map(c => checkName(c[0])).join('; ')}`);
      continue;
    }
    break;
  }
  // Machinery tidy (2026-11-23): one machine-readable timing line per
  // drive, printed on EVERY outcome path (pass, fail, no result block,
  // timeout) - CI job logs timestamp every line, so these lines are the
  // raw material for refreshing scripts/shard-durations.json from real
  // runs instead of the 2026-11-09 measurement the balancer carried
  // (38 of its 100 entries were median placeholders). The line is
  // pinned by tests/browser/selftest-runner.mjs.
  console.log(`DRIVE_TIME ${name} ${((performance.now() - driveT0) / 1000).toFixed(1)}`);
  // Testing-efficiency rollout (2026-11-23): surface the harness's fetch
  // failures in the run log even when the drive itself passes - before this
  // they died in the child's stderr, which is only printed on failure paths.
  for (const line of String(r.err || '').split('\n')) if (line.startsWith('[harness fetch-fail]')) console.log(`${name}: ${line}`);
  if (r.timedOut) {
    console.log(`${name}: FAIL - timed out after ${TIMEOUT_MS}ms and was killed`);
    allPass = false;
    continue;
  }
  if (!R || !Array.isArray(R.checks)) {
    console.log(`${name}: FAIL - no result block (exit ${r.code})` + (r.err ? `\n  stderr: ${r.err}` : '')); // full stderr (testing-efficiency rollout, 2026-11-23): the 300-char cut hid the actual error on exactly the failures that needed diagnosing
    allPass = false;
    continue;
  }
  const failed = R.checks.filter(c => c[1] !== true); // Beta 1.95 (deep audit SR-194-07): a check passes only on literal true - a truthy non-boolean (1, a string, an object) is a FAIL, so a drive cannot pass on a value it never actually verified
  // Quarantine excuses only named failed checks - nothing else about the drive.
  const qNames = quarantinedNames(name);
  const isQuarantined = (n) => qNames.has(checkName(n));
  const unsettledFailed = failed.filter(([n, v]) => v === 'UNSETTLED' && !isQuarantined(n));
  const gatingFailed = failed.filter(([n, v]) => v !== 'UNSETTLED' && !isQuarantined(n));
  const quarantinedFailed = failed.filter(([n, v]) => v !== 'UNSETTLED' && isQuarantined(n));
  const quarantinedPassed = R.checks.filter(c => c[1] === true && isQuarantined(c[0]));
  const exc = Array.isArray(R.exceptions) ? R.exceptions.length : (R.exceptions ?? 0);
  const empty = R.checks.length === 0; // Beta 1.94 (deep audit SR-193-06): an empty checks array used to PASS - a drive that ran nothing proved nothing, and a harness break that swallowed a drive's checks would have shipped as green. Zero checks is a failure, named as such.
  const pass = r.code === 0 && !empty && gatingFailed.length === 0 && unsettledFailed.length === 0 && exc === 0 && !R.fatal;
  if (!pass) allPass = false;
  console.log(`${name}: ${R.checks.length - failed.length}/${R.checks.length} checks, ${exc} exceptions - ${pass ? 'PASS' : 'FAIL'}` + (r.code !== 0 ? ` (child exit ${r.code})` : '') + (empty ? ' (no checks ran)' : '') + (R.fatal ? ` FATAL: ${String(R.fatal)}` : ''));
  for (const [n] of gatingFailed) console.log(`  FAILED: ${n}`);
  for (const [n] of unsettledFailed) console.log(`  UNSETTLED-FAIL: ${n}`);
  for (const [n] of quarantinedFailed) console.log(`  QUARANTINED-FAIL (not gating - tests/quarantine.json): ${n}`);
  for (const [n] of quarantinedPassed) console.log(`  QUARANTINED-PASS: ${n}`);
  if (Array.isArray(R.exceptions)) for (const x of R.exceptions) console.log(`  EXC: ${x}`);
}
console.log(allPass ? 'BROWSER TESTS: PASS' : 'BROWSER TESTS: FAIL');
process.exit(allPass ? 0 : 1);
