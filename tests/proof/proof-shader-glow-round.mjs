import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

// Shader glow round proof (fix_id: shader-glow-round, Beta 1.211,
// 2026-11-15). Three Andrew-approved scopes, one round:
//
//   G - the create flow's sector-trim glow is the SHADER glow Andrew
//       approved from the real sample (work/glow-shader-sample): the
//       1.208 five-layer blur stack is retired; ONE custom WebGL layer
//       (crGlowShader) draws a ribbon mesh built in METRES - seven
//       cross-section rings carrying a per-vertex distance attribute,
//       a fragment falloff that is full-strength inside the 4.95 m kerb
//       and decays (1-t)^2 across a breathing reach (4.0 s cycle, reach
//       5<->9 m, peak 0.50<->0.80 in phase), miter joins clamped at
//       cos 0.45, round end caps, premultiplied "over" blending so
//       crossings saturate at the class colour. syncCrGlow stays the
//       ONE writer (chosen sectors only - its feature-set contract is
//       pinned by proof-trim-glow-path-pills S1); here the MESH and the
//       SHADER are pinned. On unmodified main every G check fails (the
//       blur stack is still there and no mesh builder exists).
//   W - the wording sweep: no user-facing string calls the in-progress
//       clean a "run" (Andrew: "we're not running"). The Pace header
//       reads 'Current clean'; the start/finish/cancel/resume/restore
//       strings say "clean". Internal identifiers and comments are
//       untouched by design and are NOT checked here.
//   I - the two tab icons Andrew picked from the sample page: Streets
//       is the straight-on road (one evenodd path, the sample's own
//       path), Settings is the spoked cog authored as ONE nonzero path
//       (12 teeth + ring outer + ring inner + 3 spokes + hub = 18 subpaths; the ring's
//       inner circle wound against the rest, so the spokes are part of
//       the same connected silhouette - no gap by construction).
//
// Run from the repo root:  node tests/proof/proof-shader-glow-round.mjs

// 1.322: the shader is deleted; the writer sinks through GLP.setCrGlow into the engine's stack.

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (detail ? ' - ' + detail : '')); }
}
function extractFn(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) return null;
  let j = src.indexOf('{', i), d = 0, k = j;
  for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) break; } }
  return src.slice(i, k + 1);
}

const pick = readFileSync('parts/create-pick.js', 'utf8');
const engine = readFileSync('parts/engine.js', 'utf8');
const app3 = readFileSync('parts/app3.js', 'utf8');
// Phase 5 re-pin: app4 reads resolve @@GLYPH tokens from assets/glyphs; payload claims and sha pins unchanged.
const resolveGlyphs = (s) => s.replace(/@@GLYPH:([a-z0-9-]+)@@/g, (m, stem) => readFileSync('assets/glyphs/' + stem + '.webp').toString('base64'));
const app4 = resolveGlyphs(readFileSync('parts/app4.js', 'utf8'));

// ================= G - the create glow seat =================
console.log('G - create trim glow is the engine glow stack in its second seat');
check('G: the blur stack is gone (no crGlow1-5 layers, no line-blur, no crGlow source)',
  !/crGlow[1-5]\b/.test(pick) && !pick.includes('line-blur') && !pick.includes('CR_GLOW_SRC'));
check('G: the shader construction is deleted (no custom layer, no mesh builder, no rings, no casing-half helper)',
  !pick.includes("id: 'crGlowShader'") && !pick.includes('function crGlowBuildMesh') && !pick.includes('CR_GLOW_RINGS') &&
  !pick.includes('function crGlowRgb') && !pick.includes('function crGlowCasingHalfM') && !pick.includes('crGlowSetFeatures'));
check('G: the writer sink is the engine seat: syncCrGlow hands the stitched features to GLP.setCrGlow',
  pick.slice(pick.indexOf('function syncCrGlow()'), pick.indexOf('function renderDraft()')).includes('window.GLP.setCrGlow') &&
  pick.slice(pick.indexOf('function syncCrGlow()'), pick.indexOf('function renderDraft()')).includes('crGlowStitchFeats(feats)'));
check('G: the stitch survives (chained lines keep interior joints cap-free under the line stack)',
  pick.includes('function crGlowStitchFeats(feats)'));
check('G: the seat is built in the engine: crGlow source plus the five cr-glow layers inside addStack',
  engine.includes("GLM.addSource('crGlow'") && engine.includes('function addCrGlowLayers(add, line)') &&
  engine.includes('addCrGlowLayers(add, line);') && engine.includes("add(line('cr-glow4', 'crGlow'") &&
  engine.includes("add(line('cr-glow3', 'crGlow'"));

// ================= W - the wording sweep =================
console.log('W - no user-facing string calls the in-progress clean a run');
check('W: Pace header reads Current clean', app3.includes("phT.textContent = 'Current clean'"));
check('W: Pace empty line says finish a clean', app3.includes('When you finish a clean and tap Finish'));
check('W: the start survivor is the banner and says this clean', app3.includes("showBanner('This clean is not saving', 'Storage problem - keep a backup of your marks')"));
check('W: the cancel warnings are cut entirely (1.296) - no cancel wording remains to misname the clean',
  !app3.includes('Start cancelled'));
check('W: finish storage banner says clean intact', app3.includes("'Finish stopped', 'Storage is full - your clean is intact'"));
check('W: the resume pill is gone since 1.221 and no resume wording calls it a run', !app4.includes("toast('Resumed clean") && !app4.includes("toast('Resumed run"));
check('W: none of the old run strings remain in UI literals',
  !app3.includes("phT.textContent = 'This run'") && !app3.includes('finish a run and tap Finish') &&
  !app3.includes('the run state could not be saved') && !app3.includes('— run erased') &&
  !app3.includes('the run may return on reload') && !app3.includes('finish stopped, run intact') &&
  !app4.includes("toast('Resumed run") && !app4.includes('marks made during the run'));

// ================= I - the two tab icons =================
// Beta 1.220 re-derivation (TEST/design class): the ICONS table ships EMPTY
// now and the artwork Andrew picked for these two slots lives in the pack
// maps - the default pack (Glyph Neue) carries them. The checks pin the
// picks' identity at their new home, byte-for-byte, at the same strength,
// and pin the table's emptiness that makes the pack the only source.
console.log('I - Streets and Settings icons are the picked artwork (the default pack carries them since Beta 1.220)');
check('I: the ICONS entries for streets and gear ship empty (the mint table carries no artwork)', /^  streets: ''/m.test(app4) && /^  gear: ''/m.test(app4));
const gBlockI = (app4.match(/const GLYPH_ICONS = (?:\/\*\*[\s\S]*?\*\/ )?\(\{([\s\S]*?)\n\}\);?/) || [])[1] || '';
const gLine = k => (gBlockI.match(new RegExp('^  ' + k + ": \\{ d: '([^']+)', n: '([^']+)' \\},?", 'm')) || []);
const uriHashB = u => createHash('sha256').update(Buffer.from(u.split(',')[1], 'base64')).digest('hex');
check('I: Streets wears the picked highway artwork in the default pack (decoded day URI sha256)',
  !!gLine('streets')[1] && uriHashB(gLine('streets')[1]) === 'c5afd163544bcf2e85ddfa49cbe20c3e0dee5ded3c4813bd82aaaaff67050b85', gLine('streets')[1] ? uriHashB(gLine('streets')[1]) : 'missing');
check('I: Settings wears the picked cog artwork in the default pack (decoded day URI sha256)',
  !!gLine('gear')[1] && uriHashB(gLine('gear')[1]) === '903ed9f57d1aa48fe28fc1f0d75a3723afe6d966dfd2f3ac56e7ff0a4172691e', gLine('gear')[1] ? uriHashB(gLine('gear')[1]) : 'missing');

console.log(pass + ' pass, ' + fail + ' fail');
process.exit(fail === 0 ? 0 : 1);
