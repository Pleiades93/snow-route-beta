# Changelog

## Unreleased

- drive257 quarantine (2026-12-23, Andrew's delegated
  judgment): the two velocity-seeded spring checks (R-sheet
  and R-pace) are quarantined in tests/quarantine.json under
  the flake rule. Their offAt readings land at ~785 ms on
  starved CI runners against the ~320 ms shape - garden
  batches 14 and 17, the Dec 19 and Dec 22 nightlies, the
  audit-series takeover, PR #375 - on trees with no path to
  the sheet or pace code; the checks measure runner
  throughput, not app behaviour. Every other drive257 check
  still gates, and a quarantined failure still prints
  (QUARANTINED-FAIL). The entry lifts when the pace-timing
  floor question is answered and the named checks prove
  the shape gone on repeated runs with the entry removed.
  Test machinery only; no app code or behaviour change.
- PR-limits judge (2026-12-23): tests/quarantine.json joins
  GENERATED_EXEMPT in scripts/check-pr-limits.py, on the
  mutation-receipts precedent. The quarantine record is a
  machine-read data record: its entries quote check names
  exactly (the drive257 R-sheet name is 289 chars), so its
  lines are data, not hand-written code, and the 240-char
  line limit cannot govern them. Probed in this round: a
  gate fixture proves a long data line in the record is
  exempt while the same line in a non-exempt file is still
  refused, and dropping the path from the exempt list
  reddens exactly that fixture (mutation receipt
  drive257-quarantine-pr-limits-exempt). No app code or
  behaviour change; this exemption is what lets the
  drive257 quarantine entry land in the next PR.
- Garden close-out (2026-12-23, Andrew's delegated judgment):
  the last 12 blocked clone-list entries are exempted by name -
  the keyframe pairs (17 scanner pairs: CSS cannot share a
  keyframe block body, and merging them means an animation
  redesign that would change visible motion), the three
  context-mismatch pairs (one seat unconditional, the other
  media-gated; a shared rule would change when a rule applies),
  the noop-seats pair (kept inline by design - a proof guards
  it), the two doorway residuals (the engine keeps its own
  copies behind the doorway by design) and the stampTabIcon
  pair (extraction needs the boundary census's recognition
  patterns widened). An exemption is not a fix: the code still
  stands, each pair is recorded by name in the clone baseline
  with its reason, and every scan logs it. Live remaining
  25 -> 0, pairs done unchanged at 541; the census is
  unchanged (29 pairs, all 29 now carrying a named record:
  24 exempted here, 4 struck, 1 exempted earlier). No code
  or behaviour change.
- Garden strikes (2026-12-23, Andrew's ruling): two blocked
  entries are struck from the clone list as false pairs - the
  segLenM pair (its copies differ in behaviour: plain distM in
  the app, the junction-adjusted H.jDistM in the engine) and the
  three () => res(null) callback pairs (each seat captures a
  different resolver; the only shared shape is a contrived
  factory). A strike is not a fix and not done: the pairs were
  miscounted. The clone baseline records each as a named strike
  exemption carrying the reason and the ruling date, logged on
  every scan; the census is unchanged (29 pairs), the live
  remaining count drops 29 -> 25, pairs done unchanged. No code
  or behaviour change.
- Garden pinned programme batch E (2026-12-23, Andrew's order):
  the JavaScript pinned clone pairs are extracted - one abort
  callback (abortAttempt) for the create fetch's cap and stall
  timers, one nonZero predicate for streetHalf and boardHasMarks,
  one threeNum fill for completeStreet and the restore derivation,
  the photo preview's Back and X registered straight on
  closePhotoPreview, and one CLEAN.streetKeysOf for the clean count
  and detail order. No behaviour change - proven by a swept-input
  behaviour probe over the shipped functions (fetch timers, piece
  values, restore derivations, preview exits, clean histories),
  output identical before and after. Proofs proof-1246, proof-1271,
  proof-1272, proof-1303 and proof-audit-08 re-pinned or re-wired
  at full strength, each convicted by its own mutation; registry
  probes stall1246-silence-timer, beta-restore-derives-sides,
  preview-x-exit and carbon-b169-b07-cleancount re-pinned. Clone
  baseline 34 -> 29 pairs. The pinned class is empty.
- Garden pinned programme batch D (2026-12-23, Andrew's order):
  the night/selection pinned clone pairs in head.html are grouped -
  the note icon's svg and img rules into one, the two mark buttons'
  night mint rule (body.night #selPop #selBtn with #selAllBtn), and
  the status line's night grey with the confirm pill sub-line's
  (body.night #selStatus with #confirmPill .cfSub). No behaviour
  change - proven by a full computed-style census driving each seat
  in the app's own states, day and night, diff empty (a night
  disabled mark button keeps the mint on specificity, as before).
  Proofs proof-selcard-note-move and proof-trim-glow-path-pills
  re-pinned at full strength, each convicted by its own mutation.
  Clone baseline 37 -> 34 pairs.
- Garden pinned programme batch C (2026-12-23, Andrew's order):
  the create flow's pinned clone pairs in head.html are grouped -
  the two .crRowIn entrance rules, .crPSub with .crStripSub, the
  two stages' pill colourways (.crChip/.crPChip primary and sec),
  and #selPop .selTxt folded into the shared flex group. No
  behaviour change - proven by a full computed-style census
  driving each seat as the app builds it, day and night, diff
  empty (the .crRowIn faces read at animation rest). Proofs 1229,
  1234, 1242, create-class-pills, green-half-road and
  trim-glow-path-pills plus seven registry probes re-pinned at
  full strength, each convicted by its own mutation. Clone
  baseline 42 -> 37 pairs.
- Garden pinned programme batch B (2026-12-23, Andrew's order):
  the four solo display:none rules in head.html (#brandLayer.cut,
  the city-list arrow's .gone, #routeMenu:not(.tab) #rmClose,
  #xPreStat:empty) now sit in the one shared display:none group.
  No behaviour change - proven by a full computed-style census
  driving each hidden state the way the app drives it, day and
  night, diff empty. Four registry probes and proof-1241 check 11
  re-pinned to the grouped text at full strength, convicted by
  mutation. Clone baseline 56 -> 42 pairs (the fold also collapses
  the media-gated .subtleOld entry's five partner pairs into one).
- Garden pinned programme batch A (2026-12-22, Andrew's order):
  the seven proof-1226 :active clone pairs in head.html are now
  three grouped rules (the centred pressables' composed shrink,
  the soft-fill hold, the solid hold). No behaviour change -
  proven by a full computed-style census in the real pressed
  state, day and night, diff empty. Proof-1226 checks 1c/1f/1h
  and three registry probes re-pinned to the grouped texts at
  full strength, each convicted by mutation. Clone baseline
  63 -> 56 pairs.
- Test machinery (testing-audit fix round, 2026-12-19): the
  quarantine matches full check names exactly - drive123's entry
  names the three checks the PR #347 failures hit (the held and
  released wake-lock reads and the A8f press), and the idle A8e
  check gates again. Drive results travel between explicit
  markers, a failed per-drive temp dir warns instead of silently
  sharing /tmp, the create harness gains the main harness's
  launch retry and exit-hook cleanup with one console-log shape
  in both modes, and CI installs are pinned (Pillow 13.0.0;
  ESLint from the scripts lockfile). No behaviour change.
- Test machinery: the flake rule's quarantine is reinstated at
  check granularity — tests/quarantine.json names the excused
  checks and the drive runner consults it. drive123's A8e/A8f
  wake-lock reads are quarantined after two consecutive CI
  failures (Andrew's ruling, 2026-12-18), pending the harness
  investigation round. No behaviour change.
- push.py: the sw.js pair can ship again — a basename-only sw.js
  entry resolves to the root copy while the pair is byte-identical,
  and either side alone now refuses (the pair ships together).
- Garden doorway: the boundary splitter and sliceLine now share one
  interpolation (linePtAt) through the engine host; five registry
  probes whose evidence files the Dec 16 cleanup deleted were
  retired (Andrew's ruling, 2026-12-17).
- Garden campaign batch 8: the .on display rules in
  head.html are two grouped rules (the storage warning,
  the export progress bar and the city results card
  share display:block; the menu panes, the create bar,
  its clear disc and the create sheets share
  display:flex), and the city results clear in
  create-pick is one shared helper (crCityBoxWipe).
  No behaviour change.
- Garden campaign batch 7: the nine solo display:none
  rules in head.html (the hidden family: the note card,
  the speed pill, the selection pop-up, the confirm
  pill, the photo view, the modals, the re-centre
  button and the banner's icon and line) are one
  grouped rule. No behaviour change.
- Garden campaign batch 6: the coordinate swap is one
  shared helper in app1 (swapLatLng) for the reference
  layers and the create tap, glow and draft paths, and
  the end computations in create-packs share one
  module-level rounding (r6). No behaviour change.
- Garden campaign batch 5: fourteen duplicated bodies now
  have one owner each - the cleared-board test is one
  helper in app1 (boardIsClear), the note editor's blur and
  Save button share one flush in app2, the job pane opener
  and the status landing are shared helpers in app4
  (openJobPane, landOnStatus), the pack transaction settles
  errors through one handler in create-packs (failTx), and
  eight CSS rules ride grouped selectors. No behaviour
  change.
- Garden campaign batch 4: eighteen duplicated bodies now
  have one owner each - the URL normalizer and the
  service-worker wait share helpers in app4 (hrefOf,
  swControlWait), the font symbol list and Noto test are
  shared (fontSyms, notoStack), the run builder is one
  factory (makeRunsOf), the engine's chain membership test
  is shared (partnerMem) with offsetLine on the shared
  XYOf, the cache put and the map press each settle through
  one shared handler, and four CSS rules ride grouped
  selectors. No behaviour change.
- Garden campaign batch 3: twenty-two duplicated bodies now
  have one owner each - the engine's strand reversal and fade
  feature share helpers (revStrand, fadeFeat), the keyboard
  settle timer passes kbSync by reference, the coverage box
  test is one helper (crBoxKnown), and eighteen CSS rule
  pairs ride grouped selectors. No behaviour change.
- Garden campaign batch 2: seventeen duplicated CSS rule bodies
  now ride grouped selectors - the state-dot colours, the night
  track and night-mint faces, the note/camera icon box, the
  settings row rules and the create pin and last-row rules.
  No behaviour change.
- Garden campaign batch 1: sixteen duplicated bodies now have one
  owner each - the engine's sign, crossing, marked-side and clip
  tests share helpers (signsAt, properCross, sideMarkedNear, one
  clip axis factory), and seven CSS rule pairs ride grouped
  selectors. No behaviour change.

## Beta 1.356 — 2027-01-01

- Reject conflicting GPS repeats during slow movement and pauses.
- Track reversals after steady short steps, including fixes without speed.
- Protect runs from stale starts, cancellations and recording callbacks.
- Order offline page updates and keep online access when cache storage fails.
- Check exported photos and disclose missing legacy photo references.
- Plus 0 maintenance PRs since Beta 1.355.

## Beta 1.355 — 2027-01-01

- Use GPS measurement time for reversing passes and buffered fixes.
- Ignore conflicting repeats during established movement in both the live position and recording.
- Plus 0 maintenance PRs since Beta 1.354.

## Beta 1.354 — 2027-01-01

- Preserve established motion across conflicting GPS timestamps.
- Reseed the recording filter on speed-confirmed reversals.
- Keep older tabs fenced across repeated route deletions.
- Consolidate retirement records once per route and skip settled boots.
- Plus 0 maintenance PRs since Beta 1.353.

## Beta 1.353 — 2027-01-01

- Retired route generations now live in one record
  per route instead of a new storage key for every
  retirement: every generation a deletion locked out
  stays locked out, and the scattered keys from
  earlier versions fold into the record at launch.
- Routes created before generations existed gain
  one at first launch: their data is untouched, two
  tabs opening the same old route agree on the same
  generation, and a route with a deletion still
  pending is left to that deletion's own judgement
  until it resolves.

## Beta 1.352 — 2026-12-31

- A pause at a confirmed point no longer strands the
  travel after it: sparse travel confirmed at a point
  and then continued from that same point counts as
  one continuous run, so the onward leg is recorded
  instead of being left unproven when the run ends.
- A reading that reports the device stopped still
  earns nothing past a confirmed point: it is treated
  as an excursion and cancels on return, as elsewhere.
- Plus 2 maintenance PRs since Beta 1.351.

## Beta 1.351 — 2026-12-30

- Route deletion fences the instance before anything is
  removed: a pending record, written and verified first,
  blocks every writer of the generation being deleted, so
  a failed final write can no longer leave an old tab able
  to save the deleted route back.
- An interrupted deletion reconciles on the next launch:
  finished when the definition is gone, undone when the
  route still stands, and a recreated route keeps its own
  data while only the deleted generation retires.
- Plus 0 maintenance PRs since Beta 1.350.

## Beta 1.350 — 2026-12-30

- Sparse GPS movement keeps its first leg: a turn, a brake, a
  move-then-stop or a credible out-and-back just past half the
  gap threshold records what the same movement records at
  tighter intervals. True-gap and weak-fix reacquisitions are
  unchanged, and the bounce verdicts stand.
- A GPS measurement delivered twice changes nothing: it
  consumes no continuity evidence, raises no weak-fix doubt,
  and cannot cancel a pending candidate.
- Plus 0 maintenance PRs since Beta 1.349.

## Beta 1.349 — 2026-12-29

- Keep continuous GPS legs when successive sparse readings agree
  on speed and direction. A duplicate time inside the accuracy
  envelope no longer moves the recording filter.
- Detect coverage changes even when both tabs save in the background.
  Keep older route generations retired after another deletion.
- Keep pending photo removals out of later note saves.
- Plus 0 maintenance PRs since Beta 1.348.

## Beta 1.348 — 2026-12-29

- Fix round for the six confirmed findings of the 1.347
  audit (Andrew's order, 2026-12-29): each finding was
  reproduced with the audit's own staging on 1.347 first,
  then fixed and re-judged by the same staging; the
  acceptance suite grows a convicting case per fix
  (R1.34, R1.35, G1.5, G1.6, G1.7, P1.9, R3.5, P1.10),
  each shown red without its fix and green with it.
- Background save (A): the pagehide coverage flush now
  takes the same decision as a full save - when another
  tab has moved both the revision and the board, the
  buffered coverage does not land; a note-only save by
  the other tab still lets the flush through.
- Photo delete report (B): when a photo delete's save
  fails, the banner now judges the stored record the
  way startup recovery will - a reference already gone
  from storage is reported as "Delete pending" (it
  completes on reload), never "not saved"; where the
  reference stands, the old report stands.
- GPS (C): a fix stamped no later than its anchor never
  commits at a new position; a sub-jump displacement
  after more than half the gap silence must confirm
  like a reacquisition; and an envelope commit under
  doubt records the anchor's position when the fix sits
  beyond the coverage radius, so a sloppy fix's
  displacement is not priced as travel. The audit's
  three false credits (66.46 m, 34.95 m, 69.35 m) now
  record zero; genuine travel, slow and sparse alike,
  still records.
- Route deletion (D): a verified delete now leaves a
  durable tombstone naming the retired generation. A
  stale tab of that generation can neither save nor
  flush the deleted route's slots back, and a recreated
  route of the same id - a fresh generation - loads and
  saves normally.
- Offline maps (E): the shared resource assessment now
  decodes image bodies before crediting them: a text
  body under an image name counts as not refreshed,
  never as a saved asset, and the download report and
  Status agree with the decode result. Tile and JSON
  judgements are unchanged.
- Plain backups (F): a JSON or pasted-text backup now
  runs the same photo accounting as the package path -
  referenced photos are judged against this phone's
  copies, missing or unreadable ones are disclosed
  before anything restores, and a fully covered restore
  proceeds without a question.

## Beta 1.347 — 2026-12-26

- Repair round for the 1.345 assessment (Andrew's order,
  2026-12-26): the seven confirmed areas fixed at their
  architectural causes, each reproduced on 1.346 first and
  verified against the plan's 23-row acceptance matrix
  (extraction suite tests/repair-acceptance.mjs, browser
  drive261; the defect rows fail on 1.346 and pass here).
- Restore (B1): every photo in a backup is judged before any
  record moves - present, non-empty and decodable, or it does
  not count. A valid photo already on the phone is never
  overwritten; a different valid incoming photo is stored
  under a fresh id and the imported notes point at it; a
  photo that cannot be restored as-is is disclosed in a
  decision pop-up before the restore commits, and the restore
  report says which photos were kept from the phone and
  which could not be restored.
- Route ownership (R1/R2): a route carries a generation and
  each slot a revision. Every durable writer (note saves,
  trail/session flushes, history, restore, delete) is fenced
  by instance ownership: a tab holding a replaced route
  cannot write over the replacement - its edit survives as a
  recoverable draft instead. Two sessions editing different
  streets of one route merge; the same street refuses with
  the draft kept. Delete re-verifies ownership at the last
  cleanup step, so a replacement arriving mid-delete keeps
  its definition and its data. The note editor opens on the
  saved note; a stale draft is offered for explicit recovery,
  never committed by opening or leaving the editor.
- Photos (P1/P2): deleting a photo first writes a durable
  operation record; startup recovery reconciles reference,
  file and record so a deletion interrupted by two storage
  failures still lands one consistent outcome. Photo files
  are reclaimed only by a global ownership scan across every
  route (loaded or not), archives, aside notes and pending
  operations; the edit path never deletes a file eagerly,
  and an unreadable record defers cleanup.
- GPS (G1): the recording decision is rebuilt around the
  last committed measurement: every fix is judged (elapsed
  time, accuracy, displacement, implied speed) before the
  recording filter, a return to the committed anchor within
  the accuracy envelope cancels an isolated excursion,
  duplicate or backward stamps confirm nothing, and a gap
  starts a new segment without bridging distance or credit.
  A stationary bounce below the old 75 m threshold no longer
  earns distance or coverage; the slow-travel controls are
  unchanged. Display smoothing is untouched.
- Offline maps (O1): one resource assessment (usable /
  invalid / missing / unreadable) is shared by download
  targeting, the write path, post-write verification,
  Status and pack migration. A maintenance page is invalid
  whether it is labelled HTML or sniffed as HTML, and never
  replaces a working entry; the download result now
  distinguishes refreshed files from ones kept from before,
  and Status agrees with it. The service worker no longer
  serves an HTML-bodied pack entry as map data.

## Beta 1.346 — 2026-12-26

- CI determinism round (Andrew's order, 2026-12-26: build
  Class A plus the four rulings). One app change: the update
  check's probe fetch now carries a 30 s timeout (the same
  bound the pack prefetch already used), so a server that
  never answers lands the row on "could not check" instead
  of leaving the check running forever. Everything else is
  test machinery, below.
- UNSETTLED outcome (ruling 3): a check that cannot observe
  the settled state it judges now reports UNSETTLED; the
  runner retries the drive once in-process and the check
  goes red if it is still unsettled - never a passing amber,
  never a silent pass. The runner self-test proves the
  accounting both ways (a retry that settles passes; one
  that does not fails).
- drive257 springs judged on a virtual animation clock
  stepped in-page (the spring is a closed form on rAF
  timestamps), and the sibling S-* curve checks report
  UNSETTLED when their spec never lands. The quarantine on
  the R-sheet/R-pace checks LIFTS (ruling 2): the entry is
  removed from tests/quarantine.json and the redesigned
  checks gate again, proven on repeated idle and loaded
  runs with the entry removed.
- drive226: the Routes menu open is judged on the animation
  clock (duration and curve fractions at the transition's
  own 100/210/300 ms), the close on its settled state. The
  uncontrolled wall-clock frame floors are retired
  (ruling 1); the one surviving frame-rate check (F9b)
  runs only in the new controlled-throttle CI lane
  (SNOW_CPU_THROTTLE=4), which also carries drive133,
  drive168, drive175, drive219 and drive257.
- drive175 P1/P2 poll on the outcome condition with
  UNSETTLED instead of a fixed 15 s verdict, and a new P4
  case proves the never-answered probe lands on the app
  timeout. drive117 W6/W10 wait for the service-worker
  handoff's own completion condition with UNSETTLED.
- Hermetic fixtures (ruling 4): the pinned map and PDF
  libraries the drives serve are mirrored in the repo
  (tests/browser/fixtures/lib, still SRI-verified against
  sw.js on every run), and the offline end-to-end suite
  serves the protomaps sprites from mirrored fixtures
  (tests/browser/fixtures/protomaps) - the gate no longer
  depends on live downloads for either.
- drive123 A8e judges the wake-lock grant state latched by
  the stub at the download's settled end instead of
  sampling inside a window; A8f reports UNSETTLED when the
  weigh-in never starts. drive219's insufficient-observation
  branches report UNSETTLED (a measured nameless map still
  fails). drive156's create-sheet transitions are judged on
  the same virtual animation clock as drive257, and an
  insufficient-observation diagnosis reports UNSETTLED
  while an observed discontinuity still fails.
- drive180 NOTILE2 bands re-based on the measured
  signatures: 18 or below passes (healthy noise reached
  17-18), 25 or above fails (the tile-era navy square's
  signature), 19-24 reports UNSETTLED for a recapture, and
  fewer than 3 usable screenshots is a harness UNSETTLED,
  never an app failure.

## Beta 1.345 — 2026-12-24

- Fixes from the 1.344 post-merge assessment, all confirmed
  against the current build before fixing. Created routes
  now carry a creation generation: recreating a route under
  the same name makes a new instance, and a session still
  holding the old instance can no longer save over the new
  one's records - its saves are refused with "Reopen the
  route", picking the route again loads the current
  instance, and an edit that could not save is kept as a
  draft that reopens in the note editor.
- Deleting a route now checks both of the route's homes
  (the app database and the older on-device record) before
  anything is removed: if either holds a different instance
  than the row shows, nothing is deleted and the list
  refreshes; a store record that is simply absent no longer
  reads back as "deleted". The picker row is removed by
  identity at removal time, so a refresh during a delete
  can no longer leave a ghost row.
- GPS protection no longer depends on a weak fix arriving:
  a weak fix inside the display-suppression window still
  arms recovery, and a far fix after a silent gap, on a
  repeated timestamp, or faster than real travel allows
  must confirm like a reacquisition before it records -
  on both legs of a bounce. Genuine slow travel still
  counts, metre for metre.
- The reacquisition test measures from the last trusted
  fix itself, not from the smoothed recorded end of the
  run: the smoothed point lags further behind with every
  fix of a steady drive, until genuine travel presented
  as a jump and was held back as a reacquisition. A
  restored run with no trusted fix this session still
  measures from its recorded end. The backup round-trip
  check now judges a restored route's content
  field-for-field and its generation as a fresh mint -
  a restore is a recreation, so its generation is new
  by design rather than a mismatch.
- A stale session's kept draft now mirrors the user's
  latest edit exactly: clearing the note text in a session
  whose saves are refused clears the kept draft too,
  instead of bringing the discarded words back when the
  note reopens.
- Deleting a photo re-saves the restored reference when
  the delete's save fails, so the stored notes and the
  screen agree the photo stays; and a photo file is now
  removed only when no live or archived reference to it
  survives, so two entries sharing one photo keep the
  file until the last reference goes.
- Offline map status no longer certifies web pages as
  maps: a cached body that is an HTML page counts as not
  downloaded, the download itself refuses to store an
  HTML response over a good file, and empty map tiles
  still count. Restoring a backup counts a photo as
  missing when its local copy cannot be read or is
  empty - the same judgement the backup export makes.

## Beta 1.344 — 2026-12-23

- Fixes from the 1.342 post-merge assessment, all confirmed
  against the current build before fixing. Deleting a route
  is now compare-and-delete: the stored definition must
  still be the one the picker row shows, in one transaction,
  and a delete whose check read fails is reported as
  unverified with the list refreshed from the store - a
  stale row can no longer delete a replaced route or its
  saved data, and a committed delete is never reported as
  "not deleted".
- Deleting a live photo saves the note change first and
  deletes the file only after the save commits; a failed
  save keeps the file and the reference (the archived
  delete already worked this way).
- GPS reacquisition confirmation now needs a real time
  margin: a fix measured less than a second after the
  candidate cannot confirm it, so one measurement delivered
  twice earns no coverage (distance was already protected).
- Offline map status counts only files whose contents it
  actually read in the same pass: missing files report as
  gaps, unreadable ones as Unverified, never as downloaded.
- Restoring a backup now reports referenced photos that
  are in neither the package nor the phone, and a package
  with a repeated file name is refused outright.
- Test machinery: the street-geometry proof now checks
  independent golden records (Route 5W: 7 boundary and 8
  dead-end records) plus hand-computed fixtures, so an
  emptied geometry helper fails it; the route-identity,
  session-integrity and device-audit suites run in CI.
- Plus 11 maintenance PRs since Beta 1.343.

## Beta 1.343 — 2026-12-21

- GPS recovery: when the signal goes weak and comes back far
  away, the jump is no longer counted as travelled distance
  or street coverage. A second, separately timed good fix
  near the new spot must confirm it first; the clean's track
  then splits into segments at that point, so the distance,
  the GPX export and the saved record all agree.
- Plus 0 maintenance PRs since Beta 1.342.

## Beta 1.342 — 2026-12-21

- Reuse the street count from the sorted clean detail list.
- Plus 0 maintenance PRs since Beta 1.341.

## Beta 1.341 — 2026-12-21

- Avoid loading photos into a view that has already closed.
- Plus 0 maintenance PRs since Beta 1.340.

## Beta 1.340 — 2026-12-21

- Skip repeated empty selection updates on the map.
- Plus 0 maintenance PRs since Beta 1.339.

## Beta 1.339 — 2026-12-21

- Reuse street boundary results when saving a route.
- Plus 0 maintenance PRs since Beta 1.338.

## Beta 1.338 — 2026-12-21

- Keep weak GPS readings out of recorded distance and street coverage.
- Plus 0 maintenance PRs since Beta 1.337.

## Beta 1.337 — 2026-12-21

- Protect offline maps and keep the working app when a download is incomplete.
- Plus 0 maintenance PRs since Beta 1.336.

## Beta 1.336 — 2026-12-21

- Protect clean history during board edits, clarify Finish, and isolate backup imports.
- Plus 0 maintenance PRs since Beta 1.335.

## Beta 1.335 — 2026-12-21

- Protect existing routes on save and keep the right routes when deletions overlap. Block reuse of uncleared route data.
- Plus 0 maintenance PRs since Beta 1.334.

## Beta 1.334 — 2026-12-20

- Stage iPhone Home Screen launches on blue before starting the existing animation. Keep offline and update paths intact.
- Plus 0 maintenance PRs since Beta 1.333.

## Beta 1.333 — 2026-12-20

The snowplow draws itself, fills with the original artwork and fades
in place as the route menu opens. The menu timing, blue background,
snowfall and reduced-motion launch are unchanged.

## Beta 1.332 — 2026-12-10

In Pace, a saved clean's detail now goes back
from a "‹ Back" button on the Pace title row, at
the right end: its distance from the screen edge
matches the Pace title's own, and its arrow is
sized to the word it rides with. The detail's
Started / Finished / Total elapsed lines are
gone, and the line beside the date now ends with
the clean's total time instead of its finish
time. Plus 0 maintenance PRs since Beta 1.331.

## Beta 1.331 — 2026-12-10

The Streets and Pace sheets now close on an even
ease-in-out curve at the same 420 ms: the
reversed-opening close from 1.329 still started too
gently and read slow, so a tap-away (and a gentle
swipe release, which shares its path) now covers
half its travel by the halfway mark instead. A
thrown swipe still leaves on its spring, and
opening is unchanged. Plus 0 maintenance PRs since
Beta 1.330.

## Beta 1.330 — 2026-12-10

A sheet swiped away now leaves at the finger's own
speed: the release velocity seeds a spring, so a fast
swipe throws the sheet off instead of braking into
the tap-away glide. A gentle release and the
tap-away itself keep the reversed-opening close from
1.329, and the detent settles are unchanged. Plus 0
maintenance PRs since Beta 1.329.

## Beta 1.329 — 2026-12-09

The Streets and Pace sheets now close with the
opening played in reverse: the same 420 ms on the
open curve's exact time-flip, so a tap-away or a
swipe-away leaves the way the sheet arrived, instead
of darting off on the opening's own front-loaded
curve. Opening, dragging and the detent settles are
unchanged. Plus 0 maintenance PRs since Beta 1.328.

## Beta 1.328 — 2026-12-09

The blue menus (Routes, Settings) no longer slide
away when you close them - they are simply gone the
moment you tap the X or the menu's own button, snow
and all. Opening them is unchanged. The Streets and
Pace sheets now close on the same motion they open
with, by tap and by swipe alike: a sheet swiped away
settles out on that one curve instead of its own
spring, so every exit moves the way the tap-away
does. Plus 0 maintenance PRs since Beta 1.327.

## Beta 1.327 — 2026-12-09

The photo preview's white X moves from the top of
the photo to its bottom middle - the exit sits where
the thumb already rests; Back and Delete photo are
unchanged. Street rows in a saved clean no longer
paint their press while you scroll: the rows carried
two press painters, and only one of them answered to
the scroll gate shipped in Beta 1.326 - the ungated
one is gone, so a scroll paints nothing and a tap
still presses and opens. The blue menus (Routes,
Settings) and the Streets and Pace sheets now close
as the mirror of their opening: the same motion
played in reverse on the flipped curve, the menus'
snow field staying for the whole exit and then
cutting at once, the way it arrived. The sheets'
grab zone reaches a little lower - a swipe starting
on the line under the title now drags the sheet,
while taps there behave as before. The speed circle
grows (80 px, bigger numbers) in its same top-left
seat. The line under the Snow Route title drops the
start time: while a clean runs it shows the ETA and
done-by only. Plus 0 maintenance PRs since Beta 1.326.

## Beta 1.326 — 2026-12-08

The Pace panel decluttered, and place-keeping
completed (Andrew's rulings of 2026-12-08, from using
the seeded clean): the reference-clean line under the
Pace stats is gone - the stats and the saved clean
carry those facts - and the "dashed line = halfway"
caption under Progress by group is gone with it; the
live verdict banner while a clean runs is unchanged.
Durations read as units now: the Last clean cell shows
3h16m, and every saved clean's row shows its own time
in the long form (3hr 16min) in the group counts'
blue. The line under the Snow Route title no longer
carries the pace rate: while a clean runs it shows
the ETA and the start time only, and when no clean is
running it is empty - the rate had stretched it under
the day/night button. Going back from a saved clean
now returns the Pace panel exactly as it was left -
same open position, same scroll - and closing a photo
opened from a saved clean returns to that clean, not
out to the map. Street rows in a saved clean no
longer flash their press while you scroll past them,
and opening a street in the Streets menu no longer
raises the keyboard: it opens only when you tap the
note box. Plus 0 maintenance PRs since Beta 1.325.

## Beta 1.325 — 2026-12-07

The night's summary, and sharing it (Andrew's go of
2026-12-07, after the photo round): confirming Finish
clean now raises a summary pop-up - Clean complete,
the route, and the night counted from its own saved
record: streets done, stretches done, notes, photos,
with the started and finished times and the total
elapsed on two lines. Its Share summary button, and
the same button above Delete this clean in a past
clean, make one PDF of the whole clean from that
clean's record: the facts, every street in the order
cleaned with its note, and its photos embedded. A
clean with no photos gets no photo boxes; a photo
whose file is no longer on the phone prints a
placeholder saying so, and the facts count what the
document actually holds. The PDF is written by a
ready-made library (jsPDF 2.5.2), carried the way the
map library is: a pinned file, an integrity hash, and
the service worker's checked cache. A past clean's
page is rebuilt to the same shape: the summary's
facts and two time lines, the long explanation
paragraph and the per-street evidence block gone,
street rows closed with the time completed and a note
or camera mark, and a tap opening only the street's
note and photos, the note's words standing alone.
Deleting a photo from a saved clean now keeps your
place - same clean, same street open, counts updated,
nothing else moved - and the full-screen photo view
gains the menus' white X at the top middle as a second
exit beside Back. Plus 0 maintenance PRs since Beta
1.324.

## Beta 1.324 — 2026-12-07

Photo proof (Andrew's go of 2026-12-07, after the
interactive try-outs): a street's note editor - in the
Streets menu and in the street pop-up alike - gains a
photo section under the note text: an Add tile that
opens the phone's own camera sheet, then one grid of
square tiles with each photo's time. A photo is shrunk,
stamped in the picture itself (street, date and time,
film-camera print in the corner) and stored on the
phone; the note record keeps the same facts plus the
GPS fix of the moment, or says there was none. Tapping
a photo opens it full-screen, whole picture never
cropped, with a Delete that arms and confirms on the
second tap. The Streets editor's label now just says
Note (the street's name already heads its row). Photos
ride the backup: when a backup references photos it
leaves as one package file (records plus a file per
photo) and restoring the package puts both back; a
photo that cannot be restored is named in the restore
report, and pasted text stays records-only, as its
wording now says. A past clean shows its streets'
photos in the tap-open view, with the same preview and
delete. One fake clean from Dec 6, with its five
stamped photos, is planted once on a phone whose
cleans store is empty, so the feature can be tried;
it deletes like any clean, photos and all. Plus 0
maintenance PRs since Beta 1.323.

## Beta 1.323 — 2026-12-02

Create glow fix round 2 (Andrew's report of 2026-12-02,
with a phone screenshot at max zoom in the create flow:
the glow was still a wide halo, and the coloured line sat
thin down the middle of the street). Beta 1.322 had
matched the glow's own size between create and route, but
the create line itself never widened with the street
under it - it held at 6.75 px at every zoom while the map
street grows to about 19 px at max zoom - so the
route-sized glow stack sat on a hairline and read as a
halo around nothing. Andrew's clarification: identical
means LOOK identical - the line the same size as the
street at every zoom, and the glow staying relative to
that line. The create line now rides the map street's own
width curve at every zoom (the width the basemap itself
draws a residential street), and the create glow is built
from that line's width by the same recipe the route glow
uses - line width plus the same tapered margins, blurs
and breathing - so it hugs the line at every zoom and
cannot balloon. drive252 measures the look per zoom: the
line matches the street (9 against 9 px at zoom 17, 17
against 17 at zoom 18), and the glow's margin beyond the
line matches the route's within 1.5 px at every zoom,
where max zoom read 52 against 16 before. Plus 0
maintenance PRs since Beta 1.322.

## Beta 1.322 — 2026-12-01

The glow phase (Andrew's two reports of 2026-12-01). In his
own route, a selected stretch's feathered tip only deepened
in colour and never glowed: the selection glow stopped
where the solid line stops, a full fade short of the
stretch's own end. The glow now covers the stretch's whole
painted extent, tips included, and still stops at the
stretch's own ends - the neighbouring stretch stays dark.
In the create flow, the trim glow was a custom shader built
in ground metres, so it ballooned as the zoom rose (the
Valeria Boulevard screenshot: the pink halo swallowed the
screen up close and was unnoticeable zoomed out). Andrew's
ruling: the create glow must be identical to the glow in
his own route. The shader is deleted; the create session
now feeds the engine's own glow stack - the same layers,
widths, blurs, opacities and breathing - from its own
source, so the two glows are one construction, not a copy.
drive251 measures them equal at zooms 14, 17 and 19 (halo
extents 3.5, 25 and 55 px on both sides), proves the
feathered tip glows at full body strength, and proves no
glow bleeds onto the next stretch. Plus 1 maintenance PR
since Beta 1.321.

## Beta 1.321 — 2026-12-01

The selection pop-up per-street fit (Andrew's correction of
2026-12-01). Beta 1.320 put the short-suffix form on the
selection pop-up's title for every street. The title now
decides street by street: a street whose full name fits the
pill with room to spare beside the note button shows in
full - Velmar Drive, Frankie Lane, Santa Barbara Place -
and only a street whose full name would crowd the button
shortens, and only that street. On the reference measure
the four widest Boulevards shorten (Kingsnorth, Cartwright,
Greenpark, Blackburn); the other thirty streets show full.
The decision is measured live in the pill on the device
that renders it, so it follows each device's own font: the
full name must keep at least 30px of its seat empty or it
shortens, and if the measure ever fails the title falls
back to the Beta 1.320 form. Nothing else changes: the
create flow's pick rows keep their short-suffix form,
storage keys stay the short names, the map labels stay
short. drive250's B section pins the widest name shortened,
names that fit shown in full, and the rule across all 34
streets. Plus 1 maintenance PR since Beta 1.320.

## Beta 1.320 — 2026-12-01

The full street names phase (Andrew's ruling of 2026-12-01).
Wherever a street name for the route appears, it now shows
in full, with its suffix: Velmar Drive, Mellings Drive,
Astona Boulevard, Santa Barbara Place. The labels on the
map itself keep the short form, as Andrew ruled - full
names would crowd them. Where a full name takes too much
room, only the suffix shortens, to the standard short
forms (Boulevard to Blvd, Avenue to Ave, Drive to Dr,
and the rest), and no layout changes size: the street
selection pop-up's title and the route-creation pick rows
wear the short-suffix form; everything else - the Streets
sheet, the note editor's heading, the note pop-up's title,
Previous cleans, the exported snow log, the creation
preview rows and selection bar - wears the full name.
The change is display only: the short names stay the
app's keys underneath, so saved cleans, notes, backups
and the geometry fingerprint are unchanged byte for byte.
Routes Andrew creates already keyed on full names; their
rows now read the same way as the main app's. drive250
pins the pairing (all 34 streets, Fifth to 5th Avenue),
each surface's landed form, and the display-only guards;
the drives whose premises moved (88, 128, 135, 143, 150,
156, 165, 187, 192, 245) were re-derived. Review hardening,
same round: the pairing now skips any tile spelling that
is itself a street key, so a created route holding both a
bare name and its suffixed twin (Broadway beside Broadway
Avenue) can never show the bare street under the twin's
name - drive250's P7 pins the case, red before the guard,
green after.

## Beta 1.319 — 2026-12-01

The note editor label phase (Andrew's decision of 2026-12-01).
In the Streets sheet, the inline note editor headed itself
'Note: ' plus the street name. The heading is the street name
alone now, matching the note pop-up's title (Beta 1.315).
Andrew's ruling: the label stays in the code - its class, its
element and every internal name are unchanged - he just does
not see the prefix. A census of parts/ found this was the
only 'Note: ' string in the app. drive192's S10 check, which
read the old label, now reads the street name alone: it
failed first on the Beta 1.318 tree and passes here, with
the note save flow and the note pop-up standing as guards.

## Beta 1.318 — 2026-12-01

The finish pop-up phase (Andrew's decision of 2026-12-01, after
two sample rounds). In the Finish clean pop-up the two buttons
trade faces. Cancel takes the shared danger solid: it had no
authored style at all and wore whatever face the device gave
it. Finish clean takes the white-button ghost the delete
pop-up's Cancel wears, the light tint by day and the dark tint
by night, joining the same grouped rules. This is Andrew's
scoped exception to the rule that red belongs to the
destructive button: in this one pop-up red sits on Cancel, by
his call. The delete and note pop-ups keep their faces;
drive249 pins the Finish pop-up's two faces in both themes,
with the neighbours standing as guards. Plus 2 maintenance
PRs since Beta 1.317.

## Beta 1.317 — 2026-11-30

The delete pop-up phase (Andrew's approvals of 2026-11-30). The
route-delete confirmation stood on the dim alone: the modal
pop-ups (route delete, finish, note) now share one blur rule, so
every modal in the app sits on the dimmed, blurred background.
In that same pop-up, Delete and Cancel both read red. Red now
belongs to the destructive button alone: Delete keeps the shared
danger solid, and Cancel takes the app's existing white-button
style (the confirmation pill's Keep ghost, a light tint by day
and a dark tint by night) in both themes. The clear-all and
discard confirmations share the same Cancel mechanism and take
the same face; the note pop-up's Cancel is the discard action
there and stays red. drive248 pins the blurred backdrop and
both button faces, day and night.

## Beta 1.316 — 2026-11-30

The comment fix round (Andrew's approvals of 2026-11-30, from the
comment sweep audit and its second-verifier pass). Five stale
comments and one imprecise one are corrected. The Locate tab
comments in app3.js and head.html had the GPS state colours
backwards: view-only wears red, recording wears mint. The
route-switch reset list named the suggestion set and banners, both
long removed. Two comments pointed at a create.js that does not
exist; the create flow lives in create-packs.js. The Streets
empty-group guard called itself unreachable, when a created route
can empty a group and reach it. The vibration toggle leaves the
Settings menu on Andrew's shape: the row is out, the machinery
stays in the code dormant behind one revival switch (VIB_UI_ON in
app4.js), a persisted vibration setting buzzes nothing while the
row is hidden, and one flip restores row and buzz together.
drive247 pins the hidden row and the silent buzz.

## Beta 1.315 — 2026-11-30

The note pop-up round (Andrew's decisions of 2026-11-30, one phase).
The note pop-up stood on the dim alone: its backdrop now also blurs
(3px, the confirmation backdrop's own value), so it reads as the same
style of pop-up as the app's other two-button pop-ups. Its Cancel wore
red text after Beta 1.314 grouped it with the create dialog's cancel;
Andrew ruled he wanted the button itself red, so Cancel now wears the
shared danger solid (red fill, white text) the other pop-ups' red
buttons wear, and Save note stays blue. The pop-up's title read
"Note: " plus the street name; it is the street name alone now. The
Streets sheet and the Pace panel each carried the red corner X: both
are removed, on Andrew's word that tap-away and swipe already close
those menus - drive246 pins both close paths on both panels, and
drive192's editor-reset check moves from the X to the tap-away path.
The corner-X CSS family and the pack-artwork loop that dressed the
two buttons retire with them; the white X on the blue Routes and
Settings menus is a different button and stays. Plus 2 maintenance
PRs since Beta 1.314.

## Beta 1.314 — 2026-11-29

The Map and UI round of the outside audit (findings #270, #272, #275,
#280, #281, #282, graded before fixing; as in the earlier rounds, the
audit summary's own wording named mechanisms this app does not have, so
each fix lands on the real defect the graders verified under that
number), plus two pop-up fixes of Andrew's from the same day. A day or
night swap while the phone was asleep or the app hidden could lose the
whole street stack for the rest of the session: the swap's restack
stood down its own guard before it ran, and when the new map style was
not ready yet the restack failed silently with nothing left to retry
it. The guard now stands down only after the restack succeeds, and a
failed attempt retries until the stack is back; a new drive
(drive244) exercises the swap on a genuinely hidden page, the case no
drive covered before. The Locate button centred the map on a street
but always selected its first stretch, which can sit off screen on a
long street: it now selects the stretch nearest where the camera
lands, the same choice a map tap already made. A created route with
no primaries opened its street list on the empty Primaries tab: the
list now opens on the group that has streets, picked when the route
loads. The selection pulse ignored the phone's reduced-motion
setting: with reduced motion on, the selection now holds its lit
value with no breathing, per Andrew's call, and a live change of the
setting is picked up without a reload. The note pop-up's Cancel was
plain ink while the other pop-ups' cancels are red: it wears the
shared cancel red now, and Save note stays blue. The street pop-up's
dark face was a one-off black no other dark menu uses: it and the
confirm pill that mirrors it now wear the shared night black the
sheets and the note pop-up wear. Housekeeping: the snow file's long
version-history header is retired to this changelog (the falling-snow
recipe picked at Beta 1.158, the Stage E recipe and the higher bank
at 1.161, the gradient anchored at the bank's crest at 1.173, the
bank peak settled at 51 with the standard-height tab bar at 1.192,
and one snow field for every blue menu at 1.299), and the bank peak
is now one named constant, BANK_PEAK, at both places that use it. A
new drive (drive245) pins the Locate, reduced-motion, pop-up and
opening-group behaviour; each new check was observed failing without
its fix.

## Beta 1.313 — 2026-11-29

The Create Route round of the outside audit (findings #283 to #292,
graded before fixing; the audit summary's own wording named files and
features this app does not have, so each fix lands on the real defect the
graders verified under that number). Loading the city catalogue could
hang forever on one stalled answer, and a failed load was then kept for
the whole session: the load now has a deadline, and only a load that
answers is kept, so the next try can succeed. Tapping a street picks the
run the tap actually lies on, measured along the street, not the run
whose end happens to sit nearest. A city pack read during street loading
now shares the caller's time budget and stops with it, and stopping or
leaving a load stops the pack download behind it. The city search gives
up at a deadline instead of leaving its loading rows up forever. A city
whose street grid runs past 120 cells is refused whole with a plain
message, per Andrew's call, rather than loaded in part; a too-busy
answer (HTTP 429) from the street service now backs off before trying
the next mirror. A street top-up that never got an answer no longer
spends its one try, per Andrew's call: the try is spent only when the
service answers, well or badly. The street cache's database open has a
deadline, so a wedged open can no longer block every cache save behind
it silently, and a cache delete settles on abort as well as success and
error. Pending street bookkeeping now lives in a prototype-free map, so
a street named like a builtin cannot corrupt it. A finished street grid
now runs its finish step once, not twice. A new drive (drive243) pins
the catalogue, pick, search, grid cap, backoff, top-up and cache
behaviour, and drive174 gains the prototype-named pending checks; each
new check was observed failing without its fix.

## Beta 1.312 — 2026-11-29

The Data Guardian round of the outside audit (findings #266, #267, #268,
#269, #271, #273, #274, graded before fixing). A backup could be made
unrestorable by a single created route whose saved shape no longer passes
the route validator: the backup copied every created-route definition in
unchecked, and the restore then refused the whole file over the one bad
definition. Both exports now carry only definitions that pass the
validator, in validated form, and name any route they leave out; the left
out route's own progress, notes and history still ride in the file, and a
restore skips a route it cannot know instead of refusing the file whole.
Notes for streets a route no longer has were stripped at load and then
erased for good by the next ordinary save; they are now kept aside at
load and merged back on every ordinary save, the same treatment history already
had. A restore now reports in one banner line whatever it could not
land whole (a snapshot that does not validate, street names the routes
do not know, routes this phone no longer has); a restore with nothing
to report stays silent. While storage is failing, the save retry no longer fires on
every GPS fix: the unwindowed writes wait the heartbeat cadence between
attempts (a forced save still writes at once), and a failed throttled
write now waits its full window too. Downloading offline maps no longer
reads every saved pack body just to weigh it: pack sizes are recorded in
a small size map when packs are written, and a press weighs only the
entries the map lacks. The storage schema doc's restore section now
describes the merge a restore actually performs (what the phone holds
wins, the backup fills gaps) instead of the older overwrite picture. A
new drive (drive242) pins the backup, notes, banner and retry behaviour,
each check observed failing without its fix; drive123 gains the size-map
press check.

Editorial: this entry; What's New replaced with the four fix lines; the #ver label reads Beta 1.312.

## Beta 1.311 — 2026-11-29

Two field fixes from the outside audit (findings #263 and #264, graded before
fixing). First: opening any other page on this site - a doc, the manifest -
in the same browser wrote that page over the saved app, so the next offline
launch opened the wrong page. The service worker now treats only the app's
own address as the app shell; other in-scope pages take the plain path and
can never overwrite the two saved shell copies. The worker suite gains the
case the old one could not see (a navigation to a different in-scope path,
on the fast path and on the 2 s shortcut's background refresh), observed
failing without the guard. Second: one GPS fix carrying a future timestamp
silently blocked every later fix for the rest of the page's life - the dot
froze, no banner showed, the status still read ready, and the stale-watch
restart inherited the block. Every new watch now starts with a fresh
ordering baseline, so a manual restart and the watchdog's own restart both
recover; the gate inside one watch is unchanged. A new drive (drive241)
pins both restart paths plus the within-watch gate, and was observed
failing without the reset; drive194's T1 section no longer needs its
earlier-timeline workaround (verified by experiment: T1 moved above L1's
timeline passes with the fix, fails without).
Plus 4 maintenance PRs since Beta 1.310.

Editorial: this entry; What's New replaced with the two fix lines; the #ver label reads Beta 1.311.

## Beta 1.310 — 2026-11-29

The flicker fix: the pale band at the bottom of the screen on home-screen opens is
gone. Andrew's bisection kit cornered it - the bottom bar, the floating dock and
the map credit chip were painting during the phone's launch handover, before the
app's first frame was whole. The three now stay out of the first paint entirely:
a hold class in the page's static markup hides them, and the boot lifts the hold
when a route is picked - always after the picker's own 2.7 s floor, so the lift
lands past the 2.5 s hold the kit proved clean - with three more lifts behind it
(the stuck-intro guard at 2.6 s, a 3 s maximum-hold timer, and the map-failure
arm) so no stalled or failed boot can strand the bar. Nothing else moves: the bar
keeps its frost, every position and size is untouched, and the lift is invisible
in normal flow because the chrome sits under the splash until the pick. A new
drive (drive239) pins the hold through the boot window, the pick lift and the
fallback lift, and was observed failing on a build with the hold rule removed.
Plus 1 maintenance PR since Beta 1.309.

Editorial: this entry; What's New replaced with the flicker line; the #ver label reads Beta 1.310.

## Beta 1.309 — 2026-11-28

The startup round: the map starts under the splash intro instead of after it (GF3
proposal 2, folded into this round by Andrew's pick 2026-11-28), the theme is settled
before the first frame paints, and the splash claims the full screen height from the
first frame. Map start, measured on the cold-start protocol against Beta 1.308 (10
alternating runs per side per leg): 14.9 s to 13.3 s on the slow leg and 4.3 s to
2.5 s on the fast leg, spreads apart - faster on both. Map-ready medians moved the
same way (23.9 s to 21.9 s slow, 9.7 s to 7.8 s fast) with overlapping spreads, so
that reads as no measurable difference; the picker did not move on either leg (no
measurable difference) - it arms on its own floor, as GF2 set it. The theme fix is a
small script in the page head that mirrors the app's own theme rules before anything
paints, so the phone's top strip no longer steps through the wrong colour while the
app loads; a new drive (drive234) and a Node selftest hold the mirror to the app's
own sun math. The splash height lines aim at the short first frame in Andrew's
cold-start recordings; only his recording can settle whether they land. Plus 0
maintenance PRs since Beta 1.308.

Editorial: this entry; What's New replaced with the startup line; the #ver label reads Beta 1.309.

## Beta 1.308 — 2026-11-28

The app itself is now smaller to download (GF3 proposal 1, Andrew's pick 2026-11-28).
The build compresses the app's code before stamping it: the page's download drops from
471,096 to 341,084 bytes (gzip), about 130 KB less on the wire. Nothing in the app changes:
the readable source files are untouched, only the shipped copy is compressed, and the build
refuses to ship if the compression tool is missing or if it renames a name the app looks up
by name. The startup measurement: on the slow-connection leg the picker settles at
18.4 seconds against the 24.9-second baseline; on the fast leg there is no measurable
change - there the download was never the wait. Plus 0 maintenance PRs since Beta 1.307.

Editorial: this entry; What's New replaced with the smaller-download line; the #ver label reads Beta 1.308.

## Beta 1.307 — 2026-11-28

The map library no longer holds up startup (GF3 proposal 3, Andrew's pick 2026-11-28).
The library used to load as a blocking script ahead of the app's own code: on a fast connection
everything waited about 1.7 seconds for it after the page itself had landed. It now loads
alongside the app instead. The map starts the moment the library arrives, early or late; if it
never arrives, the app says so within 15 seconds - the map note and a banner - instead of
sitting silent, and a late arrival still brings the map up. A new coldstart observation mode
proves it: with the library held back 10 seconds, the picker settles in about 5.2 seconds,
well before the library lands; with the library refused, the note and banner fire and
recording still works. The startup measurement: the fast leg's picker settles at 6.0 seconds
against the 9.7-second baseline; the slow leg does not move, as predicted - there the library
already landed inside the page's own download. Plus 0 maintenance PRs since Beta 1.306.

Editorial: this entry; What's New replaced with the library-wait line; the #ver label reads Beta 1.307.

## Beta 1.306 — 2026-11-28

The boot update check moves out of the startup window (GF3 proposal 4, Andrew's pick 2026-11-28).
The check used to fire while the app was still starting: on a slow connection it could never finish
(its 1.5-second limit against a 2-second round trip), and on a medium one it re-downloaded the whole
app in the middle of startup. It now fires once the route picker has opened and settled - the same
check, the same one-reload-per-session guard, the same silent behaviour; only the start time moved,
and its start no longer races the service-worker registration. A new coldstart observation mode
proves the seat: in warmed-profile boots the probe fires exactly once per boot and always after the
picker settles (on the old seat it always started before). The startup measurement shows no
measurable picker difference, as expected - on the test profile the probe moved almost no bytes;
the win is the removed contention on real connections. Plus 1 maintenance PR since Beta 1.305.

Editorial: this entry; What's New replaced with the update-check line; the #ver label reads Beta 1.306.

## Beta 1.305 — 2026-11-28

Snapshot-first picker (the guarantee Andrew approved 2026-11-26: menus paint from the data already on
the device; display data may be optimistic, the clean record never is). The boot route picker used to
wait for the map - style loaded plus the first basemap tile parsed - and only a six-second escape let
it open without them, so on a slow or stalled connection the picker sat behind the splash long after
its own intro finished. The picker now arms on the intro floor alone; the boot tail always lands
before the floor, so a pick still lands whole. drive233 proves the guarantee in a
world where every request fails: the picker arms at the floor, the list paints the on-device routes,
a pick loads one, and Settings paints the saved backup age. The full survey - every menu surface's
state, and the two named gaps in Create - lives in docs/SNAPSHOT-FIRST.md. Plus 4 maintenance PRs
since Beta 1.304.

Editorial: this entry; What's New replaced with the picker line; the #ver label reads Beta 1.305.

## Beta 1.304 — 2026-11-27

Solid sheets (Andrew's live report, 2026-11-27: the Streets and Pace menus were subtly transparent - the
blue Start button tinted through them). The sheets wore the frosted card colour (white at 92% by day,
charcoal at 94% by night) behind a saturation-boosting blur, so a strong colour behind a sheet showed
through instead of washing out. The sheets now wear the solid card colour at full opacity in both themes
and carry no backdrop blur. The bottom tab bar keeps its frosted face - Andrew's explicit pick when
asked - and the new drive231 pins both halves of that decision: the sheets opaque day and night, the tab
bar's frost unchanged. Plus 1 maintenance PR since Beta 1.303.

Editorial: this entry; What's New replaced with the solid-sheets line; the #ver label reads Beta 1.304.

## Beta 1.303 — 2026-11-27

Pinch fix (Andrew's live report, 2026-11-27: in phone Safari the blue menus could be pinch-zoomed, and
zooming broke the layout and showed the map at the edges). Safari ignores the page's no-zoom instruction in
browser tabs - it honours it only in the home-screen app - and the app had no second line of defence. The app
now stops the pinch at the gesture level on every surface except the map itself, where pinch belongs to the
map; the splash also refuses touch gestures outright, as the one full-screen surface that never scrolls.
Menus, sheets and lists keep scrolling exactly as before. New drive230 proves the pinch is stopped on the
splash, both menus, the sheet and the dock, that the map stays exempt, and that the city list, the sheet and
the Settings menu still scroll. Plus 0 maintenance PRs since Beta 1.302.

Editorial: this entry; What's New replaced with the fix line; the #ver label reads Beta 1.303.

## Beta 1.302 — 2026-11-27

Snow mound edge fix (Andrew's live report, 2026-11-27: the snow mound at the bottom of the blue menus was cut
on the right side, in the browser and the home-screen app alike). The bank's wavy top edge was drawn in steps
across the screen and the shape was then closed with one straight line down to the bottom-right corner; at
widths where the wave stands high and is still rising at the right edge (a 430-wide phone is one), that closing
line sliced the crest off over the last few pixels. The paint now samples the wave one step past the right edge
and closes the shape off-screen, so the screen clips the wave at the edge exactly as it does on the left. The
wave's shape itself is unchanged - flakes land on the same ground as before. New drive229 pixel-scans the
settled bank at 390, 393 and 430 wide and pins the edge profile; on the old paint it fails at 393 and 430.
Plus 2 maintenance PRs since Beta 1.301.

Editorial: this entry; What's New replaced with the fix line; the #ver label reads Beta 1.302.

## Beta 1.301 — 2026-11-26

Snow on every menu (Andrew's live report, 2026-11-26: on a cold start the splash and the boot picker snowed, but
Choose a route and Select from list stood snowless). A step-aside from Beta 1.159/1.239 dimmed the snow canvas on
every route-menu pane except the main one - one rule in four seats: the pane switch wrote it, the scene sync
re-derived it, a CSS rule held the menu's plain gradient over the canvas, and the frame loop skipped painting
while it stood. All four seats are retired for the canvas; the brand title keeps its own per-pane behaviour,
untouched. The checks that pinned the old behaviour were re-derived at full strength (the claim is now snow
present and advancing on the pane), and a new surface walk (drive228) visits all 13 blue menu surfaces by real
taps in boot and tab mode, judging the snow standing at every stop - a future change that snowlesses any surface
fails there. The round also seeds docs/SURFACE-MAP.md: every app surface, its snow status, and its governing rule.

## Beta 1.300 — 2026-11-26

Boot-menu snow fix (Andrew's live report, 2026-11-26: on a cold start the start screen snowed, but the route picker that
follows it did not - every menu opened later snowed fine). The snow engine judged its own liveness by a flag: if the frame
chain stopped during the boot window while the flag still read running, the one re-assertion the boot handover fires (the
scene observer's resume) turned away, and the picker stood snowless with no later flip left to heal it. The engine now
stamps every executed frame, and resume restarts the chain unless a frame executed within the last 400 ms - the same
standard the map's render loop already holds animation frames to. A parked engine still revives exactly as before, the
pile is untouched, and nothing else about the scene changed. New drive227 covers the real cold start - the boot menu as
the first scene, plus a leg that drops frame callbacks during the splash and proves the picker still snows; the mutations
behind its receipts were each observed red twice.

Editorial: this entry; What's New replaced with the fix line; the #ver label reads Beta 1.300.

## Beta 1.299 — 2026-11-26

Snow on every blue menu (Andrew's pick, 2026-11-26: the same snow as the splash screen, so it is identical). The one snow field that has
always served the start screen now also serves the Routes menu and the Settings takeover: same engine, same density, nothing tuned per
menu. The canvas moved out of the splash to body level, wearing the menus' own blue gradient while it is live, and both menus step aside
for it. Snow runs only while a blue menu is open - it paints its first frame with the menu's first frame, stops dead when the menu closes,
and never shows on the map. Closing a menu holds the pile: the next menu opens with the snow exactly as it was left (session memory only,
nothing stored). The Settings version label moved up so the settled snow never covers it. One paint fix came with the frame-timing proof
(drive226): the speck layer now draws from a pre-rendered sprite like the other layers - the same discs, but the old per-frame path fills
cost the menus frames. drive226 proves the open and close frame budget, throttled and not.

Editorial: this entry; What's New replaced with the snow lines; the #ver label reads Beta 1.299.

## Beta 1.298 — 2026-11-26

The transitions round, built from the 2026-11-25 motion audit Andrew picked through (all 12 fixes, 3 additions; the panel reveal was not picked). Surfaces now
leave as well as enter: the sheets close on the close curve (350 ms, transform only), and the modals, the confirmation pill, the selection pop and the map note
exit over 180 ms through one shared helper instead of snapping away. The full-screen menus' fades ride the house open and close curves. The Settings switch
thumb travels on transform, and the progress fill grows from its left edge on transform instead of animating width. The Streets filter highlight is now a pill
that slides between Primaries and Secondaries; the speed readout settles digit by digit, rising or falling with the value; and the day/night button's sun and
moon crossfade instead of cutting. Reduced-motion coverage now reaches every surface, and there the banner keeps its 3-second stay by timer. Two audit items
closed as already conforming (the create face morph, the city results glide) and two as dropped (the toast and the create hint pill were deleted by the
Beta 1.296 round). Locked timings untouched: the dropdown, the banner's standard behaviour, press feedback, and the 15.2 name handover.

Editorial: this entry; What's New replaced with the transitions lines; the #ver label reads Beta 1.298.

## Beta 1.297 — 2026-11-25

Two map-transition fixes Andrew decided on 2026-11-25. (1) Street-name handover: the switch from the app's centred route titles to the basemap's own names is
now instant at zoom 15.2 - the Beta 1.294 fade across 15-16 is gone. The titles end at maxzoom 15.2 with no fade stops in their spec (their low-zoom fade-in at
12.6 is unchanged, exactly as shipped), and the route-only basemap clones start at the same 15.2 with no fade ramp. (2) Route-load transition: the intro dwell
before the fly-in drops from 1500 ms to 800 ms, so the flight starts right as the menu and splash finish closing instead of about 700 ms after them. The
flight itself is unchanged (same wide jump, same 3000 ms flyTo, same pitch and curve), and the destination tile prefetch keeps the head start that fits
inside the shorter dwell.

Editorial: this entry; What's New replaced with the handover and load lines; the #ver label reads Beta 1.297. plus 2 maintenance PRs since Beta 1.296.

## Beta 1.296 — 2026-11-25

The pop-up round, from Andrew's notification audit (86 pop-ups reviewed; the bar: absolutely critical only). (1) The cull: 54 pop-ups are gone - hints, suggestions,
confirmations, explanations, internal bookkeeping (trail, session markers, safety snapshots, retry loops) and every refusal where nothing was changed and nothing
was lost. The behaviour underneath continues silently: writes, retries, rollbacks and reloads all still happen, they just no longer announce themselves. (2) The
26 survivors all speak through the one notification banner built in Beta 1.295 (showBanner), reworded to the audit's frozen table: a short bold headline plus at
most one quiet line, fragments not sentences. The old blue toast pill, the create hint pill and placeToast are deleted; the create-mode action button (Prepare,
Cancel, Resume, Retry) stays as a control and now wears the card face, its Cancel still red. The storage warning strip keeps its red strip with the new two-part
wording; the maps-cannot-load notice keeps its persistence, loses its X, and clears itself when the map recovers. (3) No X on any blurred-backdrop pop-up: the
discard-draft dialog, the Finish dialog and the note editor now carry two buttons each (the action, red when destructive, and Cancel). The discard dialog also
loses its backdrop-tap dismissal, an exception to Andrew's backdrop rule (a tap on the backdrop does nothing) - it now dismisses on its buttons only; named here
so it can be reversed on his word. (4) City search: the "Search online" row is removed. Typing answers instantly from the bundled gazetteer as before; the online
search now fires on its own, only when a complete-word query finds zero matches in the bundled list, and a guard re-checks the input after the rate-cap wait so
typing on, clearing, or picking cancels the request. If the bundled list finds a match, the service never runs.

Editorial: this entry; What's New replaced with the pop-up and city-search lines; the #ver label reads Beta 1.296. plus no maintenance PRs since Beta 1.295.

## Beta 1.295 — 2026-11-25

The spin-out pair from the issue #180 sweep. (1) GPS gap surfacing: when a clean's GPS watch goes silent past the stale window and the watchdog restarts it, the gap is recorded against the run and stamped onto the archived clean record
(gpsGap), and after the finish flow fully completes the app advises with the new notification banner: "GPS gap in this clean" / "Part of this clean was not tracked". The banner is one shared component (showBanner in app1.js, markup and
style in head.html) built to Andrew's decided spec: it drops in with the sampled recoil motion, rests level with the Snow Route title, stays 3 seconds and leaves on its own, white by day and dark by night, no buttons. It fires only on
the finYes path after finishRun returns, so it can never sit between Finish and the save; a clean with no gap archives and finishes exactly as before. The gap record is held in memory for the session: a mid-clean page reload loses the
pending flag (persisting it would need a new storage key, which is a contract change, not a drive-by). (2) Startup version check: every startup, beside the service-worker registration, the app now runs the Settings update check's own
probe (network-only, the worker never answers it from cache), bounded by a 1500 ms abort so it can never stall the splash, and compares the served version label with the running one using the existing parseVerLabel strictly-newer rule.
On strictly newer only, it reloads once through the existing updnav path, guarded to at most one boot-triggered reload per session; every other outcome (current, older, offline, timeout, unparseable, no registration) is silent and
startup continues exactly as before.

Evidence: drive225 (new) grades the gap clean end to end: the watchdog restart is recorded, the archive carries gpsGap, the banner shows the decided wording seated level with the title (top and left within 2 px, title span), the day
and night faces measure headline contrast at or above 4.5:1, the banner leaves on its own, and the no-gap control archives with no stamp and no banner. proof-1273 (new) pins the seams (watchdog stamp, buildSnap stamp, banner strictly
after finishRun in the finYes handler, the banner owner and keyframes). Mutation receipts gpsgap-1295-drive225-banner and gpsgap-1295-proof-1273 (the finYes banner call removed fails drive225 G5 twice; the record stamp removed fails
G4/G5; proof-1273 fails 11 of 13 on the Beta 1.294 tree, twice). Local drives 118, 146, 148, 196, 204, 207, 210, 212 pass; drives 89, 136 and 162 fail locally with signatures identical on a pristine Beta 1.294 control (the T4 sampler,
and the navigate-plus-fixed-sleep loadRoute race under rig load) and are cited as environmental, with CI as the arbiter.

Rollback: a revert PR through the gate that restores the Beta 1.294 behaviour under a new version, Beta 1.296 - the label goes up, never back, so every phone that took 1.295 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the two spin-out lines; the #ver label reads Beta 1.295. plus 6 maintenance PRs since Beta 1.294.

## Beta 1.294 — 2026-11-24

The label handover, shipped turned on (Andrew's decision, 2026-11-24, taken from the real-app basemap samples): the flags.js switch ROUTE_TITLES_ON ships true, so the app-drawn centred route titles are live. They name the route at far zooms exactly as Beta 1.293 built them; across zoom 15 to 16 they fade out (the fade lives in the title layers' own spec, and the layers end at maxzoom 16), while route-names-only copies of the two basemap road-label layers (roads_labels_major-route and roads_labels_minor-route, built by the basemap pass only while the titles are on and no route is being created) fade in across the same band and name the route streets above it, like a normal map. The originals keep excluding route names at every zoom, so no street ever prints twice, in the band or out of it. Below 15 the copies render nothing. The basemap name repetition is re-picked at symbol-spacing 250 (Andrew, 2026-11-24, replacing his Beta 1.259 pick of 500): one owned write in the basemap pass covers the originals and the copies. The zoomed-out basemap floor is unchanged (names still start at zoom 13). Create mode is unchanged (no copies are built while creating, and the basemap names every street there). The off state is unchanged from Beta 1.293: flip flags.js to false and the app adds no titles and no copies, and the basemap names the route streets itself. The measured basis: at the settled fly-in view (zoom 13.98) the basemap data in use carries only 1 of the 34 route names, so the titles carry the far view; from zoom 16 up the basemap names nearly every on-screen route street, so the copies carry the close view.

Evidence: drive219 on the final tree - Phase 0 grades the shipped ON state (N1 the flag reads true, N2 the centre spec over the full pack, N3 the originals exclude, N4 the copies' shape, N5 spacing 250 on all four road-label layers, N6 titles placed at the settled view), phase V grades the handover on the zoom journey (both fades caught mid-band by the 50 ms sampler; at zoom 17 the titles render nothing, the copies carry the route names, the originals still exclude; the return to the fit view restores the titles), phase Z grades the forced-off state (the Beta 1.293 W checks, plus no copies while off), and phases A-J grade the on state as before. drive130 L2/L3/L7/L9 grade the cap, the copies and the close-zoom print (Woolacott Road on the copies exactly once at zoom 17.5, nothing on the titles); drive214 M3/M4/F3/F4 and drive131 W4 carry the re-premised reads. Mutation receipts labelhandover-1294-drive219-fade, labelhandover-1294-drive130-clones and labelhandover-1294-drive214-spacing (the title fade and cap removed; the copies dropped; the spacing restored to 500 - each observed failing the handover checks twice and restored green), plus the proof receipts for proof-anchors, proof-1263, proof-1265, proof-1259 and proof-green-half-road.

Rollback: a revert PR through the gate that restores the Beta 1.293 behaviour under a new version, Beta 1.295 - the label goes up, never back, so every phone that took 1.294 receives the rollback (DEVELOPMENT_RULES.md section 5). A lighter rollback exists by design: editing flags.js back to false and pushing the regenerated files restores the Beta 1.293 off state exactly, under whatever version the gate assigns it.

Editorial: this entry; What's New replaced with the handover line (the change is visible now); the #ver label reads Beta 1.294. plus no maintenance PRs since Beta 1.293.

## Beta 1.293 — 2026-11-24

Route titles, centre placement behind a source switch: the app-drawn street names for the loaded route move back to the centre of their roads (text-anchor center, radial offset 0, on the label points the Beta 1.290 build already computed, including Fifth Avenue's clash nudge), and the whole title build now sits behind one source-only switch: ROUTE_TITLES_ON in the new root file flags.js, shipped false. There is no control for it in the app; only editing flags.js changes it. While the switch is off, the app adds no title layers and no labelpts source, and the basemap's own street names cover the route streets like every other street (the route-name exclusion the basemap pass applies in title mode is lifted while off). While it is on, the titles render centred exactly as sampled for Andrew on 2026-11-24 (32 of 34 titles at the settled 5W view). The Beta 1.290 no-flicker contract is unchanged in the on state: titles are computed once, labelpts is created once and only setData'd on a route switch, and nothing writes a title layer after the stack is built. The side-anchor machinery from Beta 1.290 (assignAnchors and the anchor stored on each feature) is removed as dead code; the label points themselves are unchanged. Flip procedure: edit the one line in flags.js, rebuild (assemble, then build-pages), and push flags.js with the regenerated src/tracker-source.html and index.html; no parts file changes, so a flip needs no census and no receipts.

Evidence: drive219 27/27 on the final tree - Phase 0 grades the shipped off state (W1 the flag reads false, W2 no title layers and no labelpts source, W3 a route street's tile name renders from the basemap, W4 the exclusion is lifted), phases A-J grade the forced-on state, B2/D2 read the centre spec per-tick and across a theme swap, and U2 reports the cull (32 of 34 rendered at the settled view, reported, never asserted). Mutation receipts labelswitch-1293-drive219-centre and labelswitch-1293-drive219-offstate (the Beta 1.290 side spec restored fails B2/D2 twice; the flag gate bypassed fails W2 twice), labelswitch-1293-proof-anchors-centre, labelswitch-1293-proof-anchors-gate, labelswitch-1293-proof-1263-fixture and labelswitch-1293-proof-1265-lift, each mutation observed failing twice and restored green. Full proof suite 90/90; drives 130, 131, 166, 190, 214, 216 and 218 pass locally at full strength under the forced-on premise (historical receipts labelswitch-1293-driveNNN-force).

Rollback: a revert PR through the gate that restores the Beta 1.292 behaviour under a new version, Beta 1.294 - the label goes up, never back, so every phone that took 1.293 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; NO What's New entry for this release, at Andrew's direction (nothing visible changes while the switch is off; parts/whatsnew.js is unchanged, so the About pane keeps the Beta 1.292 entry under the new version stamp); the #ver label reads Beta 1.293. plus no maintenance PRs since Beta 1.292.

## Beta 1.292 — 2026-11-24

Offline download, issue #176: the Download offline maps pass now holds a screen wake lock of its own while it runs, and a retry after an interruption fetches only the pieces the pack census says are missing. The wake want joins syncWake's existing gate beside the run want (a run with the Keep screen awake toggle); it is requested when the download starts and released when it ends - complete, failed or refused - and the run behaviour is unchanged. The fetch set is census-driven: the handler already weighed every stored pack entry before downloading (the Beta 1.183 budget census), and now, when that census shows any manifest entry missing, the five workers fetch only the missing set, with entries already held counting toward the progress bar from the start. A press on a complete pack stays what Beta 1.96 made it - the deliberate full refresh, every file re-fetched fresh. The issue's remaining claim was overstated and is not changed: already-cached files were always retained and counted in the completion census, and a partial pack was always a disclosed Status state, never a silent loss.

Evidence: drive123 17/17 on the fixed tree - A8d deletes four known pack entries and the retry fetches exactly those four; A8e holds a stubbed wake lock mid-download and reads it released after, with the empty-pack press fetching the full 897-file manifest; mutation receipts issue-176-drive123-fillmissing, issue-176-drive123-wakelock and issue-176-proof-c01-prunegate (each mutation observed failing its checks twice, restored green). The full proof suite and the vendored registry counts are recorded in the round RECORD.

Rollback: a revert PR through the gate that restores the Beta 1.291 behaviour under a new version, Beta 1.293 - the label goes up, never back, so every phone that took 1.292 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.292 entry; the #ver label reads Beta 1.292. plus no maintenance PRs since Beta 1.291.

## Beta 1.291 — 2026-11-24

Corner timing, second pass: the route dropdown's bottom corners now stay square for the whole 335ms close, then round over 280ms on a spring curve once the card is gone, settling at the full 14px. Beta 1.289 held the corners square for 200ms and rounded them over the last 135ms of the close; on the phone that rounding still showed while the card stood, so it read as too quick. Andrew picked the replacement from interactive samples (option C, polished): the seam stays square while the card is up, the card leaves, and only then do the corners round, the spring's slight overshoot blooming just past 14px before it settles. Nothing else moves: the opening is unchanged (420ms, --ease-open, the fluid seam), the card's own close is unchanged, and no press animation was added - the .97 dip stays what it always was, the tap-time press. The change is one transition spec on the pane rows' shared rule in parts/head.html. drive222 now observes the new contract: sampled radii stay square through the whole close, the round is witnessed only after the card has gone, and the corners are read settled at 14px.

Evidence: drive222 17/17 on the fixed tree (hold: 25 samples across the close, max radius 0; the closed rest reads exactly 14px), with mutation receipts corner-timing-v2-drive222 and corner-timing-v2-drive222-r2 (the 1.289 timing restored fails the extended hold and the post-close round-over, observed twice; r2 re-issued for the gate-strengthened drive, which also convicts a 310ms early start the first predicates passed); the full proof suite and the vendored registry counts are recorded in the round RECORD.

Rollback: a revert PR through the gate that restores the Beta 1.290 behaviour under a new version, Beta 1.292 - the label goes up, never back, so every phone that took 1.291 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.291 entry; the #ver label reads Beta 1.291. plus no maintenance PRs since Beta 1.290.

## Beta 1.290 — 2026-11-24

Route street names no longer flash while a route loads. On Andrew's phone the names were perfect as the map arrived, blinked off for about a second while the basemap streamed, then came back: the app's own title layers were being hidden and rebuilt at the end of every flight by a placement guard, because a title placed mid-flight could keep a wrong side anchor. Each title's side is now worked out once, from the street geometry itself, before the route is drawn: a new pass in the map engine measures the open space on all four sides of every title and stores the winning side on the title, and the title layer reads that stored side instead of letting the renderer choose per frame. The flight-end cure is deleted whole - the guard, the name hold that froze the basemap's own labels during a flight, and the engine's re-place helper are gone, and a structural rule now stands in the engine and in the proofs: after the title layers are added, no code writes a title layer's visibility or opacity. Titles can still be dropped by the renderer's own collision pass in a crowded frame (measured on the real 5W pack at the settled fit view under heavy load: 30 of 34 titles stand, 4 culled) - that is the renderer's settled behaviour, not a blink: nothing hides and rebuilds them. Two ruled surroundings changes ride along: the flight now prefetches the destination's basemap tiles at its start (16 tiles at zoom 14 for 5W, measured), so the streets around the route are likelier to be drawn when it lands, and a zoom no longer cancels tile loads already in flight; the service worker's tile cache writes now land in the background instead of delaying each tile. Drafts: Codex ahead-drafts #9 (titles) and #10 (surroundings), taken over - the anchor pass was rebuilt per segment on the app's real street geometry after the draft's per-street form and its 2x factor were re-judged against measured clearances (factor 2 kept; per-segment voting's worst winning side clears 68m of open space against 46m for per-street).

Evidence: drive219 rewritten to the no-flash contract (23/23, three runs including the release tree): per-name title lanes across the load-in flight, a pan, a theme swap, a second route pick, an unstaged mid-flight pick, a 6x-throttled tour and an instant fit, plus the structural counts (the title source is never torn down; its identity never changes inside a route). proof-anchors (new, 21 checks) pins the anchor pass and the deletion set; ten mutation receipts issued this round, each RED observed twice. Full proof suite 90/90; the vendored registry 1477/1477.

Rollback: a revert PR through the gate that restores the Beta 1.289 behaviour under a new version, Beta 1.291 - the label goes up, never back, so every phone that took 1.290 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.290 entry; the #ver label reads Beta 1.290. plus no maintenance PRs since Beta 1.289.

## Beta 1.289 — 2026-11-24

Corner sync: the route dropdown's bottom corners now hold square for the first 200ms of the 335ms close, then round over the last 135ms, landing round exactly as the card leaves. Since Beta 1.273 the corners rounded on the same 335ms curve as the card's height, so they stood visibly round while the card was still tall; the close now reads as one motion - the seam stays square while the card is up, and the rounding happens at the end, in step with the landing. Opening is unchanged (420ms, --ease-open, the fluid seam). The change is one transition spec on the pane rows' shared rule in parts/head.html (Codex ahead-draft #1, taken over and re-fitted onto the sweep round's composed .routeRow/.crOnlineRow rule). drive222 now observes the timing instead of accepting any intermediate radius: sampled radii must stay square through the hold and pass through a mid-round value after it.

Evidence: drive222 17/17 on the fixed tree, with mutation receipt corner-fix-drive222 (the pre-fix 335ms timing fails exactly the new hold check, max radius 6.8px inside the hold window, observed twice); the full proof suite and the vendored registry counts are recorded in the round RECORD.

Rollback: a revert PR through the gate that restores the Beta 1.288 behaviour under a new version, Beta 1.290 - the label goes up, never back, so every phone that took 1.289 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.289 entry; the #ver label reads Beta 1.289. plus no maintenance PRs since Beta 1.288.

## Beta 1.288 — 2026-11-24

D-01: picking a city from the catalogue list no longer resets the route being built. The catalogue door (crPackPickCity) carried its own discard guard from Beta 1.147: it prompted and replaced the in-progress draft even on a FIRST pick, and on a replacement it reset the draft itself before the shared guard inside crPickCity (the D-08 guard, Beta 1.169) reset it a second time. The door now calls crPickCity directly, exactly as the typed search does: a first pick keeps the draft - its picked streets, its primary selections and its pending rows - exactly as it stands, and a replacement asks exactly once through the shared guard, resetting only on confirm. The fix is Codex ahead-draft #5, taken over and cross-checked against the original Carbon-era branch (carbon-sweep/sweep-20261115-171048-d-01), which carries the identical change; that branch is retired with this merge. Two stale cross-references ride their own commit: the D-08 comment in crPickCity and the manual door's H2 comment no longer describe the catalogue door as carrying a wrapper of its own, and the registry probe that pinned the 1.147 wrapper is re-pointed at the guard's real home in crPickCity (its old literal also matched the D-08 line, so the pin alone would have kept passing while its claim died). drive170 is re-premised to the decided behaviour and proves all three cases through real catalogue row clicks: a first pick preserves the draft whole with no prompt, a replacement raises exactly one prompt and resets nothing while it stands, and a replacement with nothing picked lands at once.

Evidence: drive170 15/15 on the fixed tree, with mutation receipt d01-drive170 (the restored 1.147 wrapper fails exactly the three D-01 checks, observed twice); the full proof suite 89/89; the vendored registry 1473/1473; censuses d01-catalogue-pick, d01-comment-cleanup and d01-release-1288.

Rollback: a revert PR through the gate that restores the Beta 1.287 behaviour under a new version, Beta 1.289 - the label goes up, never back, so every phone that took 1.288 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.288 entry; the #ver label reads Beta 1.288. plus no maintenance PRs since Beta 1.287.

## Beta 1.287 — 2026-11-24

Restore merges instead of replacing (issue #172, Codex ahead-draft taken over). Restoring a backup used to replace the phone's current data with the backup's; it now adds what the backup has that the phone lacks and leaves everything else exactly as it is: records in both stay as the phone has them, the backup never deletes and never overwrites, settings fill only where the phone has none, and routes deleted on this phone stay deleted in both backup formats. A backup that adds nothing says so and does not write or reload; a backup that adds data reports how many data fields and created routes it added. History entries from before run IDs existed import by their full stamped data, with exact duplicates skipped. The silent safety snapshot before a restore stays, and a restore that fails partway still rolls back and says so. Plus 3 maintenance PRs since Beta 1.286.

## Beta 1.286 — 2026-11-23

The sweep cluster: graded issues #177, #179 and the #180 checklist umbrella in one Beta. #177 (Codex ahead-draft, taken over): the Firebase manual deploy staged seven of the app's eleven root files - favicon.svg and the 16/32/1024 icons were never copied, so the mirror would have shipped without them; the staging list now carries all eleven (count 36), and because the hand-kept list is the defect class, a new workflow step validates the staged tree against every reference in the staged page and manifest and refuses the deploy naming anything missing (proven both ways locally: the old list fails naming exactly the four omissions). #179 (Muse-built): a suite-wide sweep of the proof corpus (1,195 pins attributed; the method first proven on the index case, proof-1271's delete-prompt pin, which matched in both loadRoute and askDeleteRoute) scoped every whole-file literal pin that could pass on the wrong function to its owning function - ten live proofs re-pinned, claims unchanged, each re-pin carrying a mutation receipt whose mutation breaks only the non-owning copy. Candidates inside the six retired proofs are recorded in the round's record and left as written: they no longer run, and editing them would falsify the round records the manifest keeps them as. #180's 35 checklist items were each re-verified against current main; the fixed ones: a full clean on a one- or two-street route now archives (the 3-street floor keeps stray taps out of history, and the finish confirm's warning now matches the rule); a street named 'constructor' can no longer crash a Streets row (four unguarded street-keyed reads now test Array.isArray, the house idiom); city search typing answers from the on-device gazetteer only - the public Nominatim service, whose policy prohibits client-side autocomplete, is asked only from an explicit Search online row and at most once per second (the street search went on-device in 1.234; the result-row builder is now shared by both renders); the Locate button stops wearing its recording face after a switch to a route with no live clean (the watch itself is device state and keeps running view-only); the pace figures' two intervals are labelled with one vocabulary (the detail cell reads STREETS DONE IN, matching its own explainer - "total" no longer names two different spans on one screen); polar day and polar night are distinguished in the theme's sun math (the missing sunrise/sunset pair used to read as day either way); the maskable icon's artwork is scaled inside the guaranteed safe-zone circle (it reached radius 270 of 204.8); the CSP is narrowed to the one library CSS file with jsDelivr dropped from img-src and connect-src, and its stale host comments rewritten by directive; the push preflight no longer executes branch-sourced helper modules (the build checker's whole import closure is now exempt from the prospective-tree overlay, as the checker itself already was); CI action pins move to the Node 24 runtimes and the offline end-to-end waits on a bounded readiness poll instead of a fixed sleep; the Firebase workflow takes its deploy confirmation through the environment instead of interpolating it into shell, and its generated hosting config gains framing and MIME-sniffing headers; the stale docs (coverage suggestions, retired-drive citations, the cache-name bump instruction, the missing Firebase path, a stale Codex bridge comment) are corrected. Already resolved by intervening rounds and answered with evidence on the issue: the assembly count, the full-battery rules, the shard weights, the smoke set, the PR drive-name interpolation. Answered as overstated with evidence: coverage's consumers, the selection pulse (Andrew's specced breathing effect, selection-gated), the animation callbacks, the live-CDN drives (the 2026-11-23 decision: log fetch failures first), the tier-machinery half of the PR-controls item. Three items spin out as their own queued rounds with evidence on the issue: the partial-pack migration census, GPS gap surfacing, and a warm-resume update check. Post-gate tidy under the new coding-discipline rules: the Search online row's five CSS rules, added as block-for-block twins of the route rows' rules, are composed into grouped selectors sharing the route rows' declarations (no behaviour change; the two proofs and one registry probe pinning those rules re-pointed to the grouped text, claims unchanged).

Evidence: the #179 mutation battery (ten mutations, each red on exactly its target check, green on restore); the icon proof's new safe-zone circle check (24 pass); the full proof suite and the pull-request battery run on the gate.

Rollback: a revert PR through the gate that restores the Beta 1.285 behaviour under a new version, Beta 1.287 - the label goes up, never back, so every phone that took 1.286 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.286 entry; the #ver label reads Beta 1.286. plus no maintenance PRs since Beta 1.285.

## Beta 1.285 — 2026-11-23

The offline cluster: graded issues #171 and #175 in one Beta, one commit per issue. Both are Codex ahead-drafts taken over under the standing work-ahead procedure (reviewed cold line by line, re-verified against current main, ported). #171: the service worker could serve a frozen old build on every offline or weak-signal launch, indefinitely. netFirst stored a fast navigation under the request's own URL, query string included, while the 2-second shortcut, the error fallback and the catch fallback all matched the shell with ignoreSearch - Cache.match returns the first insertion-order match, and a later canonical rewrite moves behind any scope?... entry, so the stale entry won forever; nothing ever pruned inside the shell cache. Now a shell navigation (the shell cache plus a navigate-mode request) writes BOTH canonical keys (scope, scope + 'index.html') on the fast path and on the background refresh, never stores under its own URL, and every fallback matches the exact scope key; the non-navigation lookups are unchanged. Activation prunes the poison left by pre-1.285 launches - narrowly, on the takeover's inventory evidence: the only entries that can ever poison a shell lookup are query-keyed variants of the two shell keys, so only those are deleted; the CORE library URLs and the entries netFirst stores under their own URLs (manifest, icons, launch images - grep-proven as the shell cache's only other residents) stay. The draft's broader keep-set prune was narrowed for exactly that reason, and a new assertion pins the narrowness. The test mock now honours real Cache semantics (insertion order, ignoreSearch matching, put-moves-to-end), which is what lets the suite reproduce the fault's A -> B(?share=1) -> C shape at all. #175: the browsing tile cache's batched FIFO trim deleted its oldest keys indiscriminately. Glyph ranges and sprites share snowroute-tiles-v1 with the tiles, and a cache hit never re-inserts an entry, so a glyph range fetched on the first map view stayed oldest and was evicted after about 3,000 newer entries - and in MapLibre a failed glyph fetch rejects the whole tile parse, blanking labelled tiles for an operator who never downloaded an offline pack (pack users were never exposed: the pack holds its own glyphs and mapFetch checks it first). The trim now counts and deletes only vector tiles (URL pathname ending .mvt); glyphs, sprites, style JSON and every other non-tile entry are exempt, and the every-25 batching and the wake seeding are unchanged. The classification risk is named where the next reader will see it (the bumpTileCount comment and docs/ARCHITECTURE.md, whose Offline section now states the tile-only cap): a provider or tile-format change must update the .mvt filter and re-verify it. F-03's flood fixtures take the realistic CARTO .mvt URL shape, the cap assertion's meaning untouched. The issue's optional install-time glyph precache stays out: install is all-or-nothing fatal, and adding fetches there needs its own failure-behaviour decision.

Evidence: the service-worker suite is 56/56 - seven new #171 assertions (the stale-key shape served on the offline, 503 and stalled-shortcut paths, the canonical-keys store, the activation prune and its narrowness) and four new #175 assertions (glyph and sprite survive a trim, tiles cap at exactly 3,000 in a mixed cache, the glyph still serves offline), every pre-existing assertion intact. Three mutation receipts ride the commits: offline171-shell-keys (the new suite against the pre-1.285 worker: exactly the five fault assertions red, 47 green), offline171-narrow-prune (against the draft's broad keep-set prune: both activation assertions red, the residents deleted), offline175-tile-trim (against the pre-fix worker: exactly the three glyph/sprite assertions red, the cap assertions green - the cap existed, it counted the wrong entries). A machinery-exempt census covers the two worker commits (no parts/ surface) and the release census (offline-release-1285) covers this editorial. The eviction probe beta-perf-evict-batch was re-pinned to the tile-only filter line its fix replaced, and three new fix-checks probes pin the shell keys, the narrow prune and the tile-only trim. The full battery runs on the pull-request gate; local drives do not launch on this rig (the standing Chrome/WebGL limitation), and the worker's behaviour is covered end to end by drive117's upgrade lifecycle and the offline e2e suite in CI.

Rollback: a revert PR through the gate that restores the Beta 1.284 behaviour under a new version, Beta 1.286 - the label goes up, never back, so every phone that took 1.285 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.285 entry; the #ver label reads Beta 1.285. plus no maintenance PRs since Beta 1.284.

## Beta 1.284 — 2026-11-23

The marking cluster: graded issues #170, #174 and #169 in one Beta, one commit per issue. #170 and #174 are Codex ahead-drafts taken over under the standing work-ahead procedure (reviewed cold line by line, re-verified against current main, ported); #169 is Muse-built. #170: the double-tap guard (tapGuard, parts/app1.js) read the wall clock when the tap's handler ran, so a second tap queued behind a long first handler was judged by the handler's finish time instead of its own and passed the guard, toggling the mark back off. The guard now takes the click event at all 24 call sites across app1-app5 and judges by the event's own timeStamp, with no clock fallback; a stored stamp of 0 counts (the stored check is !== undefined). Proofs proof-1255 and proof-1271 were re-pointed at the event-taking listener strings with their claims unchanged, and a new proof (proof-tapguard) pins the guard's semantics: judged on event time across a 5-second handler gap, timeStamp 0 counts, a missing timestamp never blocks, and every call site passes its event. #174: the saved-clean delete (parts/app3.js) armed on the first tap and deleted on the second with no minimum delay, so one accidental double-tap destroyed a saved clean. The confirm now requires a named minimum arm, CLEAN_DEL_MIN_ARM_MS = 700, judged on the taps' own event timestamps (the #170 clock): a confirm inside the window returns with zero side effects and the arm stays up; a missing or NaN timestamp can never delete; the arm timestamp is cleared everywhere the arm itself is (openClean, the disarm timeout, showPaceMain, RUN.switchReset). The delete was deliberately NOT migrated onto the shared confirm surface - that visible change is a separate decision. A new drive (drive223) walks the refusal and the deletion; drives 88, 89, 187 and 192 had their confirm taps moved past the new minimum, test-side only, claims unchanged. #169: every mark rebuilt the whole map because the rebuild path itself was quadratic - mergeStrands rescanned every ordered pair of slices on every pass, and each street's paint slices were rebuilt from its pieces on every mark. The winner scan is now indexed by slice end (candidate pairs come from start/end coordinate maps; joinInfo and the winner rule are verbatim, candidates are tried in the original scan order, and the scan still decides a pass as soon as a score-2 pair stands), and each street's centre/band/fill slices are cached on that street's own pieces vector and rebuilt only when the street's marks change - the cache hands out fresh objects per rebuild, so the merges may mutate what they are given, and the edge runs stay uncached because their ends reach into other streets. The output is unchanged: an equivalence harness ran the pre-fix and fixed engines over 729 board states in sequence on the shipped Route 5W pack (empty, full, per-side, every single piece both ways, seeded random boards, the selection states) and the canonical bytes of all nine engine sources are identical after each step of the change. The speed is the point: on a synthetic 102-street host the median single-mark sync fell from about 7.3 seconds to about 0.15 seconds on the round's rig (proof-sync-perf pins a 1500 ms bound; it measured the pre-fix engine at 11.8 seconds under load and the fixed engine at about 71 ms). The junctionPairs presence cache considered as a third step was measured and NOT taken - after the first two steps it is about 30 percent of the remaining time, not the dominant term; the merge and post-pass bucket is larger and is recorded as the next target in the round record.

Evidence: proofs green across the suite (proof-tapguard and proof-sync-perf new; proof-1255 and proof-1271 re-pinned with claims unchanged); five mutation receipts ride the commits (the two re-pinned proofs observed red on the pre-fix tree and green on the fixed tree; drive223's delete legs and drives 88/89/187/192's delete legs observed red with the delete neutered; proof-sync-perf's bound observed red on the pre-fix engine), and a sibling census rides each commit (marking-170-tapguard, marking-174-arm-minimum, marking-169-incremental-rebuild, marking-release-1284). Two fix-checks probes were re-pinned in the same round (the toast gate wrapper to the guard's new signature, the download-delete probe to its event-taking listener), and three new probes pin this round's fixes. Local drives run on this rig; the cloud gate arbitrates the full battery.

Rollback: a revert PR through the gate that restores the Beta 1.283 behaviour under a new version, Beta 1.285 - the label goes up, never back, so every phone that took 1.284 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.284 entry; the #ver label reads Beta 1.284. plus no maintenance PRs since Beta 1.283.

## Beta 1.283 — 2026-11-23

Architecture programme #11 (run-aware topology), the last architecture step, four stages in one Beta, one commit per stage, with no behaviour change anywhere. The route's connected structure - which stretches meet where, and which of the three kinds each run end is - was re-derived by its consumers in five places; it has one owner now: TOPO, in engine.js, seated by the geometry build. Stage 1: the run structure - TOPO holds each street's runs; the membership that survived the stitch only as GEO's per-street gap set, re-derived inline at 25 sites (the segment-real test, the run-start test, the junction interior spans, the direction windows), is read from the owner, and GEO no longer carries the set. Stage 2: the shared-vertex index - the map of which streets share which vertex was built three times (the junction table's local map, junctionPairs' per-call rebuild, the memoized sharedVertexMap) and is TOPO's now, accumulated once in build order; the junction table and the corner pairs derive from it. Stage 3: every run end is classified once at the build - junction when another street shares the end vertex, feather carrying its matched end record, else a plain end - and the feather split (boundarySplit) reads the classification instead of matching records per slice end and re-checking the vertex map as a defence; on the shipped Route 5W the classification census is the ground truth exactly, 68 run ends = 53 junctions + 15 feathers + 0 plain, every pack record claimed exactly once. Stage 4: the pack-build side gets the same treatment - the junction test computeBoundaryEnds and computeDeadEnds each carried verbatim is the one shared helper endsJunction in create-packs.js. The owners already landed (HIST, BOARD, PERSIST, RUNDIST, RUN, CLEAN, NOTEEDIT, RESTORE/ENVELOPE, the create-route owners, PAINT, LAYERS) are untouched: topology feeds them; it does not re-own their jobs. Graded issue #169 (every mark rebuilds the whole map) is NOT changed by this step: marks still rebuild the paint families on a signature change, and TOPO builds once per geometry build, never per mark; #169's incremental-rebuild fix remains its own queued work.

Evidence: proofs 87/87 - three new (proof-topo-ranges pins the owner's run structure and grades its four predicates against the run starts implied by GEO's cuts at every vertex and segment of the shipped route; proof-topo-vertices pins the shared-vertex index equal to an independent derivation - keys, entries and order - and the junction table derived from it equal in contents and order; proof-topo-ends pins the run-end census against the ground truth and grades boundarySplit's split decision, join and fade length over every cut of every street), proof-1267 extended with the shared-helper check, and the paint-model and pr23 proofs re-pointed to the owner with their claims unchanged. The pack-build equivalence is byte-exact: the derive computation (computeBoundaryEnds + computeDeadEnds over the shipped pack and the Vaughan library, derive-pack-ends' own inputs) produces identical output before and after stage 4, equal to the shipped pack's ends field. Six mutation receipts ride the stages (the segReal negation dropped; the vertex index's entry order reversed; the classification's junction test removed; the PAINT band continuation inverted, re-run on the restructured fixture; the crossing scan reverted to the retired gap set; the dead-end computation's junction test restored to its verbatim loop - each observed failing against its named check, each reverted byte-exact), and a sibling census rides each stage (arch11-stage1-1283, arch11-stage2-1283, arch11-stage3-1283, arch11-stage4-1283, arch11-release-1283-r2). Seven fix-checks probes pin the owner under fix:arch11-topo-1283, and six probes orphaned by the code motion were re-pinned in the same round. Local drives cannot launch on this rig (the standing Chrome/WebGL limitation); the cloud gate arbitrates the full drive battery.

Rollback: a revert PR through the gate that restores the Beta 1.282 behaviour under a new version, Beta 1.284 - the label goes up, never back, so every phone that took 1.283 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.283 entry; the #ver label reads Beta 1.283. plus no maintenance PRs since Beta 1.282.

## Beta 1.282 — 2026-11-23

Architecture programme Section 2 (the live map, #12 and #13), two steps in one Beta, one commit per step, with no behaviour change anywhere. #12: the paint model gets its single owner - PAINT, in engine.js, owns the piece classification (band vs colour family), the end-clip decision under both rules (the per-side-paint band rule and the centre-family rule), the fill family's continuation test, and the merged strand set. Through 1.281 buildFamilies and selectedGeom each computed the classification and the clip inline, fillSlicePts carried a third continuation predicate, the board's merged strands reached buildSelFill through the LASTCHAINS module global, and buildSelFill's boundary-end fades reached their three assembly sites through the SEL_FILL_FADES module global (the Beta 1.259 side-channel). Both side-channels are retired: buildFamilies publishes its strands on the model, and buildSelFill returns { fill, fades } the way buildSelC returns its fades, with rebuildData, init and syncSel consuming the return. #13: the engine's layer ids get their single catalogue - LAYERS, in engine.js, holds the paint (20), poi (3), title (4) and glow (10) groups written once in stack order, with the text list (the titles plus the route POI text) and the full stack (37) derived from the groups; the title and glow groups keep the exact expressions that always built them. Every consumer reads the catalogue: addStack's zoom-range line, rePlaceTitles, setFont and syncTheme in the engine, app2's nameLayerIds and app5's title guard through GLP.layers, and create mode's CR_ROUTE_LAYERS is the catalogue's stack itself. The street-name label-flicker question stays closed (decision C) - this step is the catalogue, not label timing. The ride-alongs #24 (semantic roles) and #26 (chrome geometry) were adjudicated at survey and do NOT fold: their surfaces are parts/head.html and parts/brand-snow.js, which this round does not touch; they ride with the next round that touches those files.

Evidence: proofs 84/84 - one new (proof-paint-model pins the model's ownership shape and runs its classification, clip and continuation decisions against a fixture board); proof-1264 re-shaped with its claim unchanged (the hide list and the stack must agree in both directions - it now evaluates the catalogue out of engine.js instead of parsing create-pick's retired literal); proof-1263's backdrop check and proof-1270's title-guard check re-pointed to the catalogue reads, claims unchanged. Focused drives green on each step tree (130, 131, 186, 190, 193, 214, 216, 217, 218, 219 across the steps; drive216 and drive193 each failed once in a back-to-back local batch on the step-2 tree and passed clean on the permitted rerun - recorded in the round record, the gate arbitrates). Four mutation receipts ride the steps (the PAINT band continuation inverted; a catalogue paint id dropped; the catalogue titles cut to three tiers; the app5 guard pointed at the wrong catalogue group - each observed failing against its named check, each reverted byte-exact), the step-1 receipt refreshed on the post-#13 tree, and a sibling census rides each step (section2-arch12-1282, section2-arch13-1282, section2-release-1282). Four fix-checks probes orphaned by the code motion were re-pinned to the catalogue's spans in the same round, five new probes pin the model and the catalogue, and one stale probe from the testing rollout (the tier-drives timeout, whose job the rollout renamed) was re-pinned to the browser-tests job carrying the same 45-minute cap. Premise-lint flags the four streetnamespt literals as removed from parts/: adjudicated not an expiry - the drives assert the ids against the live map, where they still exist (built by addStack's tier loop, named by the catalogue's identical expression), and the flagged drives pass on the final tree.

Rollback: a revert PR through the gate that restores the Beta 1.281 behaviour under a new version, Beta 1.283 - the label goes up, never back, so every phone that took 1.282 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.282 entry; the #ver label reads Beta 1.282. plus no maintenance PRs since Beta 1.281.

## Beta 1.281 — 2026-11-23

Architecture programme Section 1 (the route-builder stack, #14-#19), six steps in one Beta, one commit per step: the create flow's insides each gain their single owner, with no behaviour change anywhere. #14 and #15: the draft gets its mutation owner - DRAFT in create-pick.js holds the draft's mutation ritual and its sector trims (the trimOf/hasTrim/snapshotTrim/chosenSet/setChosen/dropTrim/restoreTrim methods), and the mutation entry points and the sector session's snapshot/restore route through it, bodies verbatim. #16: the preparation lifecycle's entry bundle (the state record to 'preparing', the previous failure and its grid/box provenance cleared, the outstanding offer answered) is owned by crPrepBegin beside the prep state record in create-fetch.js; the three preparation entries (crCityPrepare, crGridResume, crStartPrep) call it, keeping their own generation bump and, for the fallback, its anchor assignment. #17: the coverage record's mutations are owned in create-citydata.js - crCovFold lands already-validated ways and one answered box (no reindex, no search refresh), crCovReindex rebuilds the name index, and crCovMerge composes them for a single answered extract; the cache restore folds per cell through crCovFold under the standing once-only reindex discipline (Beta 1.254, A-02), and the point normalisation the two cleaners each spelled out (crIndexWays on fetched geometry, crCleanPts on stored pairs) is one body, crCleanPtPush, with each cleaner keeping its own admission and survival rules. #18: the two watched downloads share one response consumption (crReadBodyText in create-fetch.js: the streaming read, chunk accumulation, whole-body decode, and the reader-less fallback report), with each caller's policies preserved through a per-chunk hook - the service fetch keeps its byte cap, session verdicts, cap timer and instance loop (proof-1246's timer seats untouched), and the pack download keeps its two silence windows, its stall tag and its controller registry. #19: the city search's close (sequence bump, abort and handle drop, debounce clear) is owned by crResetCitySearch at its four seats (the pane open, the input event, the pane's Back, the short-query return), mirroring the street search's crResetSearch from Beta 1.243; the documented seq-only catch asymmetry at exitCreate is preserved by design.

Evidence: proofs 83/83 - four new this round (proof-prep-begin-owner, proof-cov-owner, proof-response-consumption, proof-city-search-owner) pin each owner, including the preparation bundle's offer-clearing effect no drive observes; the standing What's New roll re-pointed 23 bullet-pinning proofs; proofs whose subjects moved were re-pointed with their claims unchanged (proof-1254's A-02 check extended into the fold body, proof-1249's streaming seats, the four sector-owner proofs of step #15, and the d-01 pack harness rolled to supply the real shared consumption). Per-step focused drives green on each step tree (151, 153, 154, 155, 164, 165, 173, 174, 181, 183, 185, 205, 206, 208, 214, 215, 217, 218, 220 across the steps; drive156's sector-bar frame checks and drive166's engine-readiness check fail identically on the pristine 1.280 tree in this sandbox - frame starvation and the local basemap feed - adjudicated environmental in the round record, the gate arbitrates). Eleven mutation receipts ride the step commits (each mutation observed failing twice against its named check, each reverted byte-exact), and a sibling census rides each step (section1-arch14-1281 through section1-arch19-1281). The build was interrupted once by an external tree reset after step #14; step #15 was re-applied from the round's checkpoints and re-verified in full before the stack continued (round record).

Rollback: a revert PR through the gate that restores the Beta 1.280 behaviour under a new version, Beta 1.282 - the label goes up, never back, so every phone that took 1.281 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.281 entry; the #ver label reads Beta 1.281. plus no maintenance PRs since Beta 1.280.

## Beta 1.280 — 2026-11-23

Architecture programme #8 and #9, one round, one file: the restore gets its planner and coordinator, and the backup envelope gets its owner. Through 1.279 restoreBackup was one flow in app4 - validation, legacy adaptation, the flat entries list with its repair passes, the IndexedDB phase, two rollback implementations, fencing and the UI outcomes in a single function - and backupObj and recoveryObj each assembled the v2 backup envelope on their own, sharing only the carried-snapshot helper. They are two owners now. ENVELOPE assembles the one envelope under two explicit source policies: strict (the backup export - storage-sourced reads, RAW, and any failed read refuses the export whole) and recovery (the recovery export - the live memory state, storage best-effort, its disclosure riding the file), with backupObj and recoveryObj kept as the doorways. RESTORE holds the restore's two halves: the planner (validation, the legacy v1 adaptation, the entries list and its repair passes - the session-marker rules, the trail window, the derived side-marks, the finish-cleanup discharge entries - the created-route definitions with their strict store priors, the unknown-name count and the rollback scope), which writes nothing, and the coordinator (the fence, the safekeeping snapshot, the IndexedDB phase, the verified write loop, both rollbacks, the commit and the report), with restoreBackup kept as the doorway. One timing property of the one-flow restore is contract and is preserved exactly: it suspended only at the created-route store reads, so a backup carrying no created routes planned and executed synchronously, outcome toast included, inside the caller's own tick - the planner therefore returns the plan itself when no store read is needed and a promise for it only when one is, and the doorway adds no suspension of its own (the restore drives read that toast synchronously; the first split broke it and drives 136/145 caught it before the gate). The planner also gains the grafted fast malformed-input coverage (proof-1272: 28 refused shapes at the planning boundary, proven in a context holding no write primitive at all). No behaviour changes: same validation outcomes in the same words, same repaired entries, same writes in the same order, same rollback behaviour, same fencing, same backup file bytes for the same state. Graded issue #172 (a confirmation or undo for restore) is untouched and still queued after the programme; the split leaves it a natural home - a confirmation is a planner-to-coordinator gate, and an undo would reuse the coordinator's existing scope snapshot.

Evidence: proofs 79/79 (the standing What's New roll re-pointed 23 bullet-pinning proofs; proof-1250 re-pointed to the envelope owner; proof-1272 new). Focused drives green on the final tree: 83 (17/17), 86 (18/18), 116 (11/11), 118 (28/28), 121 (17/17), 136 (24/24), 145 (63/63), 146 (26/26), 149 (21/21), 150 (37/37), 154 (22/22), 163 (15/15), 169 (43/43), 171 (15/15), 176 (4/4), 177 (7/7), 183 (11/11), 184 (10/10), 186 (13/13), 187 (19/19), 188 (15/15), 190 (20/20), 194 (39/39), 195 (15/15), 209 (5/5), 221 (9/9). drive125's two place-label checks (P3/P3b) fail locally on the pristine 1.279 tree too - worse there, its map-boot check fails as well - because the local basemap feed is unreliable on this VM; adjudicated environmental, the gate arbitrates. drive118 failed identically on both trees under batch load and passes on the final tree. Mutation receipts this round: the recovery policy writing the bare history view instead of the repository merge (proof-1250), the planner's field string-shape check neutered (proof-1272), a bare restoring write planted in the coordinator (selftest-foreign-writes) - each observed failing twice, each reverted byte-exact. The foreign-write census regenerates with exactly one re-key (the safekeeping snapshot site moves from restoreBackup to the coordinator), 21 expressions as before. The sibling census and the receipts ride this push.

Rollback: a revert PR through the gate that restores the Beta 1.279 behaviour under a new version, Beta 1.281 - the label goes up, never back, so every phone that took 1.280 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.280 entry; the #ver label reads Beta 1.280. plus no maintenance PRs since Beta 1.279.

## Beta 1.279 — 2026-11-23

Architecture programme #7: the note-editing session gets its owner. Through 1.278 the Streets list's inline note editor kept its session loose in app2: three bindings (the street whose editor is open, the street whose editor is actually in the DOM - the draft's owner - and the debounced save timer) plus the sheet-raise flag, with every session act spelled out inside the renderer - renderStreets captured the draft off the live DOM, ran the street-switch flush and the same-street rebuild flush inline, and built the editor with its three save acts (the 400 ms debounced autosave, the blur save, the Save button) written out per handler; collapseNoteEditor finalised by clearing the open flag and letting the renderer's flush catch the pending save; the route-switch reset cleared the three bindings by hand. They are one object now: NOTEEDIT, in app2, holding the session state and every session act - capture (the draft and its owner, read off the DOM at render start), flushSwitch (the street-switch finalization against the old editor's own street, with the A-01 toast contract: a failed finalization whose episode warning was already spent is owed the plain 'Not saved' toast), flushRebuild (the same-street rebuild finalization, returning setNoteText's .ok - the CG-112-01 read, never the truthy outcome object), scheduleSave and saveNow (the debounced and immediate saves, ending in the same hint words), toggle/close/collapse (the open-state acts; collapseNoteEditor keeps its name and renders only when a session was open), reset (the route-switch reset), takeDraft (the editor seed: the draft scoped to its own street, or the stored text) and detach. One quirk is preserved on purpose: the street-switch flush clears the timer without zeroing it, exactly as the loose code did - the rebuild flush and the reset own the zeroing. The doorway functions (renderStreets, collapseNoteEditor, resetStreetsSession, syncNoteSheetRaise) keep their names and signatures. The note data functions (noteTextOf, setNoteText) stay in app3 - they are the storage surface, not the session - and the selection panel's note modal is a different surface, untouched. The four loose globals retire; the battery's page-context probes (drives 88, 135, 140, 188, 192) read and assign the owner's openFor handle now, the PERSIST precedent. No behaviour changes: same draft scoping, same flush order and toast contract, same 400 ms debounce, same hint words, same storage keys, same write order, same outcomes.

Evidence: proofs 78/78 (the standing What's New roll re-pointed 23 bullet-pinning proofs). Focused drives green: 88 (16/16, the editor open/save family), 140 (6/6, the draft-scoping battery), 188 (15/15, the A-01 flush surfaces), 135 (43/43, the keyboard/editor session), 86 (18/18, the session family), 192 (the note-editor sections pass in every local run - S10/S11/S12 and the sheet-raise KB1 among them; its local sheet-detent gesture checks flake on this VM on the pristine tree too - adjudicated environmental and recorded in the known-failures record, the gate arbitrates). The two checks that lift the session's lines (selftest-round112's CG-112-01 composition, proof-1233's hint-site count) extract and count the owner's lines now and each carries a fresh mutation receipt from this round: the rebuild flush returning the outcome object instead of its .ok, and the period form of the failure line in saveNow - each observed failing, each reverted byte-exact. The sibling census and the receipts ride this push.

Rollback: a revert PR through the gate that restores the Beta 1.278 behaviour under a new version, Beta 1.280 - the label goes up, never back, so every phone that took 1.279 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.279 entry; the #ver label reads Beta 1.279. plus no maintenance PRs since Beta 1.278.

## Beta 1.278 — 2026-11-23

Architecture programme #6: the archived cleans get their domain model. Through 1.277 everything a saved clean MEASURES was loose in app3's pace section: the street count, the covered side-metres, the duration span, the per-road-km pace and the reference selection were separate functions any caller combined for itself, and the two renderers (the Pace sheet, the clean detail) re-derived the rest inline - the total-elapsed interval, its pace rate, the mark-order street walk with its spans and gaps, the noted-but-not-cleaned group. They are one object now: CLEAN, in app3, holding every measure of an archived entry (count, the stamp-evidence probe, work, duration, per-km pace, the reference rate, the reference selection) and the two projections the renderers consume - summary (the Pace sheet's one read of an entry: its reference banner, last-clean cells and saved-clean rows) and detail (the clean detail's whole derivation: header measures, total-elapsed interval, the streets in mark order with completion moments, stamp spans and previous-completion gaps, the noted-only group). The state stays where it lives - the entries are app1's history binding, owned by the HIST repository since architecture #2; CLEAN reads them and holds nothing. The measures are the old helpers' bodies, moved, not reinterpreted, and equivalence is proven, not asserted: the shipped owner and the 1.277 helpers agree on 169 checks over a branch-covering corpus of archived entries (stored figures verbatim, measured vs unmeasured zeros, partial sides maps, null timestamps, foreign keys, skewed imports). Two pace rates stand apart on purpose: the reference rate (the run's recorded start to its Finish tap) and the detail's pace rate (the window opening at the duration's start, which falls back to the first completion stamp) - the same work over a different window is a different figure, and the model names them apart. The doorway functions (refRun, cleanCount, cleanWorkM, histDur, cleanPaceKm, cleanNoteLines) keep their names and signatures - the test battery resolves them by name - and delegate; snapHasStamps retires as a global (its only readers were the work measure, now the owner's own probe, and one proof, which extracts the owner now). No behaviour changes: same numbers on every surface, same storage keys, same write order (the projections are pure reads), same outcomes. app4's export report keeps its raw as-stored reading of the archive - a different contract from the route-filtered projections, recorded in the round record. The foreign-write census is unchanged (21 expressions) and passing.

Evidence: proofs 78/78 (the standing What's New roll re-pointed 23 bullet-pinning proofs). Equivalence harness 169/169 against the 1.277 helpers. Focused drives green: 186 (the archived work figures - verbatim, legacy, RP-05/06/09), 187 (the finish archive figures), 188 (the one-count and reference rules, B-06/B-07), 192 (the detail figures pass in every run; its local sheet-detent gesture checks flake on this VM on the pristine 1.277 tree too - adjudicated environmental and recorded in the known-failures record, the gate arbitrates), 195 (the counter/archive family), 114 and 126 (the pace surfaces). The four extraction checks that lift these functions from app3 (the judging fixtures, the PR-23 fixtures, the refRun mutation proof, the B-02 denylist proof) extract the owner now and each carries a fresh mutation receipt from this round: the reference comparison flipped, the stamp gate removed, the per-street fallback zeroed - each observed failing, each reverted byte-exact. The sibling census and the receipts ride this push.

Rollback: a revert PR through the gate that restores the Beta 1.277 behaviour under a new version, Beta 1.279 - the label goes up, never back, so every phone that took 1.278 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.278 entry; the #ver label reads Beta 1.278. plus no maintenance PRs since Beta 1.277.

## Beta 1.277 — 2026-11-23

Architecture programme #5: the run transitions get their owner - and the round records plainly that the candidate's other half no longer exists. THE SUGGESTION HALF IS MOOT: the programme (written 2026-11-21) charged this round with the suggestion protocol as well, but Beta 1.271 removed the suggestion offer outright - showSuggest, the suggestion queue and the banner handlers are gone from the tree, and coverFix only accumulates coverage now - so there is no protocol left to own, and this round resurrects none of it. THE TRANSITIONS: the four run transitions each spelled their own reset ritual by hand - Start captured the pre-Start snapshot, stamped the run and opened the distance counter inline; Cancel and Finish each repeated the same teardown (the cancel snapshot's delete, its flag clean, the counter's end, the run identity zero) in their own order beside their own extras; the route switch kept a fourth, state-only reset of the same session. They are one object now: RUN, in app3, holding the transition acts as methods - begin (Start's identity half: the board capture, the run stamp, the counter's open), end (the Finish/Cancel teardown: snapshot delete, flag clean, counter end, identity zero - each caller keeps its own extras in their old positions, Finish still clearing the trail window right after, Cancel still arming the trail/session retries right after), and switchReset (the switch's state-only reset whole: the counter's state zero with its record left in the outgoing slot, the snapshot dropped, the history panel and the note editor closed). The state itself stays where it lives - runStart is app1's binding, runSnap is app3's - the owner holds the acts, in the PERSIST/RUNDIST pattern. The four doorway functions (startClean, cancelStart, finishRun, resetNotesHistorySession) keep their names and signatures - the test battery calls them by name. No behaviour changes: same storage keys, same write order, same outcomes on Start, on Cancel's three snapshot paths, on Finish's commit and no-run paths, and on route switch. The foreign-write census regenerates 22 to 21 expressions - the three caller-side runStart writes (startClean, cancelStart, finishRun) become the owner's two (begin, end) - with the member, storage and IDB totals unchanged.

Evidence: proofs 78/78 (the standing What's New roll re-pointed 23 bullet-pinning proofs). Focused drives green: 133 (20/20, the cancel and snapshot family), 142 (6/6 - its T1b source pin re-derived to the owner's teardown line and mutation-proven: the snapshot delete dropped from RUN.end fails it, the byte-exact revert restores it), 146 (26/26, the Start toast chain), 149 (21/21, the route switch), 184 (10/10, the flush and switch gate), 187 (19/19) and 195 (15/15, the counter family the teardown ends). The sibling census and the mutation receipts for the changed check files ride this push.

Rollback: a revert PR through the gate that restores the Beta 1.276 behaviour under a new version, Beta 1.278 - the label goes up, never back, so every phone that took 1.277 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.277 entry; the #ver label reads Beta 1.277. plus no maintenance PRs since Beta 1.276.

## Beta 1.276 — 2026-11-23

Architecture programme #4: the run-distance counter gets its owner. Everything about a clean's distance - the banked record, its mirror copy, the two write ledgers, adoption after a reload or a switch back, the segment rule each fix is measured by - lived in app3 as three loose bindings and four loose functions (persistRunDist, bankRunDistMirror, adoptRunDist, resetRunDist) whose adoption and banking obligations sat with the callers: acceptFix adopted before it measured, buildSnap adopted before it read, the persistence scheduler's forced flush adopted before it banked, Start opened the counter inline, and Cancel/Finish tore it down as a three-line ritual repeated at each site, with the route switch keeping a fourth, state-only reset. They are one object now: RUNDIST, in app3, holding the record and both ledgers as its own state, with the lifecycle as its methods (begin, record, distance, bank, flushMirror, adopt, reset, end) and the adoption obligation moved inside - every read and write path adopts first, so no caller can bank or archive an un-adopted counter. The persistence scheduler's two doorways survive as one-line delegations (persistRunDist, bankRunDistMirror) because its flush table resolves them by name; adoptRunDist and resetRunDist retire as globals, their acts now RUNDIST.adopt and RUNDIST.reset (end is reset plus the two storage deletes, and the route switch's reset stays state-only - its stored record is left in the outgoing slot for lazy re-adoption). The trail append and its window eviction stay in acceptFix - the trail is app1's binding under its own retention rule; the counter's half of the record is RUNDIST.record. No behaviour changes: same storage keys, same write order, same reconciliation (every recovery candidate a lower bound, max() reconciles, the endpoint a segment anchor and never a trail point), same outcomes on every path.

Evidence: proofs 78/78 (the standing What's New roll re-pointed 23 bullet-pinning proofs). Focused drives green: 184 (10/10, the backup round-trip and its flush gate), 187 (19/19, the counter's window-honesty and adoption families, its reads and writes migrated to the owner), 195 (15/15, the bank, mirror and recovery family), 200 (29/29, the recorded-data invariant - trail, banked distance and coverage identical with the snap on and off; run directly, as the local runner's 300 s cap sits under this drive's local runtime on this machine and the cloud gate is its deciding run), and the GPS-package selftest (20/20) now instantiates the shipped RUNDIST itself over its stub state, so the verbatim acceptFix block is proven through the owner it now calls. drive184 failed once locally on a transient page exception and passed twice after, direct and through the runner. The sibling census and the mutation receipts for the changed check files ride this push.

Rollback: a revert PR through the gate that restores the Beta 1.275 behaviour under a new version, Beta 1.277 - the label goes up, never back, so every phone that took 1.276 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.276 entry; the #ver label reads Beta 1.276. plus no maintenance PRs since Beta 1.275.

## Beta 1.275 — 2026-11-22

Architecture programme #3: persistence scheduling gets its owner. Everything about WHEN buffered state reaches storage - the seven dirty flags (trail, sessions, snapshot, start, coverage, primary, fix log), the three throttle windows (trail 45 s, coverage 15 s, fix log 45 s), the restore write fence, and the flush walk itself - lived scattered across app1 as loose bindings and a hand-scheduled flushAux that discovered its app3 writers (the fix log, the snapshot, the run-distance bank and its mirror) through a typeof probe per line, while saveAll re-read the restore fence on its own. They are one object now: PERSIST, in app1, holding the flags, the windows and the fence as its own state, with the flush as a step table in the old order exactly (coverage, trail, sessions, fix log, start, snapshot, the forced run-distance bank, its mirror, the primary retry) and the four probes collapsed into the table's one named late-writer resolution. The fence has one owner: PERSIST.flush refuses under it and saveAll consults the same PERSIST.fenced() for its fenced outcome; the restore flow raises and lowers it through fenceUp/fenceDown instead of writing app1's binding, and the trail-clear's window stamp goes through noteWrite. The Phase 3 doorway (markDirty / markClean / writePending) keeps its signatures and now delegates to the owner; saveStart and saveAll route their own flag touches through it too. flushAux survives as a one-line delegation - it is a published handle the test drives call in page context - while the app's own callers (the cancel path, the per-fix flush, the backup build, the route switch) call PERSIST.flush by name. No write changes: same keys, same order, same throttles, same gates, same outcomes.

Evidence: proofs 78/78 (the standing What's New roll re-pointed 23 bullet-pinning proofs). The foreign-writes census regenerates 26 to 22 expressions, the delta exactly the four retired app4 writes (restoreBackup's two fence writes, restoreFenceDown's one, clearTrailAll's window stamp); the census selftest now pins those sites as retired, and its member/storage/IDB counts are unchanged (31/49/2) with the write-ban holding. Focused drives green: 83 (17/17, restore), 86 (8/8, trail clear), 133 (49/49, trail retry), 136 (27/27, primary retry), 145 (51/51, backup flush and refusal), 169 (50/50, the fence window, its flag reads migrated to PERSIST.fenced), 194 (33/33, fix log), 195 (27/27, run-distance bank and mirror). The drives that read the flags directly (83, 86, 133, 136, 145) now read them through the doorway - the checks keep their meaning against the owner's state. The first cloud gate earned its keep twice over: the GPS-package selftest's stub still spoke the old flushAux name to the verbatim acceptFix block it evals (ReferenceError in CI; the stub now mirrors the PERSIST doorway), and Codex's review caught a real regression the local pass had missed - saveAll's failure branch had lost its primary-retry arm in a mutation-battery revert, so a failed save reported a retry nothing would run; the arm is restored, drive136 re-verified on the fixed tree along with the whole focused set, and the registry's primary-retry probe now pins the arm line itself.

Rollback: a revert PR through the gate that restores the Beta 1.274 behaviour under a new version, Beta 1.276 - the label goes up, never back, so every phone that took 1.275 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.275 entry; the #ver label reads Beta 1.275. plus no maintenance PRs since Beta 1.274.

## Beta 1.274 — 2026-11-22

Architecture programme #1, the second step of the combined queue: the BOARD module gains its marking operations, and the census gains teeth. THE OPERATIONS: BOARD.setSide / completeStreet / clearStreet (app1) now hold the piece/street mutations that applyPiece / markDone / markUndone used to write inline in app2; the three globals survive as thin wrappers that fire the completion feedback the operation reports and run the finish, in the old observable order exactly (the Beta 1.111 flip-only feedback rule rides the reports: setSide returns the completed street, completeStreet returns whether it flipped). THE WRITE-BAN: the foreign-writes census (selftest-foreign-writes) now also censuses MEMBER writes (a chain write, a delete operator, or a mutating method call rooted at a board container - the class the bare-identifier census could never see), STORAGE writes (lsSet / txSet / localStorage doors, named by key root) and IDB opens; a FORBIDDEN table refuses the five board containers and the history key (LS.hist) outside their owner file, with named exemptions carried in the census itself (the finish transaction's two history writes in app3, which carry only HIST.serialise output). Proven live before it shipped: a planted foreign member write in app2 failed the run, naming file, function, container and owner. After the move, app2 holds zero direct writes to the board's containers; the ban is what keeps it that way.

## Beta 1.273 — 2026-11-22

The Menus follow-up Andrew ordered the same evening he rejected Beta 1.271's dropdown live: the shipped card read as a separate box sitting on the pill (12 px wider than its row, a lighter tint, a different radius). THE DROPDOWN NOW GROWS OUT OF THE PILL. The card wears the pill's own tint (rgba(255,255,255,.18), was .10), sits flush at the joint with square top corners and the pill's 14 px radius at the bottom, and takes the rows' own width rule (#rmRoutes .routeDrop joins the calc(100% - 12px) selector), so card and pill measure the same width to the pixel. The motion is the slide he picked from the animated samples, inside a growing in-flow wrapper: the card is a clip whose height animates 0 to 97 px while a new inner (.routeDropIn) slides down inside it, and the pill's bottom corners morph FLUIDLY in sync (14 px to square, continuously, on the same duration and curve per direction - his amendment to the seam sample, which squared them in a quick sub-switch). Opening runs the house pace, 420 ms on --ease-open; closing runs 335 ms on --ease-close - his pick from the close-feel research (every reference accelerates an exit and makes it shorter than the entrance; Charles Liu's rule puts the exit about 20% under, and the off feel was diagnosed as the length: an accelerating curve stretched over the full 420 ms barely moves early, then rushes). The layout law holds as he stated it: nothing above the opening route moves, only what is below rides down, by exactly the dropdown's 97 px; the dropdown is in-flow, never an overlay; the Back button is never sat on; one dropdown open at a time (opening one now animates the other closed instead of vanishing it). Behaviour is otherwise 1.271's exactly: the press toggles, Load runs the chooser, Delete asks through the shared confirmation, the loaded route's pill reads Loaded dimmed and inert, Delete is live on every route including shipped 5W, and the resting closed card is display:none as before (ddClose lands it there once the close has run; ddOpen cancels a pending landing on a mid-close reopen).

Evidence: proofs 78/78 (the standing What's New roll re-pointed 23 bullet-pinning proofs; proof-1271's own pins stand unchanged - the card's custom properties, the shared danger rule and routeDropEl's delegation lines were all preserved verbatim by design). The round's new drive222 (16 checks) measures the decided spec in the rendered page in both list configurations (under the cap and at it): card width equals pill width to the pixel, the .18 tint with square top and 14 px bottom corners, 0 px movement above the opening route, exactly +97 px below it (the next row and, under the cap, the Back button), a mid-animation sample with the corner radius strictly between square and 14 px while the height is mid-travel and the inner card mid-slide - in both directions - and the open/close durations asserted from the running transitions themselves (420 ms on --ease-open, 335 ms on --ease-close). Focused drives green: 154 (22/22), 155 (6/6), 132 (6/6 - a real tap through the open dropdown's Load pill), 204 (25/25), 222 at 16/16 twice. drive219 times out locally at the runner's 300 s cap - identically on the pristine Beta 1.272 tree fetched fresh from the merge commit, so the local verdict is this machine, not the round; the cloud gate is the deciding run (adjudicated in known-env-failures.md). Two defects the round caught in itself: the corner morph animated open but snapped shut (the press-feedback group rule's bare transition declaration, equal specificity and later in source, silently ate the base row rule's radius transition for the close destination state; the morph transition now lives on the higher-specificity pane-scoped row rule with the press transform riding the same list, and drive222's close-fluid check grades it); and the pane's auto-margin centring would have dragged the title up by half the growth on an uncapped list, breaking the layout law the seat check cannot see at the cap - ddOpen now pins the pane's top margin for the visit and showRmPane clears it, so no resting seat ever changes. Sibling census dropdown-1273 derives the round's caller rows (31: 30 covered, 1 not-applicable - the resize gesture only refreshes the lists' fade edges and gains no behaviour); mutation receipts cover the changed check files, the roll receipts' reds observed in this round's pre-roll proofs pass (56/78, the failing set exactly the bullet-pinning proofs).

Rollback: a revert PR through the gate that restores the Beta 1.272 behaviour under a new version, Beta 1.274 - the label goes up, never back, so every phone that took 1.273 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.273 entry; the #ver label reads Beta 1.273. plus no maintenance PRs since Beta 1.272.

## Beta 1.272 — 2026-11-22

Architecture programme step 2: the history repository. The clean-history record's load, projection, append, delete, identified-finish rollback and serialisation lived scattered across app1.js as a raw/view correspondence (history / histRawList / histRawView) plus a merge helper (historyForWrite) every writer had to remember to call. They are one object now - HIST in app1.js, beside BOARD - and the correspondence is private to it: the `history` binding stays the public view every reader consumes, and every writer persists through the repository (saveAll's ordinary save, the finish archive step and its rollback, the history view's delete, the recovery export, the boot reconcile's phantom drop, and the route unload, which retires the snapshot with the route it describes). The A-04/A-05/B1 semantics are moved, not reinterpreted - same storage keys, same record shapes, same merge (slot order preserved, the view version winning in place, raw-only entries riding verbatim), same outcomes. Folded in from the programme's graft list: a deterministic persistence fixture for BOTH stores (drive221: a shipped route's localStorage slot carrying a strip-dropped entry and an unparseable entry through load, serialise, delete and save; a page-level identified-finish rollback; a created route's history slot drained from its legacy record into IndexedDB and re-read across a full reload; and the recovery export asserted equal to the repository's serialisation). Also in this push: the browser test runner reaps its Chromium temp residue per drive (its /tmp litter could fill the sandbox's 512 MB tmpfs across a battery). One drive-side correction during verification: drive221's first serialise expectation asserted the wrong merge order; the app's behaviour never changed, and the A-05 proofs pin the same code the fixture now asserts.

Evidence: proofs 78/78 (proof-1250 and the A-05 denylist proof re-pinned to the extracted repository); selftest-history 13/13 and selftest-nv1152 20/20 re-pointed to HIST.appended; the foreign-writes census regenerated 28 to 26 expressions, the delta exactly the two history writes the extraction retired (finishRun's and unloadRouteToBoot's), and its selftest now asserts the unload carries no history write; focused drives green (89, 136, 147, 177, 186, 187, 192 at 51/51 on a solo re-run after a load-flaked batch, and the new drive221 at 9/9). drive118's local crash (its restore session's post-reload eval racing the reboot) is identical on the pristine 1.271 tree and was green in that round's cloud gate - adjudicated environmental in known-env-failures.md, with the cloud gate as this round's deciding run for it. Sibling census arch2-1272b derives the round's caller rows (11, all covered); mutation receipts cover every changed check file, their reds observed on the 1.271 tree carrying the updated test files.

Rollback: a revert PR through the gate that restores the Beta 1.271 behaviour under a new version, Beta 1.273 - the label goes up, never back, so every phone that took 1.272 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.272 entry; the #ver label reads Beta 1.272. plus no maintenance PRs since Beta 1.271.

## Beta 1.271 — 2026-11-22

The MENUS round - six of Andrew's 2026-11-21 rulings, all from the route-list and danger-button samples he picked that day. (1) THE ROUTE LIST DROPDOWN (Option D, SMALL, Delete Variant 1): pressing a route row no longer loads it - it opens a dropdown card under the row (the samples' SMALL unit: 40 px pills, 14 px text, 6 px card padding, 5 px gap, 10 px corners, 97 px whole, its size defined ONCE in the card's own custom properties, the sample rounds' strategic debt paid as ordered); pressing the same row again closes it, and opening one closes any other. The card carries Load over Delete - or, on the loaded route, an inert dimmed Loaded pill (the white primary face at .55) over Delete - and Delete is LIVE on every route, shipped 5W included, asking through the existing askDeleteRoute confirmation. Every row is a DIV now (buttons cannot nest): routeRowEl builds the row, routeDropEl its card as a sibling, and wireRouteRows' delegation sorts the tap - Delete asks, Load chooses, Loaded spends it, anywhere else on the row toggles. (2) DANGER COHESION (Set A): the solid destructive red is ONE shared rule now (solid #e63a2e, white, day and night) worn by the confirmation's danger seat, Settings' Delete maps (its .routeDel tint copy retired), the Finish Yes, the create modal's danger Yes, the create hint's Cancel face, the dropdown's Delete and the preview sheet's Start over; the #c22f24 second red leaves all four of its wearers, and the preview list's remove glyph (.crPDel) joins the app red in its kept tint form. The forms Andrew kept stay in their own rules: the selection Clear ghost, the saved-clean Delete's text form and armed tint, Clear all's text form, the modal No seat's red text, the pick list's remove glyph, the corner-x family, and the blue menus' white bottom x pair. Start over becomes a FULL solid-red button on his explicit call (the create family's button geometry, the shared fill). (3) THE TAB-BAR CLEAR ASKS: the most destructive un-asked action in the app (the danger inventory's #17) now opens the shared confirmation (Clear all marks? / Keep marks / Clear all), bound to the route it was opened over; the wipe itself is clearAllMarks unchanged, and an empty board never raises the question (boardHasMarks - the wipe's own guard become a shared predicate). (4) THE STALE-CLEAN QUESTION MOVES: the #stale banner retires; checkStale's 12-hour trigger opens the same confirmation (Finish this clean? / Keep going / Finish it), its danger seat running the Finish button's own click exactly as the banner's Yes did, bound to the run it was opened over. (5) THE SUGGESTION BANNER IS REMOVED: the markup, showSuggest, the sugQueue, the banner handlers, the click-away dismissal lines and the suggested set all go; coverFix computes coverage exactly as before (it feeds the board and the history independently, and past entries' GPS-suggestion lines still render from their data) - the offer is cut at the offer point, and GPS coverage never marks a street, as ever. (6) THE RE-CENTRE BUTTON HOLDS ITS SEAT: the 1.214 body.selOpen drop rule retires and renderPanel no longer raises the class; the button stays at its 91 px seat under Day/Night in every state.

Evidence: proof-1271 (new, 16 checks) pins the round's shapes statically. The drives were reworked where the round moved their premises (drive154's dropdown phases, drive155's delete helper, drive188's section C on the retired machinery, drive143's finish/cancel/clear checks off the retired set, drive118's coverage checks, drive128's re-centre measurement, drive196's Clear-ask and banner-slot checks) and the load paths converted to press-then-Load across the drives and both harnesses - all green locally, drive180 at 36/37 with its SEQ1 sampler starved identically on the pristine 1.270 tree (known-env-failures, 2026-11-22). One defect the round caught in itself: making the rows DIVs changed their computed font stack against the pills (buttons do not inherit a font; DIVs do) - .rmBtn now takes font-family: inherit, the app's one stack, and drive180's row check grades rows and pills equal again. And one the review caught (Codex P2, PR #167): the dropdown's Delete on the shipped route was drawn but not wired - the 1.124 guard inside askDeleteRoute/deleteRoute still refused shipped packs, so 5W's Delete was a silent no-op. The completion: the ask opens for every pack; a shipped deletion's step (1) writes the tombstone record (snowroute.v2.shippeddeleted - strict read, verified write), since a shipped pack's definition is code, not a stored record, and every boot unregisters tombstoned packs before the created-pack merge and the first render; the unregister, the verified slot wipe and the unload-or-render tail are the created routes' own, shared. drive154's H3 grades it end to end (the ask opens, the slot is wiped, the tombstone is written, a reload keeps 5W gone); proof-1271 2d pins the wiring. Two more the second review caught (Codex P2s, PR #167): a tombstoned shipped id stayed claimable - a route created as '5W' after deleting 5W would have taken the id '5w' and been misread as shipped ever after - so uniqueRouteId now keeps shipped ids reserved whether or not the pack is currently registered; and restoring any earlier backup carrying the deleted route's data aborted the whole restore as an unknown route, so restoreBackup now skips a tombstoned shipped route, restores everything else and names the skip in the result. drive154's H4 and H5 grade both, and 2d pins both lines. A third review pass (Codex P2, PR #167) extended the same rule to the v1 backup door: a v1 backup's data belongs to 5W alone, and restoring one with 5W tombstoned wrote into the deleted slot - outside the rollback scope, so a later write failure could not have put it back while reporting that nothing was changed. The v1 branch now skips and reports the tombstoned route exactly as the v2 path does (its global night value still restores), and the finish-cleanup discharge no longer writes a tombstoned route's slot in either format; drive154's H6 grades it, and 2d pins the lines. H3's own grading carried a false premise worth recording: it demanded rows in the list after the reload, but by that phase every created route had been deleted by its own earlier phase, so the list it demanded was legitimately empty - the phase now seeds a survivor (route-9) before the delete; the app was never at fault. Mutation receipts cover every changed check file - their reds observed on the 1.270 tree, except drive132's, whose red is its CI failure on this round's own pre-conversion heads (a bare row tap stopped loading the route when the press became a dropdown open; the check now taps the open dropdown's Load pill), and selftest-pr23-fixes', whose red was the same shape in build-and-test (its isolated eval of uniqueRouteId lacked the SHIPPED_PACK_IDS the reservation consults - it is handed the set now, with a tombstone-reservation check of its own); sibling census menus-1271f derives the round's rows (41 covered, 2 not-applicable - the stale trigger's two firing-path callers, proof-pinned as before); the foreign-writes census regenerated 30 to 28 expressions, the delta exactly the retired machinery's two writes.

Rollback: a revert PR through the gate that restores the Beta 1.270 behaviour under a new version, Beta 1.272 - the label goes up, never back, so every phone that took 1.271 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.271 entry; the #ver label reads Beta 1.271. plus no maintenance PRs since Beta 1.270.

## Beta 1.270 — 2026-11-22

The SYNC round - Andrew's synchronised-streaming design of 2026-11-21, from his lived verdict on Beta 1.266: the unified load-in killed the blink, but he stared at a nameless map for seconds after the flight landed, then every name popped in at once. His target, in his words: the route titles' loading synced with the basemap's own load-in timing, fading in area by area on the map's rhythm so the two systems are indistinguishable - one name set only, and NO preloading of any kind (the app is for other people too; it must never warm a route before the user picks it). The investigation (loadin-warm-2026-11-21) measured where the 1.266 wait went (0.8-3.1 s of destination tile streaming plus a 2.3-3.6 s re-place tail - the GeoJSON worker regenerating the rebuilt labelpts source's tiles; the teardown itself is 10-60 ms), proved the unconditional rebuild is a visual no-op when no title placed mid-flight (before/after frames pixel-identical, 0 differing pixels of 1,512,000, 34/34 titles, centroid shift 0.0 px), and measured the two tile pipelines in lockstep when nothing interferes (protomaps and labelpts tiles finishing 23 ms apart; titles and basemap names completing inside the same ~1.2 s bracket after landing). THE CHANGE: the 1.266 cycle is retired whole - beginNameLoadIn, the settle gate, the reveal and both backstops are gone from app5, and nothing is held on a pick; the titles are placed once at stack build and stream in with the map, pre-1.258 feel restored, basemap exclusion on route streets intact (one name set, never doubled). What survives is the 1.248 hook's CURE, made conditional (armTitleRePlace, rewritten): at the flight's moveend the guard counts the titles placed so far - zero placed means every title's first placement happens against the settled scene, the precondition the rebuild exists to defeat is absent, and the teardown is skipped; any title placed means the cure runs once at idle, wrapped in app2's name hold engaged TITLES-ONLY (the new scope on nameHoldSet/nameHoldApply - the basemap's layers are never touched, not paint, not visibility, in any path), and releases at the rebuilt source's own idle with a 6 s backstop, so the cure cannot blink either. Worst case on a fired pick is the 1.266 behaviour scoped to the route titles alone. The phone-only defect the original hook cured (mid-flight anchors sticking off-street for the session, 2026-11-18) stays cured - the guard is what carries it now, and a newer pick or a route delete releases any standing cure hold (releaseTitleCure, called from loadRoute and unloadRouteToBoot beside the generation bump). The create backdrop's coordination survives untouched: the hold it can now meet is a cure hold, and nameHoldNaturalVis still names the underlying visibility it snapshots. Evidence: drive219 is rewritten as the streaming lane - it grades the normal path (no re-place, no teardown, no hold ever engages; no name, once visible, ever returns to zero; titles and basemap road names complete inside the same bracket), movement and the instant-fit settle, the mid-load-in theme swap and second pick, and a FIRED-CURE phase that forces the guard's count at its own seam (the drive wraps the map's rendered-features query so the guard sees a placed title) and proves the cure end to end: the re-place runs once, its teardown lands inside the titles-only hold, the basemap names never hide and never drop, and the titles' natural paint is restored verbatim after the release. proof-1270 (new) pins the shape statically, including the retired cycle's absence and the no-preload rule; proof-1266 retires with the design it pinned. The What's New re-point rolls through the proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.269 behaviour under a new version, Beta 1.271 - the label goes up, never back, so every phone that took 1.270 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.270 entry; the #ver label reads Beta 1.270. plus no maintenance PRs since Beta 1.269.

## Beta 1.269 — 2026-11-21

The CREATE SHEET FIXES round - two of Andrew's 2026-11-21 calls, both from his live use of Beta 1.267's create round. (1) THE DONE FLIGHT GOES FLAT AND FITS THE FREE SCREEN: 1.267's Done flight flew the draft's flat fit tilted to pitch 45 over the full screen; on device the Review selection sheet covers the bottom half of the screen, so the tilted draft's lower half slid under the sheet and the tilt read wrong against it - Andrew's report, with his screenshot of the target shape (the whole route overhead, in the open map above the sheet). fitDraft now fits the draft into the VISIBLE MAP AREA ABOVE THE SHEET: the fit's bottom padding is the preview sheet's own measured height (offsetHeight at flight time - measured, never a guessed constant, because the sheet's height varies with the draft's street count) plus a 24 px comfort margin, the top and side padding stays 56, and the flight lands at pitch 0 with bearing 0 on the load-in flight's motion family (flyTo, curve 1.2, 2,000 ms) - the whole draft above the sheet, zoomed in just enough to fill that space, nothing behind the sheet. The sheet itself does not change, and an empty draft still computes no box and fires no flight. (2) THE TRIM PILL: CANCEL BECOMES DESELECT (Andrew's pick, sample C of the trim-sheet sample he chose from the same evening): in create mode the sector bar's [Cancel] [Entire road] [Done] becomes [Deselect] [Entire road] [Done] - no corner x is added. Deselect (the new crDeselectSectors) removes the ENTIRE road from the draft through crRemoveStreet, the ONE removal path the Review list's row x also lands on - the street leaves with all of its draft state, the sector session's pair resets inside that call as for every removal, and the bar lands back on the panel through the close path's own morph; the button keeps Cancel's slot and its red ghost styling (the #crSbDeselect rule is the #crSbCancel rule renamed, colour untouched). Done keeps the trims exactly as before, and CANCEL DOES NOT DIE - it moves to its remaining door: tapping away while trimming still runs crCancelSectors whole (the Beta 1.129 snapshot restore - trims made during the visit are undone, the road stays as it was), unchanged; the bar's button was its second door, and the button is what changed. Evidence: drive220's C section re-pins the flight (pitch 0 at the landing; the landed zoom is the sheet-aware fit's own, recomputed in-page from the sheet's measured height; every draft point projects inside the visible region above the sheet's measured top edge with comfort margin to spare) and its D section keeps the empty draft's no-flight; drive156's 158-A section moves its restore proofs to the tap-away door (A1/A2/A4 - the restore is now proven where it lives) and gains 158-A5 for Deselect (the bar's third button reads Deselect and no #crSbCancel exists; a trimmed street Deselected mid-session leaves the draft entirely - list state and draft paint both - and the bar closes to the panel), with A3 still proving Done keeps the trims: all three doors proven in the sector drive's own rig. proof-1269 (new) pins both shapes statically; proof-1229's red pin rolls from #crSbCancel to #crSbDeselect. The What's New re-point rolls through the proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.268 behaviour under a new version, Beta 1.270 - the label goes up, never back, so every phone that took 1.269 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.269 entry; the #ver label reads Beta 1.269. plus no maintenance PRs since Beta 1.268.

## Beta 1.268 — 2026-11-21

The WIDTHS round - one of Andrew's 2026-11-21 calls, from the route-width samples he picked from the same day. THE CHANGE: the route PAINT narrows to 1.20x the basemap road's own rendered width. It was ~1.4x (WIDTH_K 1.5, the Beta 1.181 factor the paint shared with the basemap). The map roads themselves DO NOT CHANGE: ROAD_WIDTH_K stays 1.5 in scripts/genstyles.mjs, the generated styles are untouched, and only the paint's one constant moves - WIDTH_K 1.5 -> 1.3 in parts/engine.js. Everything the constant feeds scales with it by construction: the paint curves (scaleW / wPlus / glowW), the side-offset geometry (SURF_HALF 4.95 -> 4.29 m, HALF_HALF 2.475 -> 2.145 m), the junction trims, the fades, the selection geometry, the hit layer and the tap tolerance that follows the widest paint (now ~24.1 px at z18, ~44.3 px at z19, the 24 px floor below z18 unchanged). The standing invariants are untouched: a marked side's green still runs through junctions, at the same width as the not-done paint, and a one-side-done fill still spans exactly its side's half at every zoom. MEASURED, not interpolated (the samples' 1.296 figure was the starting point, not the answer): on the Beta 1.267 tree, in the real app at home framing (zoom 13.9792, pitch 45, day, Route 5W loaded), perpendicular half-max pixel scans across Velmar put the basemap road at 6.7 px (bright fill 2.2 px pixel-measured; 6.73 px by the shipped style's own arithmetic), the paint at 9.3 px under WIDTH_K 1.5 (1.39x - the samples' current-width row exactly) and at 8.0 px under WIDTH_K 1.3 = 1.19x, inside 1% of the 1.20 target and well inside its 10% tolerance; a matched-state capture at 1.3 shows the one-side split still reading apart (Greenpark east-west: 9.6 px total, green half 2.0 px, against the rejected 1.0x width's 1.7 px halves) and a fully done street clearly green (Mellings north-south: 5.5 px band of 10.3 px). THE PIN (both samples flagged the drift risk): WIDTH_K, ROAD_WIDTH_K and the 1.20 ratio are now stated together in one comment block at WIDTH_K in parts/engine.js - the calibration (WIDTH_K 1.08 = 1.0x at ROAD_WIDTH_K 1.5), the measured landing, and the rule that changing either constant forces a re-measurement before the change ships. TWO COUSINS JUDGED, NOT MOVED: the create-mode draft widths are keyed to the ROAD (their literals in create-pick.js track the basemap, which did not narrow), and the create trim glow's 4.95 m kerb is its own sample-frozen constant (it was SURF_HALF at its 1.211 sample; its header now says plainly that it is not SURF_HALF any more) - the glow surrounds the road-keyed draft, so its approved form stands. Evidence: proof-1268 (new) pins the source facts (WIDTH_K 1.3 exactly once, the pin block's three statements, ROAD_WIDTH_K still 1.5, the scaling chain intact, the calibration arithmetic, the editorial); the width proofs re-pin from the new geometry (proof-street-end-width-fix: drawn surface 8.58 m and its 4.29 m flush cut, the z14 stop 3.25 px, tap tolerances 24.09 / 44.25 px; proof-green-half-road: half lines at 2.145 m, paint edges at 4.29 m; proof-sweep b-07: clips at SURF_HALF 4.29 m) - each observed failing against the old constant before its re-pin. The What's New re-point rolls through the proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.267 behaviour under a new version, Beta 1.269 - the label goes up, never back, so every phone that took 1.268 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.268 entry; the #ver label reads Beta 1.268. plus no maintenance PRs since Beta 1.267.

## Beta 1.267 — 2026-11-21

The CREATE round - four of Andrew's 2026-11-21 calls in one release. (1) DEAD-END FEATHER (his Option 1 pick): dead ends feather too, over 10 m, where boundary ends keep their 15 m. The fade length is now PER-RECORD data - every end record carries its length as a fifth element, written by the computations (the BOUNDARY_FADE_M / DEAD_FADE_M constants in create-packs.js) and read by the engine's one split (fadeMOf), so the engine's old single FADE_M survives only as the default for a legacy 4-element record. The detection is a sibling computation beside computeBoundaryEnds (computeDeadEnds, same file, called from the same two call sites - the create save and scripts/derive-pack-ends.mjs): an end earns a dead record when it is not a junction, not a boundary end, and the street's own extract geometry terminates there without extending past it - the termination/continuation pair that separates a true dead end from a mid-block pick end, which still earns no record. Route 5W's pack gains exactly the 8 proven dead ends (Dianawood Ridge SW, Julian Court W, Bayside Court E, Tina Place N, Topper Court E, Boddy Court N, Angie Place NW, Ferrari Court S - dead-end-count-2026-11-21), reconciling 53 junctions + 7 boundary + 8 dead = 68 run ends; a dead record's join is its own end point, so the engine's existing split fades the last 10 m into the terminus, through the same fade layers the 1.264 proof-1264 guard derives from the stack. (2) NAMES ON TOP IN CREATE MODE (his report: a tapped street's name hides under its red/gold highlight, peeking out at the edges): the create draft layers (crDraftCase, crDraftLineDim, crDraftLine, crDraftLineActive, crDraftHit) were added with no beforeId and landed above the basemap's label layers; they now seat below the first label layer through the shared finder crFirstLabelLayerId (the crIsect marker's finder, now one function both create surfaces use), the trim glow inserting before crDraftCase as before - so street names draw over the selection in every create state, and leaving create mode restores the normal stack exactly. (3) THE DONE FLIGHT (his ask): pressing Done into the Review selection sheet now flies the map to the whole draft in the home view's feel - the flat fit of the draft's box (goHomeView's recipe: cameraForBounds with no pitch folded into the fit, so a wide draft zooms out past the home framing), tilted to pitch 45, flown with the load-in flight's motion family (flyTo, curve 1.2) - replacing the 800 ms flat fitBounds that opened the review on a close crop at the picking pitch. An empty draft computes no box and no flight fires. (4) SETTINGS WORDING (his ask, riding this round): Settings > Display & Sound - "Keep screen awake during a clean" becomes "Keep screen awake" (the switch's aria-label follows) and "Screen won't dim while a clean is running" becomes "Screen won't dim while cleaning"; the whole-tests-tree sweep for both old strings found zero pins. Evidence: proof-1267 (new) pins all four shapes statically, including the pack field itself (15 records, the 8 dead streets by name, per-record lengths); drive220 (new) grades the rendered behaviour - the shipped pack's records against a fresh in-page derivation from the Vaughan library, the fade source's growth, the draft layers' seat below the labels with names printing over a chosen street, the Done flight's landing (pitch 45, every draft point inside the viewport), and the empty draft's no-flight. The What's New re-point rolls through the proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.266 behaviour under a new version, Beta 1.268 - the label goes up, never back, so every phone that took 1.267 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.267 entry; the #ver label reads Beta 1.267. plus no maintenance PRs since Beta 1.266.

## Beta 1.266 — 2026-11-21

The cold-start name blink, killed by holding the names out until they can arrive together - Andrew's approved design of 2026-11-21, on his live report on Beta 1.263: the movement flicker was gone, but on route load the route names showed during the fly-in, then blinked once at the moment the fly-in ended and the surrounding map names finished loading. The diagnosis (cold-start-flicker-2026-11-21/RECORD.md, proven by bisection) found the mechanism exactly: the restored one-flight hook (armTitleRePlace, Beta 1.248) fires on the flight's first idle and rebuilds the labelpts source so the titles' anchors are re-decided against the settled scene - and until the worker re-parses the rebuilt source, all 33 titles vanish (~1-2 s; ~4.9 s under 6x CPU throttle). The hook is gated on idle by design, and idle is the same event that completes the basemap names' fade-in, so the blink lands in the worst possible moment. The hook itself is NOT removed: it cures the real phone-only defect of 2026-11-18 (anchors decided mid-flight sticking off-street for the whole session), which the sandbox cannot reproduce and a sandbox-only argument must not re-open. THE FIX - the unified load-in: on a route pick, every name on the map (the basemap's text layers AND the route's own titles) is held invisible for the whole load-in window (app2's name hold, in two kinds: the route's title layers are held by a multiplier over their own text-opacity, applied by transforming the paint - a zoom interpolate is rebuilt with its stop outputs scaled, because this MapLibre's paint validator silently refuses any value that embeds the layer's own expression as a sub-expression, a refusal the round's first drive runs caught with the titles sitting visible under a bookkeeping zero; the basemap's name layers are held by VISIBILITY ALONE and their paint is never written, not once, because a single text-opacity write on a basemap symbol layer resets its tiles' placement state and blanks a marginal title for one placement pass at the next zoom boundary - measured on the pre-1.266 tree with a two-write manual hold (Bell Harbour, drive216's P3) after the gate caught it in CI; hidden, a basemap layer re-places at the settled view when its visibility returns and fades in by the engine's own symbol fade, together with the titles' ramp. Every held layer also leaves placement entirely (visibility 'none') while the window stands, and the natural paint - the titles' zoom ramp included - and natural visibility are captured verbatim on first touch and restored verbatim when the window closes, so outside a load-in the style is byte-for-byte the pre-1.266 one, and a set that does not take is recorded and falls back flat rather than passing as held); the one re-place still runs, but inside the hold, where its teardown cannot be seen; and when the scene is genuinely settled (re-place done AND the map idle with every source loaded), all names fade in together over one 350 ms ramp. Two backstops bound the wait, because names must never wait forever: a reveal 6 s after the re-place (a healthy rebuild always lands inside it - the throttled re-parse measured ~4.9 s - and a stalled one fades the basemap in anyway), and an absolute reveal 15 s from the pick (the worst legitimate chain is ~11.9 s: the 1.5 s dwell, the 3 s flight, the hook's 2.5 s backstop, the throttled rebuild). The accepted trade is Andrew's: no street names during the flight itself. The hold rides the machinery that already exists rather than new plumbing in the engine: glUnifyLabels re-applies the hold at the end of its pass, which the engine calls at the end of every stack build (after the title layers are added), so a theme swap mid-load-in lands held and resolves through the same cycle; the re-place re-adds the titles from their live specs, which carry the held paint. The route POI is never held - it is not a street name, and the intro choreography sits it on screen during the dwell (Beta 1.203). Around the cycle, a generation counter (bumped by every effective pick) keeps it single-pick: a route picked during a load-in carries the hold over to its own stack and reveals at its own idle; a stale flight hook stands down without re-placing; the intro's dwell timeout no longer fires a flight for a pick that has been superseded; deleting the loaded route mid-cycle ends the cycle and fades the picker's names back in. The hook also gains an arm-time backstop (6.5 s) for the one delivery failure it could previously die of silently - an interrupted animation swallowing moveend itself; it lands strictly after the moveend pair's own latest fire, so it can only ever fire when moveend was never delivered. Movement behaviour after the load-in is the 1.263 behaviour exactly: no teardown on any settle, the fade a one-shot per load. The create backdrop and the load-in now coordinate their visibility ownership (Codex review, PR #162): the backdrop's snapshot records the UNDERLYING visibility through the load-in's captured natural rather than the hold's transient 'none' (which it would otherwise restore on exit, leaving the titles hidden), its record tops up with route layers that land after the enter snapshot (the stack still building when creation opens), and the load-in's own restore defers to the backdrop while the backdrop holds a layer. Nothing else about naming changes - zooms, the R1 spacing, filters, and the 1.265 create-mode behaviour are untouched, and no engine code changes at all. Evidence: drive219 (new) is the boot-phase presence lane the flicker round's record called for - it samples title and basemap presence continuously from before the pick through the flight, the settle and the reveal, and fails on any appearance-to-zero transition of a visible name; it proves the re-place ran exactly once and inside the hold, that both families cross visible inside the one fade window, that the natural paint is restored verbatim after it, both backstops by drill (idle suppressed by a moving camera; a hold engaged with no cycle at all), the mid-load-in theme swap, and the second-pick resolution. On the 1.265 tree the lane fails at the blink itself. proof-1266 (new) pins the shape statically. The What's New re-point rolls through the proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.265 behaviour under a new version, Beta 1.267 - the label goes up, never back, so every phone that took 1.266 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.266 entry; the #ver label reads Beta 1.266. plus no maintenance PRs since Beta 1.265.

## Beta 1.265 — 2026-11-21

Create-mode naming reverts to MAP DEFAULTS, Andrew's rule of 2026-11-21: while creating a route, street naming reverts to map defaults everywhere - the basemap names every street, including an existing route's streets. His report: in the create-a-route flow, zooming to an existing route's area (Route 5W, Vaughan) showed NO street names there at all. The cause was the seam between two correct behaviours: entering create mode hides the loaded route's own title layers with its paint (the create backdrop's CR_ROUTE_LAYERS, Beta 1.120), while the basemap's exclusion of route streets (glUnifyLabels, parts/app2.js - the road-label layers' filters exclude every name in the active pack's ROUTE_TILE_NAMES, so the app titles own route streets) kept applying - titles hidden AND basemap excluded left a nameless hole exactly where he is picking. THE FIX: the create-mode state (`creating`, parts/create-fetch.js) becomes the single condition inside glUnifyLabels - while creating, the two road-label layers' target filter is the basemap's own stock filter with the exclusion clause simply not added, so the basemap labels render on all streets at their stock behaviour (the 1.263 system, R1 symbol-spacing 500 included); outside create mode the computed filter is byte-for-byte the pre-1.265 one. No label layer is forked - the same two layers carry both states. crSetBackdrop (parts/create-pick.js) re-runs the label pass when the backdrop flips, so the lift lands on entry and the restore lands on exit (enterCreate sets `creating` before the backdrop call, exitCreate clears it before, so the pass computes the right side both ways); a mid-create theme swap restacks through the engine, which re-runs the same pass with the create state still set, so the lifted state survives swaps in both directions and an exit after a swap still restores exactly. The route's own title layers stay hidden with the route stack throughout, so exactly one naming system is visible at a time - no double naming. Scope: any loaded route, any city area - the condition reads the global create state and the active pack's name list, nothing is keyed to 5W or Vaughan. Evidence: drive218 (new) grades the rendered behaviour at the proven-live 15.7 framing - route mode exclusion on with zero basemap route names and the titles naming; create mode exclusion lifted with basemap labels rendered ON route streets and the title layers hidden; both mid-create theme swaps keep the lift; exit restores the exclusion and the titles exactly; a second enter/exit cycle repeats cleanly. On the 1.264 tree the create-mode checks fail (the exclusion never lifts, zero route names print). proof-1265 (new) pins the shape statically: the single condition in glUnifyLabels, the exclusion built in exactly one place, the backdrop's re-run and the enter/exit ordering, and no forked label layers. The What's New re-point rolls through the proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.264 behaviour under a new version, Beta 1.266 - the label goes up, never back, so every phone that took 1.265 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.265 entry; the #ver label reads Beta 1.265. plus no maintenance PRs since Beta 1.264.

## Beta 1.264 — 2026-11-21

The create-mode feather leak, Andrew's report of 2026-11-21 with his screenshot: in the create-route flow (Vaughan, "Current selection - 0 roads"), small dark/gold ticks stood at the map edges where the loaded Route 5W's feathered road ends sit - Valeria and Greenpark on Weston Road, Valeria S at Langstaff - while the route's coloured paint was correctly gone. His expectation: the feather belongs to the route's coloured roads directly, so in create mode no part of the loaded route's paint should show. Diagnosis (create-mode-feather-leak-2026-11-21/RECORD.md, CONFIRMED and reproduced headlessly): the create backdrop (crSetBackdrop, parts/create-pick.js, Beta 1.120) hides exactly the layer ids in its hand-kept CR_ROUTE_LAYERS list, and Beta 1.259 added nine route-stack feather layers in engine.js's addStack - fade-casing, fade-surf-y, fade-surf-r, fade-band-g, fade-fill-g (source 'fades') and selfade-y, selfade-r, selfade-g, selfade-fill (source 'selFades') - without adding any of them to that list, so the feathers rendered for the whole creation session: 14 features (7 casing + 7 centre, one per shipped ends record) at Andrew's framing, through mid-create theme swaps as well. The red pin in his screenshot is the backdrop's own create POI, by design since Beta 1.120 - not part of the defect. THE FIX: the nine ids join CR_ROUTE_LAYERS in the engine's stack order (the board fades after t1-fill, the selection fades after t1-selfill); the backdrop's record/restore machinery and its styledata re-hide then cover the feathers automatically, theme swaps included. Visibility only, per the backdrop's contract - the 'fades' source keeps its data throughout, so exit restores the feathers exactly. The four selection fades were the same omission in latent form (enterCreate's deselect starves their source today); the list addition closes them with the rest. THE GUARD: this was the third time a hand-maintained mirror of the route stack drifted in a distant file, so the list's membership is no longer hand-kept on trust - proof-1264 (new) DERIVES the route-stack layer ids from addStack itself (the add() calls plus the streetnamespt tier loop) and asserts the derived set and CR_ROUTE_LAYERS agree exactly in both directions, with a named exclusion list (empty today) as the only sanctioned exception. drive217 (new) grades the rendered behaviour: route mode renders the 14 feathers, create mode renders zero across all nine fade layers with each standing hidden, a mid-create theme swap keeps them hidden, and exitCreate restores them exactly. Sequencing: this lands BEFORE the queued dead-end feather build, whose eight new feathers ride the same layers - the list fix covers them automatically. The What's New re-point rolls through the fifteen proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.263 behaviour under a new version, Beta 1.265 - the label goes up, never back, so every phone that took 1.264 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.264 entry; the #ver label reads Beta 1.264. plus no maintenance PRs since Beta 1.263.

## Beta 1.263 — 2026-11-21

The naming system REVERTED to the pre-1.258 system, Andrew's decision of 2026-11-21 after a morning on the 1.261 mix: "We should revert the naming system to before all this" - before the changes the names "were perfect minus a few times where a couple of them were off, then a refresh fixed it." The mix's standing heal (armTitleHeal, Beta 1.261) re-decided the titles' anchors after EVERY camera settle by tearing the labelpts source down and rebuilding it; until the worker re-parsed, every route name vanished - measured by the flicker diagnosis (label-flicker-2026-11-21/RECORD.md) at 33 of 33 titles dropped at every settle, ~100-200 ms unthrottled and seconds under CPU throttle: the on-and-off blink Andrew saw on load and while moving, a defect the 1.261 gate could not see because it proved placement, never presence. This round restores the naming system to its Beta 1.257 state (tree b494fb51) on top of 1.262: (1) THE TITLES AS THEY WERE - the engine's streetnamespt1-4 point titles over the labelpts source, short names, tier minzooms 13.7/13.35/13.0/12.6, NO maxzoom cap; labelFeatures/LABELS restored as data exactly as 1.257 carried them (the 'labels' source is still not added, as in 1.257). (2) THE BASEMAP EXCLUSION RESTORED AT EVERY ZOOM - glUnifyLabels again sets the pre-1.258 filter (stock kind filter AND name not in ROUTE_TILE_NAMES) on roads_labels_major/minor with the blanket 13-24 zoom range, so route streets are named by the titles only, below AND above 15 - no doubles at any zoom; the 1.261 '-pre15' band split is deleted whole. (3) THE HEAL RETIRED, THE ONE-FLIGHT HOOK RESTORED - armTitleHeal and titleCamSig are deleted; app5's armTitleRePlace (Beta 1.248) is back verbatim: after the pick flight settles, the titles are re-placed ONCE. The known trade is Andrew's, stated in his decision: a name can occasionally sit off its street (the 1.261 heal's whole reason to exist) and a refresh cures it - in exchange there is no teardown anywhere in the system, so nothing can blink. TWO DEVIATIONS FROM PURE b494fb51 FIDELITY, both deliberate and named: the 1.261 gate-fix SPOT guard stays (own-entry-only read in the label-anchor segment pick - reverting it would reintroduce the proven route-load crash on streets named like inherited object keys, 'constructor' and kin; it changes no naming behaviour for real streets), and the label pass keeps its 1.258 name glUnifyLabels (the app1 getter, the declaration file and the mirrors family reference it) while its body is restored verbatim. ONE NAMED EXCEPTION to the revert: R1 stays - symbol-spacing 500 on both basemap road-label layers, Andrew's standalone pick from the 2026-11-20 repetition sample, now set inside the restored exclusion branch of glUnifyLabels. NOT reverted: the road-end feather (1.259), the splash logo (1.260), the intersection polish (1.262), all Phase 3 machinery. Proof: proof-1263 (new) pins the restored shape (titles uncapped, exclusion at every zoom, no '-pre15' anywhere in parts, the lane absent, R1 present, the heal gone, the hook restored, labelFeatures/LABELS back, the SPOT fixture carried over from proof-1261); proof-1261 is retired in the manifest with its reason (its seam checks invert by this decision; the file stays on disk). drive214's M sections are reworked to the reverted truth (M3/M4 inverted: titles render at 15.7 and the exclusion holds there; M5 inverted: after the pick's one re-place, camera moves cause NO further labelpts rebuilds). drive216 (new) is the flicker's standing regression drive: it samples the placed titles at placement level through the diagnosis's gesture suite (load, pan, zoom through 15, rotate, theme swap, plus a CPU-throttled pass) and fails if any title present before and after a gesture is absent during it - on the 1.262 tree it fails (the heal's teardown), on this tree the movement phases drop nothing, matching the measured 1.257 baseline. The What's New re-point rolls through the proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.262 behaviour under a new version, Beta 1.264 - the label goes up, never back, so every phone that took 1.263 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.263 entry; the #ver label reads Beta 1.263. plus no maintenance PRs since Beta 1.262.

## Beta 1.262 — 2026-11-21

The intersection search polish, all Andrew's decisions of 2026-11-20. Through 1.261 a result tap in the create flow's intersection search flew the map to max(current zoom, 15) and left the search bar holding whatever fragment he had typed: the crossing he had picked was named nowhere and marked nowhere. (1) THE BAR NAMES THE PICK. Tapping a result now writes the FULL chosen intersection name into the search bar, where it stays until he backspaces or taps the clear disc. (2) ZOOM 17. The pick's flight lands at zoom 17, his decided fly-to for intersections - the max() form stands, so a pick made from closer in never zooms out. (3) THE MARKER. The crossing is marked by a native map-engine POI of the GPS stack's own family - a GeoJSON source ('crIsect') with two circle layers drawn by the engine, never a DOM overlay: a solid dot in the app link blue (#2C4AD2), radius 7, NO white ring, and a halo of the same blue swelling easeOutQuad from the core to 3x (21 px) while its alpha fades 0.38 to 0, on the 1800 ms cycle of the motion sample he confirmed (intersection-sample-2026-11-20/RECORD3). The pair stacks below the first label layer, as in the sample, so street names draw over the marker. MOTION CONTRACT: the pulse runs only while the marker stands, and under reduced motion it does not run at all - the halo rests invisible and the steady core alone marks the crossing; at every stop the halo is reset to its rest frame explicitly, so the layer never carries a stale mid-pulse disc into its next standing. (4) ONE SURFACE, ONE LIFECYCLE. Bar text and marker are one temporary-POI surface with one writer (crIsectSet, at the pick) and one teardown (crIsectClear): the pair clears together, as if it was never there, at the first road selection (crAddStreet and crAddRun both call the teardown), at the clear disc, when the search text is emptied, and when the creation flow closes - the disc's and exitCreate's field-emptying runs through the teardown now, the same owner pattern crResetSearch set at Beta 1.243. A basemap swap mid-create re-seats the layers through the styledata hook (crIsectEnsure re-points the source at the standing POI), so the marker survives a theme swap. Lifecycle edges the spec did not name, decided conservatively (clear rather than linger) and recorded in the round's RECORD.md: picking a second crossing replaces the surface whole; typing more text over the standing name leaves the surface up (only emptying the bar clears it). Scope: the intersection search only - the street search's own bar behaviour is untouched. Proof: drive215 (new, create family) grades the whole surface in the built app - the full name in the bar, the flight's landing at 17 from 13 and its refusal to zoom out from 18.5, the native layers read off the style itself against a DOM holding no marker element, the core's colour/radius/no-ring spec, the pulse measured frame by frame off the live paint properties in day and night (every painted frame must lie on the sample's law, radius = 21 - 14*(opacity/0.38)^2, peaks ~1800 ms apart, the core never moving), the reduced-motion rest, and every clear trigger (disc, emptying, first road selection, flow close); its fail-first run on the 1.261 tree failed 13 of 15 checks for exactly these reasons (bar holding the fragment, flight at 15, no marker). proof-1262 (new) pins the source shape: the set/teardown seats, the zoom floor's literal, the layer specs, the pulse constants, and the absence of any DOM-marker mechanism in the surface's code. The What's New re-point rolls through the fourteen proofs that track the current bullet (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.261 behaviour under a new version, Beta 1.263 - the label goes up, never back, so every phone that took 1.262 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.262 entry; the #ver label reads Beta 1.262. plus 3 maintenance PRs since Beta 1.261.

## Beta 1.261 — 2026-11-20

The street-name mix Andrew chose from the label-mix sample (2026-11-20, "Build the mix as shown"), plus his same-evening addendum: "Just make sure names are on their street." (1) THE MIX. Below zoom 15 the map again wears the app's own street titles - the pre-1.258 system restored verbatim from the b494fb51 tree (labelpts source, streetnamespt1-4 at their original tier minzooms 13.7/13.35/13.0/12.6, nudgeFifth, assignTiers, rePlaceTitles, the ROUTE_TILE_NAMES refill, the create-pick hide list) with ONE change: the title layers are capped at maxzoom 15, where the basemap's full names take over. The 1.259 priority lane is deleted whole (the layer, the route-labels source, its angle machinery) - the 34-of-34-at-home requirement it served was reversed by Andrew the same evening, and drive214's lane sections are retired with reasons in-file. The basemap split lives at the end of glUnifyLabels: roads_labels_major becomes the 15-and-up band with its stock filter, plus a '-pre15' copy cloned from the live normalized layer carrying the pre-1.258 route-name exclusion filter (stock kind filter AND name not in ROUTE_TILE_NAMES) across 11-15; roads_labels_minor needs no copy, because stock already starts at 15. R1 symbol-spacing 500 stays on both basemap road-label layers. The handover is held by three numbers in two files (the title cap in engine.js, the band split in app2.js, the stock minor minzoom in pmstyles.js): proof-1261's check 3 extracts all of them and pins them to the same value, and its check 4 pins the band split itself, so the seam cannot drift into doubles or a gap. (2) NAMES ON THEIR STREETS (the addendum). The 1.248 heal re-placed titles only after the pick flight; measured on the restored build without a standing heal (occlusion-free blob geometry against each street's hit line, night, one boot), a rotate dealt Frankie (text centroid 11.6 px off its street) and Boddy (11.2), rotate-back left Boddy at 19.9 and Topper at 10.8, and pan, pan-back and a route re-pick all left them off - only a theme swap cured them. The engine now owns the heal (armTitleHeal, installed from GLP.init): after any camera move that settles at a new camera signature, at next idle with the scene complete, the labelpts source is rebuilt so the anchors are re-decided against the settled scene; app5's one-shot hook retires into that rule. Measured on this build with the same harness, day and night: no name off its street at settle, mid zoom, back-home, zoom excursion, rotate-back, pan, pan-back, re-pick or theme swap, and Santa Barbara - the name Andrew flagged in the sample frames - sits centred on its street in every capture (centroid at most 4.3 px from its line, nearest text pixel 0.0). One named residual: while the map is HELD at bearing 45, Frankie and Boddy take side anchors in the settled placement itself (a fresh re-decision chooses the same anchors; restricting the layers to centre anchors only was tested and drops both names outright, and Frankie even at the home framing, so that cure was rejected on the evidence recorded in the round's RECORD.md). (3) TRIM. The restore revived labelFeatures/LABELS, rebuilt per load and read by nothing (tree-wide grep) - removed again; LEFTBIT, named in the same sample note, is load-bearing (the label-anchor computation reads LEFTBIT[n]) and stays, pinned by proof-1261 check 10 and the reworked proof-leftside-removal-b05. Proof: proof-1261 (new) pins the mix shape, the seam, the heal and the trims; proof-1258 is retired in the manifest (its retirement pins invert by this decision; the file stays on disk, like proof-1248 before it); drive214 keeps its feather sections and the R1 read-back and gains M sections grading the mix in the rendered page (titles live below 15 and absent at 15+, no basemap route full-names below 15, full names live at 15+, the live seam read-back, the heal firing after an animated zoom and a rotate); its F4 toggle comparison is retired in the same pass - re-measured with settled reads, repeat counts in phone frames are tile-driven and identical at both spacings, so the comparison measured convergence, not spacing (the evidence is in-file; R1 stands on the F3 read-back and the source pins); drive130, drive131, drive166 and drive190 and the engine-surface selftest are rolled to the restored label state with reasons in-file. The What's New bullet is the brief's sentence shortened only to fit the standing 108-char cap, meaning kept; the re-point rolls through the thirteen proofs that track the current entry (the standing per-round roll). Gate fix (Codex review, PR #154, P2 - accepted and fixed before merge): the restored label build read the sparse SPOT map with a plain read, so a street named like an inherited object key ('constructor', 'toString') with no spot entry resolved to a truthy prototype value, the anchor index went undefined past both bounds checks, and segLenM threw, aborting the route load; the read is own-entry-only now, proven both ways on the round's fixture (the unpatched build throws, the patched build anchors the street by its longest segment) and pinned behaviourally by proof-1261 check 12. Two drive premises the change itself expired were repaired in the same round (CI gate rounds on PR #154): drive214's M1 title count is now a stability read (the Home flight's settle arms the heal, whose rebuild empties the placement for a beat - a first-live read graded 0 of 34 in CI), and drive193's footprint diff isolates its window from the titles (warm grabs until two consecutive frames are pixel-identical, and the title layers hidden for the W cells) - a title re-place landing between its a/b pair read as footprint width at zoom 14, the puck's own street title sitting in that window, and the heal's loaded() gate can land it after any quiet point, so the measurement excludes the label layers outright.

Rollback: a revert PR through the gate that restores the Beta 1.260 behaviour under a new version, Beta 1.262 - the label goes up, never back, so every phone that took 1.261 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.261 entry; the #ver label reads Beta 1.261. plus 1 maintenance PR since Beta 1.260.

## Beta 1.260 — 2026-11-20

The splash logo's snow is finished the way Andrew directed (his decisions, 2026-11-20, from three sample rounds on the real artwork). The splash artwork (splash-artwork-512.png - the professional pack's transparent foreground rendering, splash only; the home-screen icon files are separate files and do not change) carried two hard edges on the splash screen: the snow mound ran edge to edge and stopped in a vertical cut at both sides, and its bottom was one flat opaque line against the blue. The shipped file is his approved edit of that artwork, swapped in byte-for-byte (no re-encode, no recompression): the mound's abrupt ends finish as small tight rounded noses (the second sample attempt, approved as "exactly what I wanted" - the changes confined to the last 36 columns at each side and the middle byte-identical; a wide sagging taper was the rejected first attempt), and the bottom edge wears the STRONG feather he picked from the feather ladder (an alpha fade over the bottom 40 asset px, about 13 px at the 168 px display size, so the flat line dissolves into the splash gradient). Both edits are alpha work at 4x supersample on the flattened artwork: the feather changed zero RGB values against the approved ends edit, and every differing pixel against the pack original sits inside the two end zones or the bottom band (21,287 px, diff-verified before the swap; the ends carve's supersample round-trip re-averaged RGB at 1,362 edge pixels inside its own zones, as its sample record disclosed - the swapped file is byte-for-byte the file the samples were rendered from and he approved). Because the feather lives in the alpha channel, the artwork blends with the real gradient wherever it sits, and the file stays a transparent PNG end to end. Proof: proof-1260 (new) pins the shipped file's identity and shape (its sha256, the fully dissolved bottom row, the snow body still opaque just above the band with the fade graded inside it, the rounded end profile, and the artwork as inlined in the built page hash-matching the file). proof-icon-swap-1213's splash section is re-pinned to the new file with the reason recorded in place - its launcher, maskable and favicon sections stand untouched, because those files do not change. drive180's NOTILE1 bottom-corner pin is re-pinned the same way: the corners the 1.213 pin asserted opaque now read fully transparent, the feather by design. The What's New re-point rolls through the proofs that track the current entry (the standing per-round roll).

Rollback: a revert PR through the gate that restores the Beta 1.259 behaviour under a new version, Beta 1.261 - the label goes up, never back, so every phone that took 1.260 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.260 entry; the #ver label reads Beta 1.260. plus no maintenance PRs since Beta 1.259.

## Beta 1.259 — 2026-11-20

Three changes, all Andrew's decisions of 2026-11-20. (1) ROAD-END FEATHERS (his option C from the road-ends sample; the flush-join variant was sampled twice and rejected). Where route paint ends at a boundary while the street continues, the paint now ends AT the boundary with a smooth gradient fade over the last 15 m, gone exactly at the join. The engine had no boundary-end concept (the road-ends census: 68 free ends, paint following the full stored way to its geometry end with a butt cap), so the round builds one as data: a pack field `ends` records, per boundary end, the end point and the join (the boundary street's first centreline, set back from any farther carriageway by the join rule the flush samples proved). The field is computed by ONE function, computeBoundaryEnds (create-packs.js), from the street extract: the create flow's save calls it on the extract the sectors were cut from, and the shipped Route 5W pack's field was derived by the same function over the Vaughan library (scripts/derive-pack-ends.mjs) - exactly 7 records (Valeria NE and S, Greenpark E, Astona E, Woolacott N, Velmar N and W), reproducing the census fixture end for end. Dead ends get no record and keep their natural end (Topper E's street physically ends 38 m short of any crossing); route junctions get none either, and the engine defends the point twice over (a slice end whose vertex another route street shares is never split). normalizePack cleans the field leniently, like primaries - a malformed ends field drops silently and can never block a save or a restore. In the engine, buildFamilies and the selection builders cut each affected slice at its join (the two Weston overshoots, Astona E 12.6 m and Valeria NE 12.1 m, lose their stubs whole) and split the last 15 m into a fade feature of its own, emitted outside mergeStrands into new lineMetrics sources (fades, selFades): line-gradient cannot read feature properties, so each colour wears its own layer with literal gradient stops (the approved sample's construction) - board muted gold and red, board green for bands and side fills, the casing in the theme's casing colour, and the selection's vibrant colours, so a boundary end feathers identically in every state (pending, one side done, fully done, selected). A boundary end whose final piece is shorter than the fade gets a fade as long as the piece allows; the cut at the join always applies in full (no such end exists in the shipped route). (2) ROUTE NAMES AT THE HOME ZOOM (his coverage ruling on the 1.258 system, same day). Measured on the 1.258 build, 1 of the 34 route streets showed its name at the default home framing (zoom 13.98): the minor label layer starts at zoom 15, and the tile pyramid carries no name at all on a minor road below zoom 15 (18 minor-road features in the home tiles, 0 named), so no tile-fed layer can name them there. glUnifyLabels therefore manages a priority lane: a symbol layer copied live from roads_labels_minor after the normalization pass (its lettering is owned by that pass, never rebuilt from the embedded specs), fed by one point feature per route street at the middle of its longest run, turned to the road's own bearing there, carrying the tiles' full spelling from the pack's tileNames ('Fifth' resolves to the tiles' '5th Avenue' through an ordinal-aware lookup), alive 12.5-15 where stock is silent and stacked above the other labels. Point anchors, not the street lines: line placement only puts a name where the name fits along the line, and at the home zoom half the route's streets are too short or too curved for their own names (measured per street). Inside the lane a name never yields to another lane name (text-allow-overlap; with stock thinning only 14 of 34 survived each other) - that is the guarantee's price, paid only inside the lane; non-route streets are untouched stock at every zoom, and above 15 the stock layer owns the route streets again. (3) NAME REPETITION R1 FOR THE WHOLE MAP (his pick from the repetition sample, same day): symbol-spacing 500 on both basemap road-label layers, all streets, both themes - half as often as the engine default 250 (at zoom 17 in the sample, Santa Barbara Place 3 to 2 repeats, Velmar Drive 2 to 1). The value is owned explicitly in glUnifyLabels now; before this round it was set nowhere and the engine default decided it silently. Wider spacings were rejected in the sample because anchors laid from the line start can leave a street unnamed in a given view; the lane's coverage is independent of spacing (point anchors), so R1 cannot cost a route name at home. Proof: drive214 (new) grades all three in the built app - the derivation against the census fixture in-page, the shipped field, the fade features' spans and joins, no paint past any join, the dead end untreated, the junction run-through at Astona W intact, the band/fill/selection fades, a rendered pixel profile across the Valeria NE join (similarity 1 inside, about half mid-fade, 0 past the join; on 1.258 all three read solid), the home-framing name count at 34 of 34 in day and night (1 of 34 on the 1.258 build, measured with the same count), the live spacing read-back at 500 on both layers, and a toggled repeat count at zoom 17 proving the value bites. Its fail-first baseline on the 1.258 tree is recorded in the round's RECORD.md. Recorded premise updates: the What's New re-point in the fourteen proofs that track the current bullet (the standing per-round roll); proof-1245's bullet extractor, which took the entry's only item and now takes the first of three; proof-1258's check 13, whose blanket clone removal is superseded by the lane's own stale-source guard. proof-1248 was already dead on the 1.258 tree (its subject, the labelpts helper, was retired by that round and the file was never deleted) - it is left as found and flagged in the round's RECORD.md.

Gate fixes (Codex review, PR #151 - both findings accepted and fixed before merge): (1) the packfields compatibility selftest had not been adapted to the new field - it now keeps its 1.130 identity claim exactly for the 1.130 field set (the new key is last in construction order, so the stripped form is byte-identical), asserts the new field separately, and pins the ends cleaner's own contract (22 pass). (2) The lane's stored angle was the raw compass bearing, but text-rotate measures from the horizontal baseline - every lane name lay across its street (the count proof could not see orientation). The conversion is bearing - 90, pinned by drive214 F5 (worst deviation 90 degrees over 34 names without it, 0 with it) and proof-1259. Two more gate catches from the same run, fixed the same way: drive214 was not registered in the shard system (it is now in run.mjs ALL, in the create/map/session families of tests/tier-map.json, and in the regenerated shard lists - 92 drives), and the lane's first id collided with the retired Beta 1.40 clone layer's id, which drive130's retirement check rightly guards - the lane is renamed roads_labels_minor-priority and the retirement check stands at full strength (drive130 back to 12/12). The later gate rounds caught the registration's remaining surfaces and one more real defect: tests/TIER-MAP.md's rosters now match tier-map.json, proof-1259 is registered in tests/proof/manifest.json, drive214's pixel scan runs in-page on a canvas (the shard runners have no Pillow), and the lane flips its stored angles by 180 against the live camera bearing so the names stay upright when the map rotates (heading-up navigation included; point symbols cannot use text-keep-upright, and the map-frame line direction never changes) - pinned by drive214 F6/F7 at bearings 90 and 180 under the raw screen-angle law (screen = stored - bearing; the sign was settled by eye in the rendered page after two wrong cuts). The same gate rounds closed the remaining build-and-test catches: the new ends field is declared in scripts/app1-types.d.ts (RoutePack and Stretch), so the type check passes; proof-leftside-removal-b05 keeps its 1.258 geometry pins over the ten paint sources and now also pins the fade sources empty without boundary records; proof-green-half-road's R4 pins were updated to the round's own decisions (the owned R1 spacing line, the priority lane in place of the retired clones).

Rollback: a revert PR through the gate that restores the Beta 1.258 behaviour under a new version, Beta 1.260 - the label goes up, never back, so every phone that took 1.259 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.259 entry; the #ver label reads Beta 1.259. plus no maintenance PRs since Beta 1.258.

## Beta 1.258 — 2026-11-20

The map's own street names now name every street (Andrew's decision, 2026-11-20, from the label comparison sample). The app's own street titles - the streetnamespt1-4 point layers over the engine's labelpts source, one short name per street at a computed anchor (Valeria, Ferrari) - are retired whole: the source, the four layers, the anchor/tier builders (buildEngineGeometry's label block, nudgeFifth, assignTiers), the 1.248 re-placement helper and its app5 flight hook all come out. With them goes the other half of the old system: since Beta 1.40 the basemap's two road-label layers (roads_labels_major, roads_labels_minor) excluded the route streets by filter so the basemap would never print a name the titles owned; glUnifyLabels (app2, renamed from glHideLabels - it hides nothing now) restores those layers' stock filters and stock zoom ranges from the embedded spec (major from zoom 11, minor from zoom 15), so route streets carry the map's own names in the map's own spelling (Ferrari Court, Santa Barbara Place, 5th Avenue), repeating along long streets the way every other street's name does. The trade-offs are the ones Andrew picked with the sample in front of him: full suffixed names, minor-street names only from zoom 15, repeats along a street. The standing paint treatments on the basemap names stay exactly as they were (day: dark ink with a light edge; night: the lifted light grey) - label styling is a separate pick he is making from its own sample. Why retire instead of repair: the titles' placement defect (Beta 1.248's diagnosis - MapLibre's variable-anchor preference keeps a side anchor chosen mid-flight for the whole session) recurred in a cold session on 2026-11-20 (Valeria and Ferrari), and the round's measurements on the live 1.257 build showed why the 1.248 one-shot heal could not hold the class: after a clean settle, one zoom in and back re-stuck Marconi 21.1 px and Flatbush 14.4 px off their streets, the exact 1.248 signature - every later animated camera move dealt the same stuck anchors and nothing re-decided them. The basemap's line labels have no such state: they are placed along the road by the tile renderer, the same system that names every other street. Nothing else consumes what was removed: selection, search and the Streets list join on the app's street data and the hit layer, never on labelpts; the create flow's backdrop list drops the four title ids (drive166's hidden-layer count 28 to 24); pack tileNames and spot data stay in the packs, unread (their only readers were the exclusion and the anchor build - both gone, and the plumbing sites say so). Two pieces of dead plumbing the retirement exposed went with it: LEFTBIT, the engine's per-street left-bit record, whose only reader was the anchor build - written, never read once the anchors were gone, the B-05 defect - and the engine host surface's SPOT and ROADS entries, whose last engine reader was the same build (both stay live app state; they are simply no longer engine inputs, and the frozen host surface is 13 names). proof-leftside-removal-b05 is re-derived to match: its geometry hashes now pin the ten surviving paint sources, derived as the unmodified engine's hashes with the label source excluded - every surviving source byte-identical, so the retirement changed no paint geometry. Proof: proof-1258 (new) pins the retirement (no title source/layers/helper/hook anywhere in parts, the stock filter and zoom restore in app2, the host rename) and replaces proof-1248, whose subject no longer exists; drive130 is rewritten to the new rule (no app titles, stock filters and ranges, and at close zoom the basemap itself prints the route names in full); drive131 W4, drive149, drive166 and drive190 are re-pointed at the surviving surfaces. The round's rendered measurement (work-dir harness, live 1.257 bytes as the negative control) is recorded in the round's RECORD.md.

Rollback: a revert PR through the gate that restores the Beta 1.257 behaviour under a new version, Beta 1.259 — the label goes up, never back, so every phone that took 1.258 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.258 entry; the #ver label reads Beta 1.258. plus no maintenance PRs since Beta 1.257.

## Beta 1.257 — 2026-11-20

The cancel question gets its backdrop (Andrew's pick from the backdrop ladder samples, 2026-11-20 — rung B1 of the ladder, chosen over no backdrop, dim alone, and stronger blurs). Through 1.256 the confirmation pill floated scrim-free over whatever stood behind it, and over the open Pace sheet it read as one thing stacked on another, with nothing pulling the eye to the question. The shared confirmation surface (showConfirm / hideConfirm, app3.js) now owns a backdrop — #confirmBackdrop in head.html, one full-screen layer above the map, the sheets and the menus and below the pill (z-index 1199 under the pill's 1200) — wearing the exact sampled pair, no re-tuning: a quarter-strength black dim (rgba(0,0,0,.25)) under a 3px backdrop blur. It shows and hides with the pill and fades on the shared motion tokens (--anim-dur with the open/close easings), the fade riding the layer's opacity only — the blur value never animates — and it stops taking taps the moment the question is answered, while its fade finishes visually. The backdrop is focus, not a tap target: dismissal stays buttons-only (Andrew's standing rule), and the sheets' click-away handler exempts the backdrop exactly as it exempts the pill (app5.js), so a tap on it does nothing — it can neither dismiss the question nor fall through and close the sheet underneath. Both Cancel start doors (the Pace sheet's button and the dock's) inherit the backdrop with the surface, and a route switch still clears question and backdrop together through hideConfirm. The pill itself is untouched — the same faces, box, copy and route/run binding as 1.255. The 1.255 design point that recorded the pill as deliberately scrim-free is superseded by this pick and its comment updated to say so. Proof: proof-1257 (new) pins the backdrop's values, its ownership by the shared surface, the click-away exemption, and the absence of the superseded scrim-free claim; drive212 (new, session family) grades the rendered behaviour in both themes — the backdrop's computed dim and blur read back from the live element, its stacking proven by hit-testing (the pill's centre resolves inside the pill, a point over the sheet resolves to the backdrop), a real tap on the backdrop changing nothing (pill up, run untouched, sheet open), and the backdrop gone with the pill on both answers, at both doors. drive210 carries one recorded premise update (its route-switch section's scrim-free rationale; no assertion changed).

Rollback: a revert PR through the gate that restores the Beta 1.256 behaviour under a new version, Beta 1.258 — the label goes up, never back, so every phone that took 1.257 receives the rollback (DEVELOPMENT_RULES.md section 5).

Editorial: this entry; What's New replaced with the Beta 1.257 entry; the #ver label reads Beta 1.257. plus no maintenance PRs since Beta 1.256.
