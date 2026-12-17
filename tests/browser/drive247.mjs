import { launchDrive, finish, bootThrough } from './harness.mjs';
const { proc, ev, poll, sleep } = await launchDrive();
await bootThrough(ev, poll);

// drive247: no vibration row renders in Settings, and a persisted
// vib=true buzzes nothing while the revival switch is off.

const R = { checks: [] };
const ok = (name, cond) => R.checks.push([name, cond === true]);

ok('S0 app boots with the map active', await poll(`typeof glOk !== 'undefined' && glOk === true`, 30000));

// ---------- A: the Display and Sound pane carries no vibration row ----------
await ev(`$('setBtn').click(); true`);
ok('A0 the Settings menu opens', await poll(`$('setMenu').classList.contains('open')`, 10000));
await ev(`$('jobBtn').click(); true`);
ok('A0b the Display and Sound pane opens', await poll(`$('setJobPane').classList.contains('on')`, 10000));
const aExpr = `JSON.stringify({ switches: document.querySelectorAll('#setJobPane .m-switch').length,`
  + ` vibLabel: [...document.querySelectorAll('#setJobPane .m-togLbl')].some(e => e.textContent.indexOf('Vibration') >= 0),`
  + ` awake: !!document.getElementById('swAwake'), chime: !!document.getElementById('chimeRow'),`
  + ` togDisplay: (document.querySelector('#setJobPane .m-togRow') ? getComputedStyle(document.querySelector('#setJobPane .m-togRow')).display : ''),`
  + ` togTxtFlex: (document.querySelector('#setJobPane .m-togTxt') ? getComputedStyle(document.querySelector('#setJobPane .m-togTxt')).flexGrow : ''),`
  + ` swOnBg: (() => { const p = document.createElement('button'); p.className = 'm-switch on'; document.body.appendChild(p); const v = getComputedStyle(p).backgroundColor; p.remove(); return v; })() })`;
const a = JSON.parse(await ev(aExpr));
ok('A1 no vibration row renders: one switch (Keep screen awake) and no Vibration label | ' + JSON.stringify(a), a.switches === 1 && a.vibLabel === false);
ok('A2 the pane keeps its other rows (control) | ' + JSON.stringify(a), a.awake === true && a.chime === true && a.togDisplay === 'flex' && a.togTxtFlex === '1' && a.swOnBg === 'rgb(6, 214, 160)');
await ev(`$('setBack').click(); true`);

// ---------- B: a persisted vib=true buzzes nothing while the switch is off ----------
await ev(`(() => { window.__vibCalls = []; const stub = p => { window.__vibCalls.push(p); return true; };`
  + ` try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: stub }); } catch (e) { navigator.vibrate = stub; }`
  + ` settings.vib = true; return true; })()`);
await ev(`onStreetComplete(); true`);
const b1 = JSON.parse(await ev(`JSON.stringify({ calls: window.__vibCalls.length })`));
ok('B1 street-complete feedback buzzes nothing with vib persisted on | ' + JSON.stringify(b1), b1.calls === 0);
await ev(`onFinishFeedback(); true`);
const b2 = JSON.parse(await ev(`JSON.stringify({ calls: window.__vibCalls.length })`));
ok('B2 finish feedback buzzes nothing with vib persisted on | ' + JSON.stringify(b2), b2.calls === 0);

// ---------- C: the machinery survives, dormant ----------
const cExpr = `JSON.stringify((() => { const saved = saveSettings(); const rec = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');`
  + ` return { saved, hasVib: 'vib' in rec, vibVal: rec.vib, uiOn: (typeof VIB_UI_ON !== 'undefined') ? VIB_UI_ON : 'undef' }; })())`;
const c = JSON.parse(await ev(cExpr));
ok('C1 the vib key still persists through saveSettings (control) | ' + JSON.stringify(c), c.saved === true && c.hasVib === true && c.vibVal === true);
ok('C2 the revival switch exists and reads off | ' + JSON.stringify(c), c.uiOn === false);

// ---------- D: the grouped menu accents and the What's New list layout ----------
const dExpr = `JSON.stringify((() => { const mk = (cls, parentCls) => { const host = document.createElement('div'); if (parentCls) host.className = parentCls;`
  + ` const s = document.createElement('span'); s.className = cls; host.appendChild(s); document.body.appendChild(host); const v = getComputedStyle(s).color; host.remove(); return v; };`
  + ` const wl = $('wnList'); const wcs = wl ? getComputedStyle(wl) : null;`
  + ` return { tick: mk('m-tick', 'm-statusLine'), dot: mk('m-wnDot', ''), wnDisplay: wcs ? wcs.display : 'ABSENT', wnDir: wcs ? wcs.flexDirection : 'ABSENT' }; })())`;
const d = JSON.parse(await ev(dExpr));
ok('D1 the status tick and the What\'s New dot wear the mint from the grouped accent rule | ' + JSON.stringify(d), d.tick === 'rgb(6, 214, 160)' && d.dot === 'rgb(6, 214, 160)');
ok('D2 the What\'s New list lays out as a flex column from the grouped layout rule | ' + JSON.stringify(d), d.wnDisplay === 'flex' && d.wnDir === 'column');
finish(R, proc);
