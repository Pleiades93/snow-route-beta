// Proof — reduced-motion witnesses: both blocks'
// surfaces rest under emulated reduced motion, read as
// computed styles in assembled page.
import { launchDrive } from '../browser/harness.mjs';

// Gate-run on the CDP drive harness: no maintainer-VM-only
// paths, unlike the playwright proofs.

const results = [];
function ok(name, cond, detail) {
  results.push({ name, pass: cond === true });
  console.log(`${cond === true ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const zero = v => v.split(',').every(x => x.trim() === '0s');

// E-02 names stay: the registry probe and receipts key on them.
const collectRm = () => {
      const dur = el => getComputedStyle(el).transitionDuration;
      const anim = el => getComputedStyle(el).animationName;
      const out = {};
      const synth = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = t.content.firstElementChild; document.body.appendChild(n); return n; };
      const sheet = document.querySelector('.sheet');
      out.sheet = dur(sheet); sheet.classList.add('open'); out.sheetOpen = dur(sheet); sheet.classList.remove('open');
      const bd = document.getElementById('confirmBackdrop');
      out.backdrop = dur(bd); bd.classList.add('on'); out.backdropOn = dur(bd); bd.classList.remove('on');
      out.countFill = dur(document.getElementById('countFill'));
      const sw = document.querySelector('.m-switch');
      out.mSwitch = dur(sw); out.mSwitchAfter = getComputedStyle(sw, '::after').transitionDuration;
      const ar = document.getElementById('crCityArrow');
      out.cityArrow = dur(ar); ar.classList.add('hide'); out.cityArrowHide = dur(ar); ar.classList.remove('hide');
      out.filtersPill = dur(document.getElementById('filtersPill'));
      out.nbIco = dur(document.querySelector('.nbIco'));
      const modal = document.getElementById('crModal');
      modal.classList.remove('hidden'); out.modal = anim(modal); out.modalCard = anim(modal.querySelector('.card'));
      modal.classList.add('hidden', 'leaving'); out.modalLeaving = anim(modal); out.modalCardLeaving = anim(modal.querySelector('.card'));
      modal.classList.remove('leaving');
      const pill = document.getElementById('confirmPill');
      pill.classList.remove('hidden'); out.pill = anim(pill);
      pill.classList.add('hidden', 'leaving'); out.pillLeaving = anim(pill); pill.classList.remove('leaving');
      const sp = document.getElementById('selPop');
      sp.classList.remove('hidden'); out.selPop = anim(sp);
      sp.classList.add('hidden', 'leaving'); out.selPopLeaving = anim(sp); sp.classList.remove('leaving');
      const mn = document.getElementById('mapNote');
      mn.classList.remove('hidden'); out.mapNote = anim(mn);
      mn.classList.add('hidden', 'leaving'); out.mapNoteLeaving = anim(mn); mn.classList.remove('leaving');
      const bn = document.getElementById('banner'); bn.classList.add('show');
      const bcs = getComputedStyle(bn);
      out.banner = { anim: bcs.animationName, vis: bcs.visibility, op: bcs.opacity, tf: bcs.transform };
      bn.classList.remove('show');
      const spl = document.getElementById('splash'); spl.classList.add('go');
      const bg = document.getElementById('splashBg');
      out.splashBg = { anim: anim(bg), op: getComputedStyle(bg).opacity };
      spl.classList.remove('go');
      const spd = document.getElementById('spdNum'); spd.classList.add('animating');
      const sn = document.createElement('span'); sn.className = 'subtleNew'; sn.textContent = '1'; spd.appendChild(sn);
      const so = document.createElement('span'); so.className = 'subtleOld'; so.textContent = '0'; spd.appendChild(so);
      out.spdNew = anim(sn); out.spdOld = anim(so); out.spdOldDisplay = getComputedStyle(so).display;
      sn.remove(); so.remove(); spd.classList.remove('animating');
      const press = {
        tabItem: () => document.querySelector('.tabItem'), dockBtn: () => document.querySelector('.dockBtn'),
        runBtn: () => document.querySelector('.runBtn'),
        chipBtn: () => synth('<div class="sideChip"><button class="chipBtn">x</button></div>').querySelector('.chipBtn'),
        selPopBtn: () => document.querySelector('#selPop button'), filtersBtn: () => document.querySelector('#filters button'),
        srow: () => synth('<div class="srow"></div>'),
        sloc: () => synth('<div class="srow"><span class="sloc">x</span></div>').querySelector('.sloc'),
        nedSave: () => synth('<div class="noteEd"><button class="nedSave">x</button></div>').querySelector('.nedSave'),
        nedDone: () => synth('<div class="noteEd"><button class="nedDone">x</button></div>').querySelector('.nedDone'),
        pacePadBtn: () => { const b = document.createElement('button'); document.getElementById('pacePad').appendChild(b); return b; },
        cvHeadBtn: () => synth('<div class="cvHead"><button>x</button></div>').querySelector('button'),
        cvDel: () => synth('<button class="cvDel">x</button>'), cvRow: () => synth('<div class="cvRow"></div>'),
        histRow: () => synth('<div class="prow histRow"></div>'),
        rmBtn: () => document.getElementById('rmChoose'), mCard: () => synth('<button class="m-card">x</button>'),
        rmRouteRow: () => { const r = document.createElement('div'); r.className = 'routeRow'; document.getElementById('routeMenu').appendChild(r); return r; },
        rmBack: () => document.getElementById('rmBack'), modalRowBtn: () => document.querySelector('#crModal .row button'),
        dropLoad: () => synth('<div class="routeDrop"><button class="dropLoad">x</button></div>').querySelector('.dropLoad'),
        dropDel: () => synth('<div class="routeDrop"><button class="dropDel">x</button></div>').querySelector('.dropDel'),
        crExit: () => document.getElementById('crExit'), crClear: () => document.getElementById('crClear'),
        crResult: () => synth('<div class="crResult"></div>'),
        crPrimary: () => document.getElementById('crDoneBtn'), crGhost: () => document.getElementById('pvAddBtn'),
        crDanger: () => document.getElementById('pvStartOverBtn'),
        crChip: () => synth('<button class="crChip">x</button>'), crDel: () => synth('<button class="crDel">x</button>'),
        crClearAll: () => document.getElementById('crClearAll'), crCityChange: () => document.getElementById('crCityChange'),
        crReviewBtn: () => document.getElementById('crReviewBtn'), crSbBtn: () => document.querySelector('.crSbBtns button'),
        crPRow: () => synth('<div class="crPRow"></div>'), cancelStartBtn: () => document.getElementById('cancelStartBtn'),
        rmClose: () => document.getElementById('rmClose'), setClose: () => document.getElementById('setClose'),
        crHintBtn: () => document.getElementById('crHintBtn'),
      };
      out.press = {};
      for (const [k, f] of Object.entries(press)) out.press[k] = dur(f());
      // The first block's menu and create-results seats rest
      // too; these reads are their only guard.
      const rmMenu = document.getElementById('routeMenu');
      const pane1 = rmMenu.querySelector('.rmPane');
      rmMenu.classList.remove('open', 'bye', 'show'); rmMenu.classList.add('boot');
      out.menuPane = dur(pane1);
      rmMenu.classList.add('show'); out.menuPaneShow = dur(pane1); rmMenu.classList.remove('show');
      out.menuBoot = dur(rmMenu);
      rmMenu.classList.remove('boot'); out.menu = dur(rmMenu);
      rmMenu.classList.add('open'); out.menuOpen = dur(rmMenu); rmMenu.classList.remove('open');
      rmMenu.classList.add('bye'); out.menuBye = dur(rmMenu); rmMenu.classList.remove('bye');
      rmMenu.classList.add('boot');
      const smMenu = document.getElementById('setMenu');
      out.setMenu = dur(smMenu); smMenu.classList.add('open'); out.setMenuOpen = dur(smMenu); smMenu.classList.remove('open');
      const crBox = document.getElementById('createResults');
      const rowIn = synth('<div class="crRowIn"></div>'); crBox.appendChild(rowIn); out.crRowIn = anim(rowIn); rowIn.remove();
      const rowOut = synth('<div class="crRowOut"></div>'); crBox.appendChild(rowOut); out.crRowOut = dur(rowOut); rowOut.remove();
      crBox.classList.add('crCardIn'); out.crCardIn = anim(crBox); crBox.classList.remove('crCardIn');
      const skel = synth('<div class="crSkel"></div>');
      out.crSkel = { anim: anim(skel), op: getComputedStyle(skel).opacity }; skel.remove();
      const brand = document.getElementById('brandLayer');
      out.brand = dur(brand);
      brand.classList.add('bye'); out.brandBye = dur(brand); brand.classList.remove('bye');
      out.city = dur(document.getElementById('crCityResults'));
      const host = document.getElementById('rmRoutes');
      const paneRow = routeRowShell('div', 'Probe', null, {});
      host.appendChild(paneRow); out.paneRow = dur(paneRow);
      const ddRow = routeRowShell('div', 'Probe', null, {});
      ddRow.classList.add('ddOpen'); rmMenu.appendChild(ddRow); out.ddRow = dur(ddRow);
      ddRow.remove(); paneRow.remove();
      const drop = document.createElement('div'); drop.className = 'routeDrop';
      const dropIn = document.createElement('div'); dropIn.className = 'routeDropIn';
      drop.appendChild(dropIn); host.appendChild(drop);
      out.drop = dur(drop); out.dropIn = dur(dropIn);
      drop.classList.add('open');
      out.dropOpen = dur(drop); out.dropInOpen = dur(dropIn);
      drop.remove();
      const cityRow = document.createElement('div'); cityRow.className = 'crRowIn';
      document.getElementById('crCityResults').appendChild(cityRow);
      out.crCityRowIn = anim(cityRow); cityRow.remove();
      return out;
    };

const { proc, send, S, ev, poll, sleep } = await launchDrive();
try {
  const readySel = `!!(document.querySelector('.sheet') && document.querySelector('.m-switch')
    && document.querySelector('.nbIco') && document.getElementById('countFill')
    && document.getElementById('crDoneBtn') && document.getElementById('splashBg')
    && document.getElementById('crModal'))`;
  const ready = await poll(readySel, 30000);
  ok('setup: the assembled page DOM stands', ready === true);
  if (ready === true) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, S);
    await sleep(400);
    const m3 = await ev(`(${collectRm.toString()})()`);
      ok('E-02 transition duration is 0s (sheet)', zero(m3.sheet), `sheet = ${m3.sheet}`);
      ok('E-02 transition duration is 0s (sheetOpen)', zero(m3.sheetOpen), `sheetOpen = ${m3.sheetOpen}`);
      ok('E-02 transition duration is 0s (backdrop)', zero(m3.backdrop), `backdrop = ${m3.backdrop}`);
      ok('E-02 transition duration is 0s (backdropOn)', zero(m3.backdropOn), `backdropOn = ${m3.backdropOn}`);
      ok('E-02 transition duration is 0s (countFill)', zero(m3.countFill), `countFill = ${m3.countFill}`);
      ok('E-02 transition duration is 0s (mSwitch)', zero(m3.mSwitch), `mSwitch = ${m3.mSwitch}`);
      ok('E-02 transition duration is 0s (mSwitchAfter)', zero(m3.mSwitchAfter), `mSwitchAfter = ${m3.mSwitchAfter}`);
      ok('E-02 transition duration is 0s (cityArrow)', zero(m3.cityArrow), `cityArrow = ${m3.cityArrow}`);
      ok('E-02 transition duration is 0s (cityArrowHide)', zero(m3.cityArrowHide), `cityArrowHide = ${m3.cityArrowHide}`);
      ok('E-02 transition duration is 0s (filtersPill)', zero(m3.filtersPill), `filtersPill = ${m3.filtersPill}`);
      ok('E-02 transition duration is 0s (nbIco)', zero(m3.nbIco), `nbIco = ${m3.nbIco}`);
      ok('E-02 animation rests (modal)', m3.modal === 'none', `modal = ${m3.modal}`);
      ok('E-02 animation rests (modalCard)', m3.modalCard === 'none', `modalCard = ${m3.modalCard}`);
      ok('E-02 animation rests (modalLeaving)', m3.modalLeaving === 'none', `modalLeaving = ${m3.modalLeaving}`);
      ok('E-02 animation rests (modalCardLeaving)', m3.modalCardLeaving === 'none', `modalCardLeaving = ${m3.modalCardLeaving}`);
      ok('E-02 animation rests (pill)', m3.pill === 'none', `pill = ${m3.pill}`);
      ok('E-02 animation rests (pillLeaving)', m3.pillLeaving === 'none', `pillLeaving = ${m3.pillLeaving}`);
      ok('E-02 animation rests (selPop)', m3.selPop === 'none', `selPop = ${m3.selPop}`);
      ok('E-02 animation rests (selPopLeaving)', m3.selPopLeaving === 'none', `selPopLeaving = ${m3.selPopLeaving}`);
      ok('E-02 animation rests (mapNote)', m3.mapNote === 'none', `mapNote = ${m3.mapNote}`);
      ok('E-02 animation rests (mapNoteLeaving)', m3.mapNoteLeaving === 'none', `mapNoteLeaving = ${m3.mapNoteLeaving}`);
      ok('E-02 banner rests in its end state (show)', m3.banner.anim === 'none' && m3.banner.vis === 'visible' && m3.banner.op === '1' && m3.banner.tf === 'none', JSON.stringify(m3.banner));
      ok('E-02 splash dissolve rests at its end state (splashBg)', m3.splashBg.anim === 'none' && m3.splashBg.op === '0', JSON.stringify(m3.splashBg));
      ok('E-02 animation rests (spdNew)', m3.spdNew === 'none', `spdNew = ${m3.spdNew}`);
      ok('E-02 animation rests (spdOld)', m3.spdOld === 'none', `spdOld = ${m3.spdOld}`);
      ok('E-02 old speed digit is not displayed (spdOldDisplay)', m3.spdOldDisplay === 'none', `spdOldDisplay = ${m3.spdOldDisplay}`);
      ok('E-02 transition duration is 0s (press tabItem)', zero(m3.press.tabItem), `tabItem = ${m3.press.tabItem}`);
      ok('E-02 transition duration is 0s (press dockBtn)', zero(m3.press.dockBtn), `dockBtn = ${m3.press.dockBtn}`);
      ok('E-02 transition duration is 0s (press runBtn)', zero(m3.press.runBtn), `runBtn = ${m3.press.runBtn}`);
      ok('E-02 transition duration is 0s (press chipBtn)', zero(m3.press.chipBtn), `chipBtn = ${m3.press.chipBtn}`);
      ok('E-02 transition duration is 0s (press selPopBtn)', zero(m3.press.selPopBtn), `selPopBtn = ${m3.press.selPopBtn}`);
      ok('E-02 transition duration is 0s (press filtersBtn)', zero(m3.press.filtersBtn), `filtersBtn = ${m3.press.filtersBtn}`);
      ok('E-02 transition duration is 0s (press srow)', zero(m3.press.srow), `srow = ${m3.press.srow}`);
      ok('E-02 transition duration is 0s (press sloc)', zero(m3.press.sloc), `sloc = ${m3.press.sloc}`);
      ok('E-02 transition duration is 0s (press nedSave)', zero(m3.press.nedSave), `nedSave = ${m3.press.nedSave}`);
      ok('E-02 transition duration is 0s (press nedDone)', zero(m3.press.nedDone), `nedDone = ${m3.press.nedDone}`);
      ok('E-02 transition duration is 0s (press pacePadBtn)', zero(m3.press.pacePadBtn), `pacePadBtn = ${m3.press.pacePadBtn}`);
      ok('E-02 transition duration is 0s (press cvHeadBtn)', zero(m3.press.cvHeadBtn), `cvHeadBtn = ${m3.press.cvHeadBtn}`);
      ok('E-02 transition duration is 0s (press cvDel)', zero(m3.press.cvDel), `cvDel = ${m3.press.cvDel}`);
      ok('E-02 transition duration is 0s (press cvRow)', zero(m3.press.cvRow), `cvRow = ${m3.press.cvRow}`);
      ok('E-02 transition duration is 0s (press histRow)', zero(m3.press.histRow), `histRow = ${m3.press.histRow}`);
      ok('E-02 transition duration is 0s (press rmBtn)', zero(m3.press.rmBtn), `rmBtn = ${m3.press.rmBtn}`);
      ok('E-02 transition duration is 0s (press mCard)', zero(m3.press.mCard), `mCard = ${m3.press.mCard}`);
      ok('E-02 transition duration is 0s (press rmRouteRow)', zero(m3.press.rmRouteRow), `rmRouteRow = ${m3.press.rmRouteRow}`);
      ok('E-02 transition duration is 0s (press rmBack)', zero(m3.press.rmBack), `rmBack = ${m3.press.rmBack}`);
      ok('E-02 transition duration is 0s (press modalRowBtn)', zero(m3.press.modalRowBtn), `modalRowBtn = ${m3.press.modalRowBtn}`);
      ok('E-02 transition duration is 0s (press dropLoad)', zero(m3.press.dropLoad), `dropLoad = ${m3.press.dropLoad}`);
      ok('E-02 transition duration is 0s (press dropDel)', zero(m3.press.dropDel), `dropDel = ${m3.press.dropDel}`);
      ok('E-02 transition duration is 0s (press crExit)', zero(m3.press.crExit), `crExit = ${m3.press.crExit}`);
      ok('E-02 transition duration is 0s (press crClear)', zero(m3.press.crClear), `crClear = ${m3.press.crClear}`);
      ok('E-02 transition duration is 0s (press crResult)', zero(m3.press.crResult), `crResult = ${m3.press.crResult}`);
      ok('E-02 transition duration is 0s (press crPrimary)', zero(m3.press.crPrimary), `crPrimary = ${m3.press.crPrimary}`);
      ok('E-02 transition duration is 0s (press crGhost)', zero(m3.press.crGhost), `crGhost = ${m3.press.crGhost}`);
      ok('E-02 transition duration is 0s (press crDanger)', zero(m3.press.crDanger), `crDanger = ${m3.press.crDanger}`);
      ok('E-02 transition duration is 0s (press crChip)', zero(m3.press.crChip), `crChip = ${m3.press.crChip}`);
      ok('E-02 transition duration is 0s (press crDel)', zero(m3.press.crDel), `crDel = ${m3.press.crDel}`);
      ok('E-02 transition duration is 0s (press crClearAll)', zero(m3.press.crClearAll), `crClearAll = ${m3.press.crClearAll}`);
      ok('E-02 transition duration is 0s (press crCityChange)', zero(m3.press.crCityChange), `crCityChange = ${m3.press.crCityChange}`);
      ok('E-02 transition duration is 0s (press crReviewBtn)', zero(m3.press.crReviewBtn), `crReviewBtn = ${m3.press.crReviewBtn}`);
      ok('E-02 transition duration is 0s (press crSbBtn)', zero(m3.press.crSbBtn), `crSbBtn = ${m3.press.crSbBtn}`);
      ok('E-02 transition duration is 0s (press crPRow)', zero(m3.press.crPRow), `crPRow = ${m3.press.crPRow}`);
      ok('E-02 transition duration is 0s (press cancelStartBtn)', zero(m3.press.cancelStartBtn), `cancelStartBtn = ${m3.press.cancelStartBtn}`);
      ok('E-02 transition duration is 0s (press rmClose)', zero(m3.press.rmClose), `rmClose = ${m3.press.rmClose}`);
      ok('E-02 transition duration is 0s (press setClose)', zero(m3.press.setClose), `setClose = ${m3.press.setClose}`);
      ok('E-02 transition duration is 0s (press crHintBtn)', zero(m3.press.crHintBtn), `crHintBtn = ${m3.press.crHintBtn}`);
      ok('E-02 transition duration is 0s (menu)', zero(m3.menu), `menu = ${m3.menu}`);
      ok('E-02 transition duration is 0s (menuBoot)', zero(m3.menuBoot), `menuBoot = ${m3.menuBoot}`);
      ok('E-02 transition duration is 0s (menuOpen)', zero(m3.menuOpen), `menuOpen = ${m3.menuOpen}`);
      ok('E-02 transition duration is 0s (menuBye)', zero(m3.menuBye), `menuBye = ${m3.menuBye}`);
      ok('E-02 transition duration is 0s (menuPane)', zero(m3.menuPane), `menuPane = ${m3.menuPane}`);
      ok('E-02 transition duration is 0s (menuPaneShow)', zero(m3.menuPaneShow), `menuPaneShow = ${m3.menuPaneShow}`);
      ok('E-02 transition duration is 0s (setMenu)', zero(m3.setMenu), `setMenu = ${m3.setMenu}`);
      ok('E-02 transition duration is 0s (setMenuOpen)', zero(m3.setMenuOpen), `setMenuOpen = ${m3.setMenuOpen}`);
      ok('E-02 animation rests (crRowIn)', m3.crRowIn === 'none', `crRowIn = ${m3.crRowIn}`);
      ok('E-02 transition duration is 0s (crRowOut)', zero(m3.crRowOut), `crRowOut = ${m3.crRowOut}`);
      ok('E-02 animation rests (crCardIn)', m3.crCardIn === 'none', `crCardIn = ${m3.crCardIn}`);
      ok('E-02 skeleton rests in its end state (crSkel)', m3.crSkel.anim === 'none' && m3.crSkel.op === '0.6', JSON.stringify(m3.crSkel));
      ok('E-02 transition duration is 0s (brand)', zero(m3.brand), `brand = ${m3.brand}`);
      ok('E-02 transition duration is 0s (brandBye)', zero(m3.brandBye), `brandBye = ${m3.brandBye}`);
      ok('E-02 transition duration is 0s (city)', zero(m3.city), `city = ${m3.city}`);
      ok('E-02 transition duration is 0s (paneRow)', zero(m3.paneRow), `paneRow = ${m3.paneRow}`);
      ok('E-02 transition duration is 0s (ddRow)', zero(m3.ddRow), `ddRow = ${m3.ddRow}`);
      ok('E-02 transition duration is 0s (drop)', zero(m3.drop), `drop = ${m3.drop}`);
      ok('E-02 transition duration is 0s (dropIn)', zero(m3.dropIn), `dropIn = ${m3.dropIn}`);
      ok('E-02 transition duration is 0s (dropOpen)', zero(m3.dropOpen), `dropOpen = ${m3.dropOpen}`);
      ok('E-02 transition duration is 0s (dropInOpen)', zero(m3.dropInOpen), `dropInOpen = ${m3.dropInOpen}`);
      ok('E-02 animation rests (crCityRowIn)', m3.crCityRowIn === 'none', `crCityRowIn = ${m3.crCityRowIn}`);
  }
} finally {
  proc.kill('SIGKILL');
}
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) { console.log('FAILED:', failed.map(f => f.name).join(' | ')); process.exit(1); }
