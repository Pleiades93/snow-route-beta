import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Create glow + casing fix proof (fix_id: create-glow-casing-fix,
// Beta 1.216, 2026-11-16). Two Andrew-picked scopes from the
// create-glow-casing sample round (his Davos trim-view screenshots):
//
//   G - THE GLOW SPEARS ARE GONE. The 1.211 shader mesh was built one
//       ribbon per sector part, and the sector geometry carries REPEATED
//       consecutive points at the sector cuts (Velmar: 13 across its 14
//       parts). A repeated point is a zero-length segment whose normal
//       is (0,0); the miter beside it dots against that zero normal, the
//       cos clamp takes its 0.45 floor, and the whole cross-section
//       stretches x2.22 while its distance attribute still claims the
//       ring distance - full-strength glow thrown sideways at every
//       joint (sample round census on the shipped construction: 336 of
//       5,268 vertices >4 m beyond their claimed distance, worst
//       claiming 20 m and sitting at 44.8 m; on screen ~4.3x stronger
//       near joints - the blotches). The fix: crGlowBuildMesh stitches
//       the fed parts into continuous runs (crGlowStitchFeats) and
//       drops repeated consecutive points before meshing. THE GATE
//       ASSERTION: over a synthetic sector feed carrying the defect
//       (chained parts, shared endpoints, repeated points inside parts),
//       NO mesh vertex sits farther than its claimed distance + 1 m
//       from its own street's centreline. On unmodified main the same
//       feed throws vertices to ~44 m claiming 20 (excess ~24 m) and
//       this proof fails. syncCrGlow's chosen-sectors computation
//       (1.209) is pinned byte-present and untouched - only the mesh
//       construction changed. Clean-geometry invariants from the 1.211
//       proof (78 / 126 / 0 vertices) must hold exactly: stitching and
//       dedupe may not alter a clean feed's mesh by one vertex.
//   C - THE CASING IS VARIANT B (Andrew's pick from the samples): the
//       draft casing anchor crZoomW(12.75) -> crZoomW(9.75) - the extra
//       width over the line halved (reveal 3.0 -> 1.5 px/side, band
//       8.25 -> 6.75 m at z16.5), same near-black, same round caps.
//       crDraftLine (6.75) and crDraftHit (the 24 px tap target - a tap
//       target, not paint) are pinned unchanged. crGlowCasingHalfM
//       follows the anchor (6.375 -> 4.875 px), and the reach floor is
//       pinned by arithmetic at Vaughan's latitude: at z16+ the casing
//       half (~4.2 m) is under the 4.95 m kerb, so the floor term is
//       <= 0 and the approved breath runs untouched; at z15 the floor
//       is ~7.6 m (was ~13.4 m), still holding the falloff's 30%-at-the-
//       casing-edge property by construction.
//   V - the bump agrees: #ver label, WHATSNEW and the CHANGELOG top
//       entry all read Beta 1.216.
//
// Run from the repo root:  node tests/proof/proof-create-glow-casing-fix.mjs

// The create glow is the engine stack's second seat; G pins the stitch, the sink, the absence.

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
const head = readFileSync('parts/head.html', 'utf8');
const app4 = readFileSync('parts/app4.js', 'utf8');
const changelog = readFileSync('docs/archive/CHANGELOG-beta-history.md', 'utf8');

// ================= G - the glow spears =================
console.log('G - the create glow mesh cannot throw spears');
check('G: crGlowStitchFeats chains parts on endpoint coincidence, both directions',
  pick.includes('function crGlowStitchFeats(feats)') && pick.includes('L.coords.push(...c.slice(1))') && pick.includes('L.coords.unshift(...c.slice(0, -1))'));
check('G: the metre-built shader mesh is gone (no builder, no rings, no rgb helper, no custom layer)',
  !pick.includes('function crGlowBuildMesh') && !pick.includes('CR_GLOW_RINGS') &&
  !pick.includes('function crGlowRgb') && !pick.includes("id: 'crGlowShader'"));
const syncSrc = extractFn(pick, 'syncCrGlow');
check('G: syncCrGlow chosen-sectors computation untouched (the 1.209 feed contract)',
  // issue #179: all three pins scoped to syncCrGlow's own body - the street
  // record read also stands in four other functions and must not carry them.
  !!syncSrc && syncSrc.includes('const rec = crStreetParts(name);') && syncSrc.includes('if (!set.has(i)) continue;\n    const L = rec.parts[i];') && syncSrc.includes('window.GLP.setCrGlow') && syncSrc.includes('crGlowStitchFeats(feats)'));

const stitchSrc = extractFn(pick, 'crGlowStitchFeats');
check('G: stitch source extractable', !!stitchSrc);
if (stitchSrc) {
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(stitchSrc, ctx);
  const run = expr => vm.runInContext(expr, ctx);
  const feat = (coords, col) => ({ type: 'Feature', properties: { col }, geometry: { type: 'LineString', coordinates: coords } });

  // The defect feed: one raspberry street in three chained parts, a
  // repeated point in two parts, one crossing gold street.
  const A = [-79.5600, 43.8000], B = [-79.5580, 43.8000], C = [-79.5560, 43.8000],
        D = [-79.5540, 43.8007], E = [-79.5520, 43.8014], F = [-79.5500, 43.8021];
  const G1 = [-79.5550, 43.7985], G2 = [-79.5550, 43.8030];
  ctx.feed = [
    feat([A, B, B, C], '#ef476f'),
    feat([C, D, D, E], '#ef476f'),
    feat([E, F], '#ef476f'),
    feat([G1, G2], '#ffc233')
  ];
  const out = run('crGlowStitchFeats(feed)');
  check('G: the defect feed stitches to two features - the chained street and the unmerged crossing street',
    out.length === 2, 'features=' + out.length);
  const rasp = out.find(f => f.properties.col === '#ef476f');
  const gold = out.find(f => f.properties.col === '#ffc233');
  check('G: the chained line runs A to F through every part (8 coords: the shared joints carried once)',
    !!rasp && rasp.geometry.coordinates.length === 8 &&
    JSON.stringify(rasp.geometry.coordinates[0]) === JSON.stringify(A) &&
    JSON.stringify(rasp.geometry.coordinates[7]) === JSON.stringify(F),
    rasp ? 'coords=' + rasp.geometry.coordinates.length : 'no raspberry feature');
  check('G: the crossing street stands alone, untouched',
    !!gold && gold.geometry.coordinates.length === 2);
  ctx.f1 = feat([[-79.55, 43.80], [-79.54, 43.80]], '#ffc233');
  check('G: a clean single feature passes through unchanged', run('crGlowStitchFeats([f1])').length === 1 &&
    run('crGlowStitchFeats([f1])')[0].geometry.coordinates.length === 2);
  check('G: no features - empty feed, empty stitch', run('crGlowStitchFeats([])').length === 0);
}

// ================= C - casing variant B =================
console.log('C - the draft casing is variant B, the floor follows it');
check('C: crDraftCase wears the halved casing ratio on the road curve, same near-black (Beta 1.323 re-derivation: the 9.75 anchor is now the kept ratio 9.75/6.75 off crRoadW)',
  pick.includes("'line-color': 'rgba(10,14,34,.55)', 'line-width': crRoadScale(9.75 / 6.75)"));
check('C: the old anchors are gone from the casing (no 12.75, no crZoomW anywhere)', !pick.includes('crZoomW(12.75)') && !pick.includes('crZoomW'));
check('C: crDraftLine wears the road curve itself and crDraftHit stays the 24 px tap target',
  pick.includes("'line-width': window.GLP.crRoadW") && pick.includes("'line-width': 24 }"));
check('C: the shader-era casing coupling is deleted with the shader (no casing-half helper, no reach floor)',
  !pick.includes('crGlowCasingHalfM') && !pick.includes('crGlowSetFeatures'));

// ================= V - the bump =================
check('V: the CHANGELOG accounts the maintenance PR since 1.215', changelog.includes('plus 1 maintenance PR since Beta 1.215'));

console.log(pass + ' pass, ' + fail + ' fail');
process.exit(fail === 0 ? 0 : 1);
