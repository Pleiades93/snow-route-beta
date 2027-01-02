# Surface Map

Every surface the app can put in front of the user, its snow status,
and the rule that governs it. Seeded from the snow surface census of
2026-11-26 (Beta 1.300 tree) and updated by the round that lands a
surface change - briefs reference this map when a change touches a
surface.

Beta 1.356 (2027-01-01) rejects conflicting GPS repeats at low speed,
warns when an old tab loses run ownership and reports unreadable photos.
A launch can serve the full page directly if the cache is unavailable.
Snow, menu layout and map styling stay unchanged.

Beta 1.355 (2027-01-01) uses measurement time for recorded movement
and keeps conflicting repeats from moving the live dot during travel.
Launch, snow, menus and layout stay unchanged.

Beta 1.354 (2027-01-01) changes recorded distances, route registration
after deletion and retirement migration. The live dot, launch, snow,
menus and layout stay unchanged. About shows the updated release notes.

Leftovers round (2027-01-01) - Beta 1.353 tidies the
route-instance records below the surface: the archived
generations a deletion retires now live in one record
per route instead of one storage key per retirement,
folded in at launch with every fence intact, so the
key count stops growing while no retired generation
loses its lock-out. Routes created before generations
existed gain one at first launch through the creation
mint itself - data untouched, two tabs converging on
the first writer's generation - and a route whose
deletion is still pending is skipped until that
record resolves. The gain is verified against the
stored record first: a replacement landing during the
launch read is never adopted onto the older copy, and
two copies holding different routes never share one.
A copy that cannot take the new generation keeps the
route exactly as it was for that launch; the next
launch retries. A route open on screen when the
launch reaches it is left alone until a later launch.
Two launches racing the same older route settle on
the one generation both copies carry. If the update
cannot land in both copies, it is taken back out of
the one it reached - and only out of the entry that
launch itself wrote. A route replaced by a newer
one during that first pass is never given the older
route's generation. A route opened during that
first pass keeps working: it takes the new
generation as its own. An update that landed in one
copy is never taken back out of the other on a
guessed failure. A generation is only ever written
onto the route it was verified on. A copy that
cannot be read at launch is never treated as
missing: the update waits for a later launch. A
copy written by an older build during launch
itself is brought onto the same generation
before the launch finishes judging it. A
record that cannot be read at launch is left
exactly as it stands, never rebuilt from a
partial read. If a copy that arrived during
launch cannot be brought onto the new
generation, the update is undone instead of
leaving the two copies disagreeing. The newest
archived generation also keeps its own key, so a
copy still running the older build keeps its
lock-out for the latest retirement; each
retirement moves that key forward. Every
retirement is also kept beside the record under
its own key, so a launch folding an older copy's
record over a newer retirement cannot lose it:
the next launch restores it to the record, and
until then the separate copy still locks the
route out. A launch whose final check on an
older copy cannot be read asks once more before
judging: a copy the second read can see is
brought onto the anchored generation, and only
a home that stays unreadable leaves the route
without the new generation in that launch's
hands. Where the generation also landed in the
older copy it stays landed in both for the next
launch to take up; where it never reached the
older copy it is taken back out of the store
copy, so the two never disagree. A
retirement whose record cannot be written keeps
the separate copy it already had: only a copy
the retirement itself just made is taken back.
A write to the older copy is judged the same
way when its first check cannot see it: the
check asks once more, and a write that landed
still counts, so the launch finishes the update
instead of leaving the two copies carrying
different generations. A generation standing
in a copy is only ever replaced by the one
that launch verified: a route recreated during
the launch read, however alike it looks, keeps
its own generation in both copies and in the
witness, and the older generation is never
stamped over it. No new screens, layout changes or
launch changes.

Leftovers round (2026-12-31) - Beta 1.352 restores the
stop-then-resume shape below the surface: sparse travel
confirmed at a point (a stop-arrival) and then continued
from that same point counts as one continuous run - the
confirmation hands the leg into the point forward as the
continuity evidence at its measured interval, dwell
readings at the point leave that evidence standing, and
the onward leg prices without opening a segment. A
reading that reports itself stopped still routes
nowhere past a confirmed point: it becomes an excursion
that cancels on return and never moves the anchor. No
new screens, layout changes or launch changes.

Repair-guide round 2 (2026-12-30) - Beta 1.351 hardens
route deletion below the surface: a deletion first writes
and verifies a pending record that fences every writer of
the instance being deleted, so a failed tombstone write
can no longer leave an old tab able to save or flush the
wiped slots back. An interrupted deletion is reconciled
at the next launch: finished when the definition is gone,
aborted when the original stands, and a replacement at
the same id keeps its data while only the old generation
retires. A later deletion at the same id first retires an
earlier deletion's generation durably, so its fence is
never overwritten blind, and the recovery re-reads both
homes last-word before wiping anything. A record young
enough to belong to a deletion still running is never
cleared by another launch, and a record beside a
replacement clears only once the old generation's
retirement verifies. A deletion that finds a
replacement standing where it already removed the
original retires the removed generation before its
fence clears. A deletion that finds another
generation's pending record standing settles it first:
that generation retires through its own retired key
only once both homes prove it gone, and the deletion
does not proceed while it still stands in either.
A retry that finds its generation gone from both
homes - the store empty of it or holding a
replacement - retires the generation before its
fence clears, and a pending record that cannot be
read blocks a deletion outright rather than reading
as absent.
Both store-outcome retries re-read both
homes after the picker refresh: a target
restored into either home during the
removal or the refresh, or a home that
can no longer be read, is never retired.
Every retirement written after a wait is
rechecked against both homes first, the
legacy home read last, after the store
read, so no wait stands between the
final read and the marker, and whether
a replacement survives is derived from
those final reads, never assumed from
before them.
A settlement that finds the standing record changed
while it read the homes refuses, leaving the newer
fence untouched.
A delete whose legacy cleanup cannot be
verified restores the definition, and only
a landed restore ends it as intact: an
unlanded one keeps the fence.
A retry that cannot read the home it must
judge, or that finds a different instance
standing in the legacy home, keeps its
pending record and clears nothing, and
reconciliation judges a pending deletion
only on fresh reads of both homes:
a failed fresh read keeps the fence for a
later launch rather than judging from the
launch's first snapshot, and a record
written while those reads were in flight
is judged on a last-word re-read, a
generation is retired only once it stands
in neither home - judged from the same
last-word state that found it, and a
retirement resting on the first reads is
confirmed on a last-word re-read before
the marker is written - and a
generation-less
retirement is never written over a
standing generation-less replacement:
the shared marker cannot tell those
generations apart, so the fence is kept
until a later launch resolves it.
The pending record clears only once the
retirement and the slot wipe both verify;
an unverified wipe keeps it, and the next
launch retries the cleanup - and a retry
that finds the cleanup unfinished keeps
the record for that same retry, as does a
last-word read that fails before the wipe.
No new screens,
layout changes or launch changes.

Repair-guide round (2026-12-30) - Beta 1.350 makes a
redelivered GPS measurement inert: a duplicate callback
changes no recording decision, consumes no continuity
evidence, raises no weak-fix doubt, and cannot cancel a
pending candidate. Sparse movement keeps its first leg:
a credible following reading confirms a turn, a brake, a
stop-arrival or an out-and-back as continuous travel
inside the gap window - and never for a reading that
reported itself stopped - instead of opening a new
segment, while a genuine gap or
a weak fix still confirms like a reacquisition. No new
screens, layout changes or launch changes.

Beta 1.349 refreshes the existing What’s New text. The pending
photo removal stays out of later note edits. The recording filter
retains corroborated sparse travel, and a fix reporting the
device stopped never prices a leg through it. Coverage checks include changes
made without a revision bump. Earlier route retirements remain in
force. No new screens, layout changes or launch changes.

Audit fix round (2026-12-29) - Beta 1.348 fixes the six
confirmed findings of the 1.347 audit. No new surface, no
layout change; three notes touch what the user is told.
(1) The photo-delete failure banner now judges the stored
record the way startup recovery will: when the reference
is already gone from storage it reads "Delete pending -
The photo will be removed on reload" (the recovery
completes the delete, as it always did); where the
reference stands it still reads "Delete not saved".
(2) A plain JSON or pasted-text backup now gets the
package path's photo disclosure: referenced photos are
judged against the phone's copies first, and any missing
or unreadable one is disclosed on the same two-button
decision pop-up before anything restores; a fully
covered plain restore shows no pop-up. (3) The offline
download report and Status now agree with a decode test
for image bodies: an undecodable body under an image
name counts as kept from before, never as refreshed.
Everything else is below the surface: the pagehide
coverage flush takes the same revision-and-board
decision as a full save; a verified route delete leaves
a durable tombstone retiring its generation, so a stale
tab of that generation can neither save nor flush the
wiped slots back (a recreated generation is unaffected);
and the GPS recording decision hardens three edges - a
fix stamped no later than its anchor never commits at a
new position, a sub-jump displacement after more than
half the gap silence must confirm like a reacquisition,
and an envelope commit under doubt beyond the coverage
radius records the anchor's position instead of pricing
the displacement. Review fix-up (same round): a plain
backup without the backup envelope keeps the planner's
silent refusal - no disclosure precedes a restore that
cannot proceed.

Repair-plan round (2026-12-26) - Beta 1.347 fixes the seven
confirmed 1.345-assessment areas at their causes. Two surface
notes, no new surface and no layout change. (1) The restore
flow gains a question it did not have: when a backup photo
cannot be restored as-is (missing, empty, undecodable, or the
phone's own copy unreadable), the existing two-button decision
pop-up (the shared #confirmPill, Cancel / Restore anyway)
discloses the counts BEFORE the restore commits - closing
the Backup takeover first, since the menu sits above the
confirm layer - and the
existing restore report banner gains two possible lines -
photos kept from the phone and photos that could not be
restored. A fully usable backup shows no pop-up, exactly as
before. (2) The note editor gains a draft-recovery row inside
its existing card: when a kept draft exists for the street, a
dashed row under the editor shows the draft text with Use
draft and Discard buttons; the editor itself now always opens
on the saved note, and opening, leaving or re-rendering never
commits a draft. Everything else is below the surface: route
generation + revision fencing on every durable writer (a
save counts as saved only once the revision counter itself
has landed, and a
restore advances the slot revision past live sessions and
re-checks scoped storage (the slot revision included) after
its staged photo writes, so a
concurrent save aborts it; after a revision conflict the
banner's recovery action - re-picking the route - now truly
reloads it, and a kept draft retires only against the
persisted note; board conflicts judge content, so an absent
board and its materialized empty form never conflict, and a
completed board's done-time stamps count the same whether a
sides record carries them or the loader still has to inherit
them, and a pieces list of the wrong length counts as the
board the loader derives from done; a route delete re-reads both definition
homes after its last await, so a recreation landing in any
window of the delete survives whole; a photo file lost from
the phone is recovered by its backup under the original id,
and a generation-stale re-pick reloads the stored route
definition (any pick whose entry's generation trails the
announced one refreshes from the store first); a recovered photo id is written create-only, so
a usable copy saved by another tab during the restore is
never overwritten (a different usable one sends the incoming
copy to a fresh id, references remapped; an unusable one is re-validated and
replaced only while it is still the inspected copy when the
write lands - a copy changed during the decode is judged on
its own terms, and one that keeps changing fails the restore
rather than being overwritten; every staged, reused or substituted photo is
re-proven present before
any reference commits, and scoped storage is compared again
after that revalidation); a newer pick cancels a pending stale-route
refresh instead of being overridden by it), the
cross-tab witness reconciles only against fresh store AND
legacy reads (an announcement landing during a read always wins;
announcements live on one key per route, so concurrent ones
never erase each other),
and photo reclamation defers while the route inventory is
incomplete; the sweep inventories files before scanning and
proves ownership twice, refreshes the route inventory from
both definition stores first (an unreadable one certifies
nothing), defers to any tab's fresh write leases
(one key per writer - restores, attachments and the demo
seed each hold their own; an attachment's reference is
inserted only after its file revalidates; re-checked after the scans and before every deletion),
and runs 8 s after boot so it never
contends with the intro; a queued run establishes the same
membership from both definition stores without rebuilding
the picker, ownership is proven a third time after the
definition inventory is re-read, an inventory that changed
mid-proof restarts the proof with the new membership adopted
(only a moving inventory defers), calls during a pass owe
one more pass and await the chain, and a picker refresh that
preserves unknown routes replaces a stored route's row in
place rather than duplicating it), durable
photo-delete operations with a global ownership reclaimer,
the GPS recording decision (display smoothing unchanged;
a confirmed displacement opens its segment at the candidate
fix itself, plausible-speed travel commits outright at any
radius, a sub-second displacement beyond a second's travel
still proves itself, and sustained fast travel keeps recording), and
the offline pack assessment (the download completion line now
also names refreshed vs kept-from-before counts, in the same
line and style; the download also refuses a response declared
as HTML before reading its body, so a maintenance page is
never weighed as a map file; a mapped entry weighs from its
persisted size with no body read (only unmapped entries are
body-judged, and the completion census re-measures); the 250 MB budget now counts a
retained unreadable entry at its persisted weight (the
weight itself persists across presses, and
replacing one charges only the size delta), and
migration stops charging for an entry it just deleted;
an invalid entry whose deletion fails keeps its weight,
an unreadable entry is judged and replaced rather than
aborting the migration, and a backup photo counts as kept
on the phone only when
the phone can actually decode it).

Rework on the repair-plan round (2026-12-27) - no surface,
element or layout changed; four below-the-surface timings
were corrected to the contracts the app already had. A
restore whose plan touches no photos or packs commits in
the same tick it starts (the revision fence still aborts a
restore whose scoped storage genuinely moved). A photo or
clean delete now runs the global ownership scan as part of
the delete itself, so bytes whose last owner is gone are
reclaimed within the operation, not at the next boot. The
boot pack sweep only adds stored routes to the picker; it
no longer seats out a pack that exists only in memory. And
pack migration's completion check exempts one case: an
entry absent from the pack whose only browsing-cache copy
is proven invalid cannot block completion, since only a
fresh download can cure it. Pack migration also honours
the size map again: an entry whose size an earlier judging
pass persisted is counted from that record without
re-reading its body, in the copy loop and the completion
check alike; only entries with no persisted size are
body-judged, as the repair round designed. And when a
recovered photo's ID is taken by a different photo while
the restore stages, only the backup's own references move
to the fresh ID - a reference the phone already had keeps
naming the photo now under the taken ID - and the fresh
copy is re-proven before the references land, so a copy
swept mid-restore is staged again rather than left
dangling. The photo ownership scan also covers routes
whose stored definition cannot currently render: their
saved references still protect their photos from
reclamation. And an invalid file whose deletion fails
during a download's weigh-in keeps its weight charged
against the storage cap until a deletion lands. The boot
sweep also re-proves the route inventory after its
scans: a route another tab commits while the sweep is
working defers that sweep instead of losing its photos
to a stale owner list.

Repair-plan rework 2 (2026-12-27) - the reclamation pass
now adopts its membership snapshot from its own freshest
store read in sweep mode too, not only on the queued
path: a route another tab restored between the picker
refresh and that read is enumerated by the ownership
scans like any other, instead of standing in the
inventory while its photos went unscanned. And a landed
coverage flush now moves the flushing session's own
conflict baseline with it: after another tab's note
save, the recording tab's disjoint note edit still
merges, instead of its own flushed coverage reading as
a foreign board change that refused the save. Photo ids
now carry a random tail, so two tabs cannot mint the
same id in the same millisecond; and a restore's
remapped photos reserve their fresh ids create-only -
a mint that collides with a resident photo is
re-rolled, never written over it. The offline pack now
keeps byte accounting and body validity apart: a
persisted size never proves a body, only an actual
assessment does, and migration flags written before
this separation are not honoured - the first boot
re-verifies the pack once. A session that falls back
to the legacy keys keeps its revision counter on the
live slot's key, so its own saves are not misread as
another tab's move. Finishing a clean now resolves
another tab's save first: a disjoint change is merged
before the finish commits, and a real board conflict
stops the finish before anything is archived. Photo
reclamation now also watches a lease epoch: a restore
that takes its lease, commits a reference and releases
it while a reclaim pass is proving ownership defers
the rest of that pass, instead of losing the newly
referenced file. A save that lands only part of its
board now counts the landed fields as its own for the
next conflict judgement, so a retry is not refused
over its own writes. The same adoption covers the
notes: a save whose notes landed but whose counter
failed counts those notes as its own at the next
judgement. And when a restore's staged photo is
displaced at the last moment, only the imported
references move to the fresh copy: a resident
reference is now recognised by its own clean and
street, not by its photo's id alone. Both shapes are
walked to find them: the live notes and each
archived clean. Re-picking the route you are on
after another tab's save no longer throws away this
session's unsaved recording: the pending writes land
first, and only a replaced route instance skips
that. And a pack migration no longer certifies the
pack while one of its files is unusable, even when
no replacement copy exists. Each reclaim deletion also re-checks that protection at the moment it runs, so a reference committed while the deletion was waiting for the database still keeps its file.

CI determinism round (2026-12-26) - Beta 1.346 bounds the
Settings update check's version probe (parts/app4.js,
probeServedVer): the probe now bounds itself with a 30 s
abort for every caller (the Settings check and the boot
check), so a server that never answers lands the System
Health version row on its existing "could not check" state
instead of leaving the check running forever. No surface,
element or layout changed; the row's states and wording are
the ones already mapped.

Assessment fixes round 2, CI rework 2 (2026-12-24) - a stale
session's kept note draft (parts/app3.js, setNoteText) now
mirrors the user's latest edit exactly: clearing the note text
in a session whose saves are refused clears the kept draft
too, instead of bringing the discarded words back when the
note reopens. The receipts the earlier rework staled were
re-observed under their named mutations on the final tree.
No surface, element or layout changed.

Assessment fixes round 2, CI rework (2026-12-24) - the suspect-
reacquisition test in acceptFix (parts/app3.js) now measures a
far fix from the last trusted raw fix instead of the run's
smoothed recorded end: the smoothed point lags further behind
on every fix of a steady drive, so genuine travel eventually
presented as a jump and was held back unrecorded (drive133 and
drive168 under CI pacing). A restored run with no trusted fix
this session still measures from its recorded end. The backup
round-trip check (drive184) now judges a restored route's
content field-for-field and its creation generation as a fresh
mint, matching the restore contract. No surface, element or
layout changed.

Assessment fixes round 2 (2026-12-24) - Beta 1.345 closes the
eight confirmed findings of the 1.344 post-fix assessment. Route
deletion compares both storage homes and a per-instance creation
generation before removing anything; a stale session's saves are
refused and its note edits are kept as recoverable drafts, which
the note editor prefills for that street. GPS recovery is armed
by measurement time rather than display timing, and a suspect
reacquisition earns no distance or street credit until a later
fix confirms it. Photo deletion re-saves the restored reference
when a sibling write fails, and photo bytes are reclaimed only
when no live or archived entry still references them. Offline
status counts only response bodies that are not HTML, and the
preload refuses an HTML response outright. Backup restore counts
unreadable or empty photo copies as missing, through the same
predicate the export path uses. No surface, element or layout
changed. (Codex round, same day: the route picker's row pick now
reaches loadRoute for a same-id pick, so a stale session reloads
the current instance instead of sitting unrecoverable behind the
closed menu - the picker's visible behaviour is otherwise
unchanged. Codex round 2, same day: that reload no longer flushes
the outgoing session's pending run records first - they belong to
the superseded instance - so the recovery cannot overwrite the
replacement instance's records on its way in.)

Garden close-out (2026-12-23) - The last 12 blocked clone-list
entries exempted by name under Andrew's delegated judgment
(keyframes, context mismatches, noop-seats, doorway residuals,
stampTabIcon), recorded as named exemptions in the clone
baseline with their reasons. No surface, element or behaviour
changed.

Garden strikes (2026-12-23) - Two clone-list entries struck as
false pairs on Andrew's ruling (the segLenM pair and the
() => res(null) callback triple), recorded as named strike
exemptions in the clone baseline with their reasons. No
surface, element or behaviour changed.

Garden pinned programme batch E (2026-12-23) - The JavaScript
pinned clone pairs extracted under Andrew's order: one abort
callback for the create fetch's cap and stall timers, one
nonZero predicate for streetHalf and boardHasMarks, one
threeNum fill for completeStreet and the restore derivation,
the photo preview's Back and X registered straight on
closePhotoPreview, one CLEAN.streetKeysOf for the clean count
and detail order. A swept-input behaviour probe over the
shipped functions (fetch timers, piece values, restore
derivations, preview exits, clean histories) read identical
output before and after; five proofs and four registry probes
were re-pinned at full strength and mutation-convicted. No
surface, element or behaviour changed.

Garden pinned programme batch D (2026-12-23) - The selection
pop-up and confirmation pill's pinned clone pairs grouped under
Andrew's order: the note button's icon rules (svg and img forms),
the two mark buttons' night mint, the status line and confirm
sub-line's night grey. A full computed-style census driving each
seat in its own states (the note icon in both forms the app
writes, the mark button default, not-done and disabled, day and
night) read every face identical before and after; two proofs
were re-pinned at full strength and mutation-convicted. No
surface, element or behaviour changed.

Garden pinned programme batch C (2026-12-23) - The create flow's
pinned clone pairs grouped under Andrew's order: the city and
pick result rows' entrance rule, the pick and strip sub-labels,
both stages' pill colourways, the selection card's text block
into the shared flex group. A full computed-style census driving
each seat as the app builds it (day and night, the entrance rows
read at animation rest) read every face identical before and
after; six proofs and seven registry probes were re-pinned at
full strength and mutation-convicted. No surface, element or
behaviour changed.

Garden pinned programme batch B (2026-12-23) — The four solo
display:none rules folded into the shared display:none group under
Andrew's order: the brand layer's cut, the city-list arrow's gone
form, the routes menu's non-tab close suppression, the empty
preload status line. A full computed-style census driving each
hidden state as the app drives it (day and night) read every face
identical before and after; four registry probes and proof-1241
check 11 were re-pinned to the grouped text and mutation-convicted.
No surface, element or behaviour changed.

Garden pinned programme batch A (2026-12-22) — The seven proof-1226
:active clone pairs folded into three grouped rules under Andrew's
order: the centred pressables' composed shrink, the soft-fill hold
(menu pills, cards, route rows) and the solid hold (primary pill,
dropdown load). A full computed-style census in the real pressed
state (real pointer presses, day and night) read every affected
face identical before and after; proof-1226 and three registry
probes were re-pinned to the grouped texts and mutation-convicted.
No surface, element or behaviour changed.

Garden pinned pairs (2026-12-22) — Two clone-paired CSS rules folded
into shared grouped rules under Andrew's order: the create search
input's night white joins #filters button.on in one rule, and
#selBtn's flex joins the selAllBtn/rmBtn group (the batch-11 note's
proof-pinned #selBtn solo stands no longer). A full computed-style
census read every affected face identical before and after; the
pinning proofs and probe were re-pinned to the grouped texts and
mutation-convicted. No surface, element or behaviour changed.

Audit 08 (2026-12-21) — Previous cleans uses the displayed street list for its count. Layout and order stay unchanged. No new snow surfaces.

Audit 07 (2026-12-21) — Closed photo grids and replaced previews ignore pending image loads. No new snow surfaces.

Audit 06 (2026-12-21) — Map updates skip repeated empty selections. The first clear and layer order stay unchanged. No new snow surfaces.

Audit 05 (2026-12-21) — Route saves reuse boundary calculations. The picker and saved route format stay unchanged. No new snow surfaces.

Audit 04 (2026-12-21) — A weak fix may move the location marker without adding distance or street coverage. No new snow surfaces.

Audit 03 (2026-12-21) — Offline map downloads and boot migration share a fresh route check. Status shows Unverified with the last saved date when the cache is unavailable. Automatic updates defer once work starts.
Takeover fix, same day: the preload record is again written on
every completed download attempt, including one that saved
nothing - the record is history, never proof of coverage.
Launch artwork and snow are unchanged.

ROUND 1.336 (2026-12-21) clarifies the existing Finish prompt
and history warnings. Refused plans and invalid pasted JSON stay
silent. Failed rollbacks retain their warnings. Takeover fix,
same day: backup file refusals (an unreadable package, unrelated
photos, a failed import) stay silent as well, matching the paste
doorway and the Beta 1.296 silence contract.
No new snow surfaces.

ROUND 1.335 (2026-12-21) uses existing banners for unsafe
route names and read failures. No new snow surfaces.

ROUND 1.334 (2026-12-20) adds a brief blue gradient before
the existing splash on worker-controlled iPhone launches.
The original snow, plow and route menu start together as before.
The first visit, forced update and recovery use the full page.
No new buttons, overlays or diagnostic labels appear.

ROUND 1.333 (2026-12-20) changes only the plow entrance
and its fade into the existing route menu. The decorative
#splashDraw shares the artwork box and never receives taps.
The blue background, #snowCv, menu timing and reduced-motion
launch stay the same.

ROUND 1.332 (Beta 1.332, 2026-12-10): no new
surfaces. The saved-clean detail's way back
moves: the "‹ Saved cleans" button leaves the
detail head, and a "‹ Back" button rides the
Pace title row at its right end, shown only
while the detail is open - its right inset
matches the Pace title's left inset, and its
arrow's ink copies the capital B's extent. The
detail's Started / Finished / Total elapsed
block is removed, and the sub-line beside the
date ends with the clean's total time (the
standing duration) instead of its finish time.
The summary pop-up and the PDF keep their own
meta lines, unchanged.

ROUND 1.331 (Beta 1.331, 2026-12-10): no new
surfaces. The Streets and Pace sheets now close
on an even ease-in-out curve (--ease-sheet-close)
at the same 420 ms - Andrew's pick from the
close-curve samples, after the 1.329
reversed-opening close still read slow on device.
A tap-away and a gentle swipe release share the
new curve; a thrown swipe still leaves on its
spring, and opening, dragging and the detent
settles are unchanged - motion only.

ROUND 1.330 (Beta 1.330, 2026-12-10): no new
surfaces. A sheet thrown shut by a fast swipe now
leaves at the finger's own speed - the release
velocity seeds the standing sheet spring on the
transform, so the swipe no longer brakes into the
tap-away glide. A gentle release and the tap-away
itself keep the 1.329 reversed-opening close, and
the detent settles are unchanged - motion only.
Grabbing a sheet again mid-throw catches it at its
live position (the drag restarts from the spring's
live offset), and the throw's landing seats the
closed offset so no part of the sheet reappears.

ROUND 1.329 (Beta 1.329, 2026-12-09): no new
surfaces. The Streets and Pace sheets now close
with the opening played in reverse - the same
420 ms on the open curve's exact time-flip
(--ease-open-flip), by tap and by swipe alike -
after the 1.328 open-curve close read almost
instant on device (that curve covers most of its
travel in the first fraction). Opening, dragging
and the detent settles are unchanged - motion
only.

ROUND 1.328 (Beta 1.328, 2026-12-09): no new
surfaces. The blue menus (Routes, Settings) no
longer animate out - closing one is instant, and
the snow field parks on the same flip (the exit
hold is gone); their opens are unchanged and
share one spec. The Streets and Pace sheets now
close on their opening's own motion spec (420 ms,
the open curve) by tap and by swipe alike - the
gesture spring exit is gone, so a swipe-away runs
the same close as a tap. A drag close keeps the
height the finger released at, even when the note
editor's cleanup runs first.

ROUND 1.327 (Beta 1.327, 2026-12-09): no new
surfaces. The photo preview's white X moves from the
photo's top middle to its bottom middle - same
surface, same exit seats. The blue menus (Routes,
Settings) and the Streets and Pace sheets now close
as the mirror of their opening (the flipped curve;
the menus' snow field stays for the whole exit and
then cuts) - motion only. The sheets' grab zone
reaches the display line under the title - a
hit-area change, visually unchanged. The speed
circle grows to 80 px at its unchanged top-left
seat. The title line (#stats) drops its started bit
while a clean runs. The street rows' press loses
its ungated :active painter; the gated pressOn
class is the only painter.

PACE FIX ROUND (Beta 1.326, 2026-12-08): no new
surfaces. The Pace sheet loses two idle-only texts -
the reference line under its stats and the halfway
caption under Progress by group (the bars keep their
dashed marker) - and its saved-clean rows restyle the
duration (long form, the group-count blue). The title
line (#stats) drops its pace rate in every state. The
photo preview's X now returns to the invoking seat
from every seat, the saved-clean detail included - an
exit-stack fix, no surface change. The Streets sheet's
note editor no longer focuses its text box on open -
a behaviour fix, no surface change. Review fixes on
the same PR: the two duration formatters composed
into one core, and the two keyboard drives re-staged
so the reader's tap raises the keyboard - no surface
changed by either. Second review fix: the composed
core first took the name of an existing one-argument
formatter and shadowed it; it is renamed, and the
ETA text's drive check now rejects a corrupted read.
Third review fix: the round's last two attribution
comments trimmed to the why alone. Fourth: the two
keyboard-staging comments in the re-staged drives
trimmed the same way.

SUMMARY PHASE (Beta 1.325, 2026-12-07; review fixes
same round: stretches count across the whole sides
journal, a noted-only photo delete refreshes the
detail's photo total in place, long PDF notes flow
across pages, a failed share falls back to a
download, PDF photos draw at their own aspect, and
a long route name wraps in the PDF heading): one new
surface - the end-of-night summary pop-up (#sumModal),
a decision-style modal in the finish family (card face
over the dim + blur backdrop; no snow, not a blue menu),
shown after Finish clean is confirmed. The past-clean
detail keeps its existing Pace-sheet seat and changes
form only (the summary's layout, no evidence block).
The photo preview gains the white X exit at the photo's
top middle (Andrew's ruling) - no surface change. The
PDF share is a generated document, not a surface.

PHOTO PROOF PHASE (Beta 1.324, 2026-12-07): one new
surface - the photo preview (#photoView), a full-screen
photo surface on a fixed near-black ground (a photo is
judged against black, not the app theme; no snow, not a
blue menu). The photo section itself (.phSec) lives
inside two existing surfaces - the Streets sheet's note
editor and the note modal - and adds no surface of its
own. The hidden file field (#phFile) is never painted.
Map reviewed; the not-blue table gains the preview row.
Gate fix on the same PR: the photo save failure banner
was reworded off the retired storage-problem family
(proof-1225's fence) - no surface changed by the fix.
Codex fix round on the same PR: capture and seed commits
now revalidate their home route/clean at the write, a
cancelled picker releases the capture guard, and the two
backup doors share one ZIP hand-off - no surface changed.
Codex round 2 on the same PR: an archived photo's deletion
now persists through the history repository (its raw twin
is synced before the save), and the GPS fix is captured
at the capture moment - no surface changed.

GLOW FIX ROUND 2 (Beta 1.323, 2026-12-02): the create
flow's paints change size, not shape. The draft line family
(casing, chosen, active, dim) now rides the basemap
residential street's own width curve at every zoom instead
of holding at its z15 size, and the create glow seat is
built from that curve by the same recipe as the route seat
(line width plus the tapered margins), so the glow stays
relative to the line at max zoom. No surface, element or
snow status changed - only the create paints' widths.
Map reviewed; no table update needed beyond this note.

GLOW PHASE (Beta 1.322, 2026-12-01): two glow paints change
under the existing surfaces. The in-route selection glow now
covers a selected stretch's feathered tips (it stopped at the
solid line before), and the create flow's trim glow is the
engine's own selection-glow stack in a second seat (crGlow
source, cr-glow layers) in place of the deleted metre-built
WebGL shader, so it matches the route glow at every zoom. The
fix rounds on the same PR: the create seat also installs before
any route loads (a cold-start create session, deferring safely
while the map style is still loading), both seats share
one breathing lifecycle and one glow paint spec, and the
in-route glow is cut at boundary joins exactly like the paint
(the pre-split line overshot some joins). No surface, element or snow
status changed - only the glow paint beneath the map surfaces.
Map reviewed; no table update needed beyond this note.

GARDEN DUTY (2026-12-01): clone burn-down in the paint
engine and the create flow - junctionPairs' private bridge
veto copy deleted (its calls run through pathBadNear) and
computeBoundaryEnds' interpolation copy deleted (atD
delegates to sliceLine). No surface, element or behaviour
changed. Map reviewed; no update needed beyond this note.

GARDEN DUTY (2026-12-16): clone burn-down - endsPtSeg's
private point-to-segment body deleted (it delegates to
ptSegM), the selection pop-up's and confirmation pill's
identical night rules grouped into one shared rule, and
clipOne's two wall-crossing copies extracted into one
shared helper. No surface, element or behaviour changed.
Map reviewed; no update needed beyond this note.

GARDEN DOORWAY (2026-12-17): the blocked pair from the
2026-12-16 batch - the boundary splitter's private
interpolation copy deleted; its cuts and sliceLine's now
run through one shared linePtAt, which the engine reads
through GL_HOST (the engine surface grows to 16 names).
No surface, element or behaviour changed. Map reviewed;
no update needed beyond this note.

GARDEN CAMPAIGN BATCH 11 (2026-12-18): clone burn-down -
the done-timestamp chain shared as doneTsSorted plus
validTs in app1 (buildSnap, buildReport, dur), the id
predicate shared as idEq in app1 (glUnifyLabels,
countUnknownNames), the drag velocity window read
shared as velWindowSample in app1 (sheet drag, create
panel drag), the note-entry hunt shared as isNoteEntry
in app3, the junction predicate isB local to
clipEndAtJunction and the sameRoadAs factory in
engine.js, and two flex:1 rules grouped in head.html
(the proof-pinned #selBtn solo stands). No surface,
element or behaviour changed. Map reviewed; no update
needed beyond this note. A review pass then compacted
the helper declarations (parts net +12 to +7) and
re-voiced the new proofs' headers as rationales; the
surfaces above are unchanged by it.

GARDEN CAMPAIGN BATCH 12 (2026-12-18): clone burn-down -
the worker-control race shared as swControlWaitBounded
in app4 (the preload wait, the boot warm wait), the
settings Back landing shared as backToSetMain in app4
(job, status, about), the route-menu Back landing
shared as backToRmMain in app2 (both Back buttons on
one grouped registration),
the cache-request url read shared as reqUrl in app4
(packState, migratePack), and the zero fill shared as
zeroNum in app1 (zeroMarks, clearedSides, clearStreet,
the create sorter fallback, the snow stubs). No
surface, element or behaviour changed. Map reviewed;
no update needed beyond this note.

REDUCED-MOTION REFORMAT (2026-12-18): the first
prefers-reduced-motion block in head.html, written as
one 2,334-char line, spread into the one-rule-per-line
layout the rest of the sheet uses - the parsed rule
set is byte-identical before and after (12 rules, same
selectors, declarations and order), so the clone
pairs inside it are reachable by the garden batches
at last. Six over-limit comments were trimmed to
their reason under the limits judge. No surface,
element or behaviour changed. Map reviewed; no update
needed beyond this note.

GARDEN CAMPAIGN BATCH 13 (2026-12-18): clone burn-down -
the pack writers' turn deferred shared as one nested
deferred in app5's takePackWriteTurn (the Web Lock
branch's two gates and the chain fallback's gate), the
muted family colour fn seated once as muGreen in
engine.js buildFamilies (bands, edges, fills), and the
sector index mapper shared as crPartIdxs in create-pick
(chosenSet, the Entire road seat; the engine keeps its
own copy behind the doorway). No surface, element or
behaviour changed. Map reviewed; no update needed
beyond this note.

GARDEN CAMPAIGN BATCH 14 (2026-12-18): clone burn-down -
the first reduced-motion block's three unpinned
transition:none rules (the brand layer, the route-row
and dropdown group, the city results) grouped into one
shared rule; the registry- and proof-pinned rules in
the block stand byte-exact, and proof-rerun-css-batch
gained rendered witnesses for the grouped overrides.
No surface, element or behaviour changed. Map
reviewed; no update needed beyond this note.

GARDEN CAMPAIGN BATCH 16 (2026-12-18): clone burn-down -
the second reduced-motion block's seven unpinned
transition:none rules (the sheets, the confirm backdrop,
the count fill, the settings switch, the city list
arrow, the filters pill and the press group) grouped
into one shared rule; the block's animation and display
rules stand byte-exact, and proof-rm-witnesses' rendered
reads guard the grouped overrides. In create-pick, the
city results fill is shared as crCityFillRows across
the type-ahead and the online search, and the failed
search's clear rides crCityBoxWipe. No surface,
element or behaviour changed. Map reviewed; no update
needed beyond this note.

GARDEN CAMPAIGN BATCH 17 (2026-12-18): clone burn-down -
the pack predicate p => p.id === id shared as the
existing idEq factory in app1 across its eight seats:
the restore planner's two lookups (app4), the route
pick, delete ask and delete (app5), and the pack
registration seats - the legacy merge, the store read's
dedupe and the route-id mint (create-packs). The
cluster's executing guard is proof-route-lookup, which
gains a pick case and two boot-registration cases for
the seats no check discriminated. No surface, element
or behaviour changed. Map reviewed; no update needed
beyond this note.

GARDEN CAMPAIGN BATCH 18 (2026-12-18): clone burn-down -
the last unsurveyed leftovers. create-pick's crLineLen
retires its cloned segment sum onto app1's segLenM as a
doorway (the name and every call site stay, including
the registry-pinned seed-lens line), and dpMedian's
inline sort comparator rides app1's shared cmpAsc;
proof-dp-median joins the proof roster for the median
seat, which no executing check covered. The survey also
closed the display:none family's ten internal pairs and
the remaining small JS pairs as blocked (verbatim pins,
the segLenM exemption, doorway residuals) - recorded in
the garden state. No surface, element or behaviour
changed. Map reviewed; no update needed beyond this
note.

GARDEN CAMPAIGN BATCH 19 (2026-12-19): clone burn-down -
the reduced-motion families fold into two shared rules
in the second block: the six transition seats (the
routes menu and its panes, the settings menu, the brand
layer, the route rows and dropdown, the city results,
the create rows' exit) join the sheet group's rule, and
the seven animation seats (the modals and their cards,
the confirm pill, the selection pop, the map note, the
city and create rows, the create card) share one rule.
The first block keeps only the splash icon and skeleton
rules, whose bodies are unique. Proof-modernisation
pass 2 freed the seats by replacing the verbatim pins
in proof-1234, proof-1236 and proof-1229 and the
registry's css-e02 probes with rendered witnesses in
proof-rm-witnesses, which also gains ten cases for the
seats that had no gate-run guard. No surface, element
or behaviour changed. Map reviewed; no update needed
beyond this note.

GARDEN CAMPAIGN BATCH 10 (2026-12-18): clone burn-down -
the empty callback () => {} shared as noop in app1 across
seven seats in app3, app4 and app5 (five promise catches
and the preload/migration release placeholders; the
service-worker update catch keeps its inline body under
proof-1274's pin), and the engine's .map(e => e.n) name
extraction shared as endName in engine.js across seven
seats. No surface, element or behaviour changed. Map
reviewed; no update needed beyond this note.

GARDEN CAMPAIGN BATCH 9 (2026-12-17): clone burn-down -
the brand layer's .off/.parked display rule grouped into
the shared display:none rule in head.html, the Settings
menu's two close listeners sharing one closeSetMenu in
app4, the last-resort repair's quadrant predicate seated
once as inQuad in engine.js, and the ascending sort
comparator shared as cmpAsc in app1 across eight seats in
app1, app3, app4 and create-pick (the engine keeps its own
copy behind the doorway). No surface, element or behaviour
changed. Map reviewed; no update needed beyond this note.

GARDEN CAMPAIGN BATCH 8 (2026-12-17): clone burn-down -
the seven .on display rules in head.html grouped into
two rules by value (display:block for the storage
warning, the export progress bar and the city results
card; display:flex for the menu panes, the create bar,
its clear disc and the create sheets), and the city
results clear in create-pick extracted as one shared
helper. No surface, element or behaviour changed. Map
reviewed; no update needed beyond this note.

GARDEN CAMPAIGN BATCH 7 (2026-12-17): clone burn-down -
the nine solo display:none rules in head.html (the
hidden family) grouped into one rule seated after the
banner line's base rule. No surface, element or
behaviour changed. Map reviewed; no update needed
beyond this note.

GARDEN CAMPAIGN BATCH 6 (2026-12-17): clone burn-down -
the coordinate swap extracted to one shared helper in
app1 (swapLatLng), adopted by the reference layers in
app2 and by the sector tap, the glow sync and the draft
renderer in create-pick (the engine keeps its own copy
behind the doorway), and the six-decimal rounding shared
as one module-level r6 in create-packs by both end
computations. No surface, element or behaviour changed.
Map reviewed; no update needed beyond this note.

GARDEN CAMPAIGN BATCH 5 (2026-12-17): clone burn-down -
the cleared-board test extracted to one shared helper in
app1 (boardIsClear), the note editor's blur and Save button
share one flush in app2, the Settings job pane opener and
the status landing each extracted to one shared helper in
app4 (openJobPane, landOnStatus), the pack transaction's
error and abort settle through one handler in create-packs
(failTx), and eight CSS rules grouped (the tab and GPS
state colours, the night done-mint faces, the menu scroll
rules). No surface, element or behaviour changed. Map
reviewed; no update needed beyond this note.

GARDEN CAMPAIGN BATCH 4 (2026-12-17): clone burn-down -
the URL normalizer and the service-worker controller wait
each extracted to one shared helper in app4 (hrefOf,
swControlWait), the basemap font symbol list and Noto test
shared between the road labels and the create picker
(fontSyms, notoStack), the run builder shared between the
two end finders (makeRunsOf), the chain membership test
shared in the engine (partnerMem, with offsetLine on the
shared XYOf), one shared fail settle in the cache put and
one shared press release on the map, and four CSS rules
grouped (the night background, the sheet freeze, the menu
notrans freeze, the boot/creating chrome hide). No surface,
element or behaviour changed. Map reviewed; no update
needed beyond this note.

GARDEN CAMPAIGN BATCH 3 (2026-12-17): clone burn-down -
the engine's strand reversal and fade feature each extracted
to one shared helper (revStrand, fadeFeat), the keyboard
settle timer now passes the shared kbSync by reference, the
coverage box test extracted to one helper (crBoxKnown), and
eighteen duplicated CSS rule pairs grouped into shared
selectors (the night muted text colour across six seats,
the settings tick and What's New dot mint, the title-stack
and What's New list flex column, the create first-row
night tint). No surface, element or behaviour changed.
Map reviewed; no update needed beyond this note.

GARDEN CAMPAIGN BATCH 2 (2026-12-17): clone burn-down -
seventeen duplicated CSS rule bodies grouped into shared
selectors (the state-dot colours across the street rows,
clean rows and create dots, the night track colour on
#filters/.stBar/.gb-track, the night-mint dots, the 14px
note/camera icon box, the settings row and text rules, the
create pin and last-row rules). No surface, element or
behaviour changed. Map reviewed; no update needed beyond
this note.

GARDEN CAMPAIGN BATCH 1 (2026-12-17): clone burn-down -
the engine's sign test, proper-crossing test and
marked-side test each extracted to one shared helper
(signsAt, the existing properCross, sideMarkedNear),
clipOne's two axis projections folded into one factory,
and seven duplicated CSS rule bodies grouped into shared
selectors (the night glass on #count/#spdPill, the modal
and map-note rise/leave rules, the section-head, note-icon,
boot-frame and sun/moon hidden-state rules). No surface,
element or behaviour changed. Map reviewed; no update
needed beyond this note.

S1 type-safety round (2026-11-27): parts/ changed by JSDoc
annotation only - no surface, element or behaviour changed. Map
reviewed against the change; no update needed.
Stage 2a (app4, create-packs join the type check; data and app5
touched by a cast and whitespace only): same verdict, no update
needed.
Stage 2c (app5 joins the type check): same verdict, no update
needed.
Stage 2d (create-save joins the type check): same verdict, no
update needed.
Stage 3a (create-cache joins the type check): same verdict, no
update needed.
Stage 3b-i (create-fetch and create-citydata join the type
check): same verdict, no update needed.
Stage 3b-ii (create-pick joins the type check): same verdict,
no update needed.
Stage 3c (app2 joins the type check): same verdict, no update
needed.
Stage 3d (whatsnew and brand-snow join the type check): same
verdict, no update needed.
Stage 4 (strict-null gate wired for the storage files): same
verdict, no update needed.
S1-FINISH (app3 joins the type check and the strict-null storage
set): parts/ changed by JSDoc annotation plus two proven-dead
declarations deleted (app3's _fxEncodeEntry, app1's LS_GLOBAL.prep
key) - no surface, element or behaviour changed. Same verdict, no
update needed.
MOUND-FIX (Beta 1.302, 2026-11-27): the bank's paint in
brand-snow render() samples one grid step past the right edge
and closes off-canvas, so the crest is no longer sliced at the
edge. No surface, element or snow status changed; the wave
profile itself is byte-identical. Map reviewed; no update
needed beyond this note.
PINCH-FIX (Beta 1.303, 2026-11-27): page pinch-zoom is now
blocked at the gesture level on every surface except the map
(a document-level handler in app5.js), and the splash carries
touch-action: none. No surface, element or snow status
changed - the guard changes what a two-finger gesture does,
not what any surface shows. Map reviewed; no update needed
beyond this note.
S2 ROUND 1 (2026-11-27): openClean in app3.js is split into
its four sections (summary, street rows, noted-only rows,
delete control) as sibling functions in the same part. The
clean-detail surface inside the Pace sheet renders exactly
as before - same elements, order and values, pinned by
proof-1299. No surface, element or snow status changed.
Map reviewed; no update needed beyond this note.
SOLID SHEETS (Beta 1.304, 2026-11-27): the Streets and Pace
sheets (the .sheet faces in the table below) are fully
opaque in both themes - they wear the solid card colour and
carry no backdrop blur, so nothing behind them tints
through. The tab bar keeps its frosted card face by
Andrew's explicit pick, pinned by drive231. The table row
for the sheets is updated with this note.
S2 ROUND 2 (2026-11-27): addStack in engine.js is split
into its four sections (stack sources, paint layers,
selection layers, POI layers) as sibling functions in the
same part. The route layer stack builds exactly as before
- same layers, order and paint, pinned by proof-1300. No
surface, element or snow status changed. Map reviewed; no
update needed beyond this note.
S2 ROUND 3 (2026-11-27): addGpsLayers in app2.js is split
into its three sections (beam image, underlay layers,
puck layer) as sibling functions in the same part. The
GPS layers install exactly as before - same layers,
order and paint, pinned by proof-1301. No surface,
element or snow status changed. Map reviewed; no
update needed beyond this note.
S2 ROUND 4 (2026-11-27): lastResortConnect in engine.js
is split into its five sections (junction pair frame,
proper crossing, local fragment components, repair
candidates, junction repair vetoes) as sibling functions
in the same part. The junction repairs land exactly as
before - same landings, order and vetoes, pinned by
proof-1302. No surface, element or snow status changed.
Map reviewed; no update needed beyond this note.
S2 ROUND 5 (2026-11-27): mergeRestoreEntries in app4.js
is split into its four sections (run cluster, history,
fields, board) as sibling functions in the same part,
and its eight helper closures are hoisted to top-level
consts in the same part. The restore merge plans
exactly as before - same writes, order and refusals,
pinned by proof-1303. No surface, element or snow
status changed. Map reviewed; no update needed beyond
this note.
GF2 (Beta 1.305, 2026-11-28): the boot route picker arms
on the splash intro floor alone - the readiness gate
(style loaded + first tile) and its six-second escape are
deleted (parts/create-save.js); the boot tail always
lands before the floor, so a pick still lands whole. The route menu's main pane
and the Choose-a-route pane are reached sooner on a slow
or stalled connection; no surface, element or snow status
changed. The full snapshot-first survey is
docs/SNAPSHOT-FIRST.md. Map reviewed; no update needed
beyond this note.
GF3P4 (Beta 1.306, 2026-11-28): the boot update check
fires from the picker arm once the reveal settles instead
of at bundle eval (parts/app5.js, parts/create-save.js) -
the same probe, guard and silent reload; only its start
time moved out of the boot window. No surface, element or
snow status changed. Map reviewed; no update needed
beyond this note.
GF3P3 (Beta 1.307, 2026-11-28): the MapLibre library tag
loads async instead of parser-blocking (parts/head.html),
and bootMap waits for a late library in parts/app2.js,
surfacing a failure that never arrives through the map
note and the banner at 15 seconds; a route picked during
the wait is rebuilt and framed when the map is created. No surface,
element or snow status changed. Map reviewed; no update
needed beyond this note.
GF3P1 (Beta 1.308, 2026-11-28): the shipped bundle is
minified at build time (scripts/minify_bundle.py inside
scripts/build-pages.py); the parts sources carry only the
What's New line, and the shipped script is a mechanical
compaction of the same source. No surface, element or
snow status changed. Map reviewed; no update needed
beyond this note.
STARTUP (Beta 1.309, 2026-11-28): the boot tail fires at
bundle evaluation, so the map boots under the splash intro
(parts/app5.js); a small inline script in the page head
(parts/head.html) settles the day/night theme before first
paint, and the splash and its snow canvas claim the largest
screen height outright. No surface, element or snow status
changed; the splash, menus and map render as before, only
their start times and first-frame sizes moved. Map
reviewed; no update needed beyond this note.
FLICKER FIX (Beta 1.310, 2026-11-29): the bottom chrome
(#tabBar, #dock, #attrChip) is held out of the first paint
by a hold class in the static markup (parts/head.html)
until a boot release lifts it - the pick (loadRoute,
parts/app5.js), the stuck-intro guard, a 3-second
maximum-hold timer (parts/create-save.js), or the
map-failure arm (parts/app2.js). The lift itself enforces
the 2,500 ms minimum hold, so a reduced-motion pick (the
picker floor is 1,900 ms there) cannot release the chrome
early. No surface, element or snow status changed; the
chrome renders exactly as before once lifted, only its
first paint waits for the boot. Map reviewed; no update
needed beyond this note.
AUDIT FIXES PHASE 1 (Beta 1.311, 2026-11-29): startGps
(parts/app3.js) resets the GPS fix-ordering baseline at
every watch start, so a restarted watch accepts current
fixes again; no surface, element or snow status changed -
the change is which fixes a restarted watch accepts, and
the dot, trail and status render exactly as before.
whatsnew.js carries the release's replacement lines. Map
reviewed; no update needed beyond this note.
AUDIT FIXES PHASE 2 (Beta 1.312, 2026-11-29): the one
notification surface (#banner) gains a second job - a
restore reports in one banner line headed Restore
finished whatever it could not land whole (a snapshot
that did not validate, street names the routes do not
know - counted, not claimed dropped, since the merge
keeps what it can - and skipped routes); a restore with
nothing to report shows nothing, and refusals stay
silent as before. No new
surface or element, no snow status changed; the banner's
shape, stay and styling are the standing ones. The rest of
the phase is below the surface: backup export validation,
the notes aside, the save retry cadence, the pack size
map, and the storage schema doc. A later fix in the same
phase: a committed Finish clears the aside notes with the
rest of the board - no surface change, the finish flow
looks exactly as before. The size map deletes itself when
its own write fails, so stale sizes are never trusted.
The refresh and the boot heal each delete the map before
replacing cached bodies, so a mid-refresh shutdown
cannot leave stale sizes behind either; a replacement
whose size cannot be read keeps no old measurement.
AUDIT FIXES PHASE 3 (Beta 1.313, 2026-11-29): the one
notification surface (#banner) gains one more line of
work - a service city whose street grid runs past the
120-cell cap is refused whole under the banner head
"<city> is too large to load whole", and the create
hint offers its standing Prepare this area door for
that refusal. No new surface or element, no snow
status changed; the banner's shape, stay and styling
are the standing ones. The rest of the phase is below
the surface: load and search deadlines, the tapped
run chosen by distance along the street, pack budget
and abort wiring, the top-up one-shot rule, and the
street cache's settlement deadlines. Follow-ups at
the same head re-pinned proof-1253 for the extended
hint remedy, reworded one comment, and detached the
refused grid so its resume cannot fetch the refused
city whole; no surface change.
AUDIT FIXES PHASE 4 (Beta 1.314, 2026-11-29): two
existing surfaces change faces, nothing else about
them moves. The street selection pop-up (#selPop) at
night wore a one-off black no other dark menu uses;
it now wears the shared night black (var(--card-solid))
the sheets and the note pop-up wear, and the confirm
pill (#confirmPill) - whose faces are measured from
the pop-up so the two can never drift - wears the
same token. The note pop-up's (#noteModal) Cancel
button now wears the shared cancel red its sibling
modals wear; Save note stays blue. No new surface or
element, no snow status changed; both pop-ups keep
their shape, buttons and dismissal rules. The rest of
the phase is below the surface: the basemap restack
retry after a hidden-page swap, the Locate stretch
choice, the Streets opening group, the selection
pulse's reduced-motion hold, and the snow bank peak
named once (BANK_PEAK, same value). Follow-up at the
same head: the release's fourth What's New bullet
split in two under the entry's 108-char cap - the
note pop-up line and the street pop-up line now stand
as separate bullets; no surface change. Second
follow-up at the same head: a basemap rebuild under
reduced motion re-applies the selection's steady lit
value after the rebuild's base repaint, so the
selection no longer sits dim after a theme swap; no
surface change.
NOTE POP-UP PHASE (Beta 1.315, 2026-11-30): the note
pop-up (#noteModal) takes the dim/blur backdrop
treatment the other pop-ups carry - its backdrop now
blurs 3px behind the dim - and its Cancel (#noteNo)
wears the shared danger solid (red fill, white text),
superseding Phase 4's red-text form above; Save note
stays blue, and the pop-up's title is the street name
alone. Two elements are removed: the Streets sheet's
and the Pace panel's red corner X buttons (#sheetClose,
#paceClose) - tap-away and swipe close both sheets
now, as they already could. No new surface, no snow
status changed; the sheets keep their shape, detents
and dismissal rules.
COMMENT FIX ROUND (Beta 1.316, 2026-11-30): one
element is removed: the Display and Sound pane's
Vibration switch (#swVib) no longer renders - the
toggle is out of Settings on Andrew's shape, with
the machinery kept dormant in the code behind one
revival switch (VIB_UI_ON, app4.js); a persisted
vibration setting buzzes nothing while the row is
hidden. The rest of the round is below the surface:
six comment corrections (the Locate tab's state
colours stated as they render, the reset list
trimmed of removed mechanisms, two file names
corrected to create-packs.js, the empty-group
guard's reach stated plainly). No new surface, no
snow status changed; the pane keeps its remaining
rows and shape.
DELETE POP-UP PHASE (Beta 1.317, 2026-11-30): the
two remaining modal pop-ups (#crModal, #finModal)
take the dim/blur backdrop treatment the note pop-up
already carries - their backdrops now blur 3px
behind the dim, on one grouped rule with #noteModal.
In the create confirm (#crModal), the Cancel button
(#crModalNo) no longer wears red: red is the
destructive button's alone (Andrew's rule), and the
Cancel form wears the confirmation pill's Keep ghost
- the light tint with dark text by day, the white
tint with light text at night. Delete keeps the
shared danger solid. The note pop-up's Cancel is
unchanged: there it is the discard action and stays
solid red. No new surface or element, no snow status
changed; the modals keep their shape, buttons and
dismissal rules.
FINISH POP-UP PHASE (Beta 1.318, 2026-12-01): in the
finish pop-up (#finModal) the two buttons trade faces.
Cancel (#finNo) takes the shared danger solid - it had
no authored style and wore the device default - and
Finish clean (#finYes) takes the confirmation pill's
Keep ghost beside the delete confirm's Cancel, the
light tint by day and the white tint at night. Red on
Cancel here is Andrew's scoped exception to his
red-is-destructive rule, taken after two sample
rounds. The delete and note pop-ups are unchanged.
No new surface or element, no snow status changed.
NOTE EDITOR LABEL PHASE (Beta 1.319, 2026-12-01): in
the Streets sheet, the inline note editor's heading
is the street name alone - the 'Note: ' prefix is
gone, matching the note pop-up's title (Beta 1.315).
The label stays in the code (its class and element
are unchanged); only the visible prefix changed.
No new surface or element, no snow status changed.
FULL STREET NAMES PHASE (Beta 1.320, 2026-12-01):
street names render in full, with their suffix,
everywhere they appear off the map - the Streets
sheet rows, the note editor's heading, the note
pop-up's title, Previous cleans, the exported snow
log, and the create flow's rows, preview and
selection bar. Two tight seats wear the short-suffix
form (Blvd, Ave, Dr, and the rest): the selection
pop-up's title and the create pick rows. The on-map
labels keep the short form, and the short names stay
the storage keys throughout - the change is display
only. The pairing behind it skips any tile spelling
that is itself a street key, so a bare street name is
never shown under a suffixed twin's full name.
No new surface or element, no snow status
changed.
SELECTION POP-UP PER-STREET FIT (Beta 1.321,
2026-12-01): the selection pop-up's title no longer
wears the short-suffix form for every street. It
decides street by street, measured live in the pill:
the full name shows unless its rendered width would
crowd the note button - the name must keep 30px of
its seat empty - and only that street shortens. On
the reference measure the four widest Boulevards
shorten (Kingsnorth, Cartwright, Greenpark,
Blackburn); the other thirty streets show full. The
create pick rows keep the short-suffix form for
every row, as before. No new surface or element, no
snow status changed; the pop-up keeps its shape,
buttons and dismissal rules. Follow-up at the same
head: the note button takes its seat before the
title measures, so a selection thinned from several
streets back to one decides against the true seat;
no surface change.
GPS RECOVERY (Beta 1.343, 2026-12-21): no surface,
element or snow status changed. The change is in GPS
recording only: after weak fixes, a distant
reacquisition is held until a second independently
timed fix confirms it, and the trail then splits
into segments at that point - the Pace GPS distance,
the report's GPS distance and the GPX export all
read the same segments, so none of them counts the
gap. The dot and trail render exactly as before.
Follow-up at the same head: no surface change; the
recovery proof rides the shared GPS proof harness.

ASSESSMENT FIXES (Beta 1.344, 2026-12-23): no surface,
element or snow status changed. Behaviour only, in
four places the picker and sheets already had: a
stale route delete now re-reads the saved list
instead of removing a replaced route (the delete
confirm keeps its shape; the banner says the list
was refreshed), a live photo delete saves before it
deletes, offline Status counts only files it
actually read (Partial and Unverified lines already
existed), and a restore reports photos the backup
did not contain in the same report the route skips
already use. The GPS confirmation margin (1 s
between measured fixes) changes no rendering.
Review follow-up at the same head: the delete
compare now uses the picker's own normalized form
and the picker refresh reuses the boot merge, so
legacy copies keep their boot precedence; still
no surface change. Second follow-up: the refresh
rebuilds every created row, so a route deleted
from both homes stays gone after a refresh.

## The snow rule (one rule, app-wide)

Andrew, 2026-11-26: every blue menu has the snow, no exceptions.
One engine (parts/brand-snow.js) paints one body-level canvas
(#snowCv) behind the menus; the scene is live while the splash or
either blue menu is up, and parked on the map. The canvas never
steps aside for a pane: the step-aside retired in Beta 1.301.
Coverage: drive228 walks every surface below and judges the snow
standing at each stop; drive227 judges the cold start.

## Blue menu surfaces - snow: YES on all 13

| Surface | Element / pane | Reached by |
|---------|----------------|------------|
| Splash / boot scene | #splash + #brandLayer | cold start |
| Route menu, main pane | #routeMenu / rmMain | cold start after splash; Routes tab |
| Choose a route | rmListPane | rmMain -> Choose a route |
| Create doors | rmCreatePane | rmMain -> Create new route |
| Select City (bundled list) | rmCityListPane | create doors -> Select from list |
| City manual search | rmCityPane | create doors -> Manual search |
| Name your route | rmNamePane | a create flow's preview Save |
| Settings, main pane | #setMenu / setMainPane | Settings tab |
| Settings, System Health | setStatusPane | Settings -> System Health |
| Settings, Display and Sound | setJobPane | Settings -> Display and Sound |
| Settings, chime list | setChimePane | Display and Sound -> chime row |
| Settings, Backup | setBackupPane | Settings -> Backup |
| Settings, About | setAboutPane | Settings -> About |

Related but separate: the brand TITLE (#brandLayer) shows only on
the route menu's main pane - showRmPane (parts/app2.js) toggles its
.away per pane. That is a title rule, not a snow rule; the snow
canvas carries no .away since Beta 1.301.

## Not blue menu surfaces - no snow, by rule

| Surface | Why not |
|---------|---------|
| Create picking stage (#createBar, #createSheet, #previewSheet, #createResults) | card faces (white/charcoal) over the MAP; the map rule parks the engine there, and the cards sit below the canvas in z-order, so snow would paint over them |
| Streets sheet (#sheet), Pace sheet (#pacePanel) | solid card faces over the map |
| Selection pop (#selPop), notification banner (#banner), confirmation pill (#confirmPill), modals (#crModal, #finModal, #noteModal, #sumModal) | card faces, not menu blue; the banner is the one notification surface (Beta 1.295) |
| Photo preview (#photoView) | a photo surface on a fixed near-black ground in both themes (Beta 1.324); the photo is the content, judged against black |
| Map chrome (#tabBar, #dock, #hud, #spdPill) | not surfaces over a blue ground; the map rule governs |
