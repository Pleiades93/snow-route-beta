#!/usr/bin/env python3
"""Build the deployable GitHub Pages files from the canonical source.

BETA 1 form (2026-10-29): the app is a pure MapLibre GL build - the canonical
source already carries the MapLibre tags and there is no Leaflet, no plugin
and no raster/vector mode flip. The build applies exactly TWO scripted
changes to the source:
  1. minification of the bundle's inline script by scripts/minify_bundle.py
     (the pinned esbuild; GF3 proposal 1, Beta 1.308)
  2. a Content-Security-Policy <meta> stamped by scripts/csp_stamp.py, whose
     script/style hashes are computed from the bundle itself
and copies src/sw.js to sw.js. It then verifies:
  * assembly - build the bundle from canonical parts/ in memory
               (scripts/assemble.py; Beta 1.94, audit F-02)
  * parity  - stripping the stamp reproduces the minified source byte-for-byte
  * SEC-10a - the service worker's CORE integrity hashes and URLs equal the
              deployed page tags' (the two copies of the SRI data cannot drift)
  * CSP     - the bundle's stamped policy exactly matches a fresh hash
              computation over the bundle's own inline script/style
  * WHATSNEW - the in-app What's New entry's version equals the displayed
              version (Beta 1.133: a stale entry fails the build, not just
              a registry probe)
  * README  - the README's battery counts equal scripts/release.py's
              derivation from the suite (Beta 1.133, programme C: the
              counts are generated, never hand-kept)

Usage:
  python3 scripts/build-pages.py           build + verify (writes index.html, sw.js)
  python3 scripts/build-pages.py --check   verify only (used by CI)

Standard library only; no dependencies.
"""
import hashlib
import re
import sys
from pathlib import Path

import csp_stamp
import minify_bundle

REPO = Path(__file__).resolve().parent.parent
SW_SRC = REPO / 'src' / 'sw.js'
OUT_INDEX = REPO / 'index.html'
OUT_SW = REPO / 'sw.js'

GL_CSS = '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css" integrity="sha384-MinO0mNliZ3vwppuPOUnGa+iq619pfMhLVUXfC4LHwSCvF9H+6P/KO4Q7qBOYV5V" crossorigin="anonymous">'
GL_JS = '<script async src="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js" integrity="sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj" crossorigin="anonymous"></script>'


def build(src_text: str) -> str:
    s = src_text
    for needle in (GL_CSS, GL_JS):
        assert s.count(needle) == 1, f'anchor not unique/found: {needle[:60]} (count={s.count(needle)})'
    assert 'leaflet@' not in s and 'maplibre-gl-leaflet' not in s, 'Beta 1 source must not load Leaflet or the plugin'
    s = minify_bundle.minify_document(s)
    # The stamp goes on LAST: its hashes cover the bundle's own inline
    # script/style, exactly as the browser will receive them.
    return csp_stamp.apply_stamp(s)


def verify(bundle: str, src_text: str, sw_text: str) -> None:
    stamped = csp_stamp.stamped_policy(bundle)
    assert stamped is not None, 'CSP FAIL: bundle carries no Content-Security-Policy meta'
    assert stamped == csp_stamp.compute_policy(bundle), 'CSP FAIL: stamped policy does not match the bundle code - stale stamp'
    for host in ('tiles.basemaps.cartocdn.com', 'protomaps.github.io'):
        assert f'https://{host}' in stamped, f'CSP FAIL: policy omits map host {host} - the styles fetch tiles/glyphs/sprites from it (2026-10-29 dark-mode incident: tiles.basemaps.cartocdn.com was missing and the whole dark basemap was policy-blocked)'
    assert "worker-src blob: 'self'" in stamped, 'CSP FAIL: worker-src does not allow the same-origin service worker - registration would be policy-blocked and ALL offline capability silently dies (2026-11-01 incident: preload reported saved 0 of 894 on a working connection)'
    cs = next((d.strip() for d in stamped.split(';') if d.strip().startswith('connect-src')), '')
    for host in ('nominatim.openstreetmap.org', 'overpass-api.de', 'overpass.kumi.systems'):
        assert f'https://{host}' in cs.split(), f'CSP FAIL: connect-src omits create-flow service host {host} - the create-a-route street search (Nominatim) and street geometry (Overpass) fetches are refused by the app\'s own policy before they leave the phone (2026-11-06 Beta 1.118 incident: both hosts missing, route creation died behind a "needs internet" toast on an online phone, and drive150\'s in-page fetch stub meant no test ever met the policy)'
    import pathlib
    chg = pathlib.Path(__file__).resolve().parent.parent.joinpath('CHANGELOG.md').read_text()
    mv = re.search(r'## Beta (\d+\.\d+)', chg)
    assert mv, 'VERSION FAIL: CHANGELOG has no Beta entry'
    assert f'id="ver">Beta {mv.group(1)}<' in bundle, f'VERSION FAIL: the displayed version is not the CHANGELOG top entry (Beta {mv.group(1)}) - the in-app update checker compares this text; a stale label disables update detection (2026-11-01: 1.53 shipped still displaying Beta 1.52 because a label edit silently matched nothing)'
    print(f'VERSION check: PASS (displayed version == CHANGELOG top, Beta {mv.group(1)})')
    # WHATSNEW is read on the assembled source: parity below binds
    # the minified bundle to this source byte-for-byte.
    wn = re.search(r"const WHATSNEW = \{[^\n]*\n\s*v: 'Beta (\d+\.\d+)'", src_text)
    assert wn, "WHATSNEW FAIL: no WHATSNEW version found in the assembled source - the About pane's notes lost their version stamp"
    assert wn.group(1) == mv.group(1), f"WHATSNEW FAIL: WHATSNEW.v is Beta {wn.group(1)} but this release is Beta {mv.group(1)} - the What's New entry was not replaced for this release (Beta 1.125 shipped exactly this staleness and only a registry probe noticed; since Beta 1.133 the build itself refuses it)"
    print(f'WHATSNEW check: PASS (WHATSNEW.v == Beta {mv.group(1)})')
    import release
    counts = release.suite_counts(REPO)
    problems = release.readme_problems((REPO / 'README.md').read_text(encoding='utf-8'), counts)
    assert not problems, 'README COUNTS FAIL: ' + '; '.join(problems) + ' - the counts are generated, never hand-typed: run python3 scripts/release.py (Beta 1.133, programme C)'
    print(f"README counts check: PASS (README == scripts/release.py derivation: {counts['drives']} drives, {counts['drive_checks']} drive checks, {counts['e2e_checks']} e2e checks, {counts['sw_checks']} sw checks)")
    print('CSP check: PASS (stamped policy hash matches the bundle\'s own script/style)')
    r = csp_stamp.strip_stamp(bundle)
    assert r == minify_bundle.minify_document(src_text), 'PARITY FAIL: index.html differs from the minified source beyond the CSP stamp'
    print('parity check: PASS (index.html == minified source + the CSP stamp, nothing else)')
    tag_hashes = set(re.findall(r'integrity="(sha384-[^"]+)"', bundle))
    core_pairs = re.findall(r"\['(https://[^']+)', '(sha384-[^']+)'\]", sw_text)
    assert len(core_pairs) == 3, f'SEC-10a: expected 3 CORE pairs in sw.js, found {len(core_pairs)}'
    assert set(h for _, h in core_pairs) == tag_hashes, 'SEC-10a FAIL: sw.js CORE hashes differ from the page tags - SRI drift'
    tag_urls = set(re.findall(r'(?:src|href)="(https://[^"]+)"[^>]*integrity=', bundle))
    assert set(u for u, _ in core_pairs) == tag_urls, 'SEC-10a FAIL: sw.js CORE urls differ from the page tags'
    print('SEC-10a check: PASS (sw.js CORE == page tags, 3 urls + hashes)')


def main() -> int:
    check_only = '--check' in sys.argv[1:]
    import assemble
    src_text = assemble.build().decode('utf-8')
    print('assembly check: PASS (bundle built from parts/ in memory)')
    sw_text = SW_SRC.read_text(encoding='utf-8')
    bundle = build(src_text)
    verify(bundle, src_text, sw_text)
    if check_only:
        ok = True
        if OUT_INDEX.read_text(encoding='utf-8') != bundle:
            print('CHECK FAIL: index.html differs from a fresh build')
            ok = False
        if OUT_SW.read_text(encoding='utf-8') != sw_text:
            print('CHECK FAIL: sw.js differs from src/sw.js')
            ok = False
        if not ok:
            return 1
        print('check: PASS (committed index.html and sw.js match a fresh build)')
        return 0
    OUT_INDEX.write_text(bundle, encoding='utf-8')
    OUT_SW.write_text(sw_text, encoding='utf-8')
    data = bundle.encode()
    print('index.html:', len(data), 'bytes, SHA-256', hashlib.sha256(data).hexdigest())
    print('sw.js: copied from src/sw.js')
    return 0


if __name__ == '__main__':
    sys.exit(main())
