# Snow Route device verification

Use a disposable install, copied route and synthetic notes and photos. Keep raw device logs
private. Run on the integrated candidate after programs 1–8. Repeat on the prior build with the
same phone, route, network, brightness and battery conditions. Record the deployed commit and
check the Beta label before each run.

1. Capture 20 cold launches after terminating the app and 20 warm resumes. Record milliseconds from tap to interactive menu. Compare first blue frame, snow, logo, menu, bottom bar and reduced motion with the accepted baseline.
2. Alternate 100 marks and unmarks. Record tap to first visual feedback, dropped frames and avoidable marking tasks over 50 ms. Check winner order, selections, theme changes and map recreation.
3. Download the route, enter airplane mode, then reopen both root and index. Verify actual tile coverage. Simulate a failed refresh and compare Status against the offline map.
4. Replay 30 minutes of known GPS data with stops, slow reversals, a tunnel and a stationary weak excursion. Compare distance, sample coverage, GPX and archived totals against the reference.
5. Finish a clean, export, restore into a disposable profile and compare route IDs, history, notes and photo contents. Check interrupted imports and repeatedly close and reopen previews.
6. Record peak memory, battery percentage points consumed, errors and evidence references. Stop if data is missing. Compare both runs manually before signoff.

## Local verification

Run `node --test tests/device-audit.mjs` for synthetic validation only (also a CI step). Run `node tests/device-audit.mjs PRIVATE.json EXPECTED_FULL_SHA` for each measured build. Supply a JSON object with the following keys.

- Strings — sha, device, ios, beta, evidence
- Millisecond arrays — coldMs, warmMs, markMs
- Numbers — gpsMinutes, droppedFrames, peakMemoryMB, batteryUsedPct, lostRecords, falseReady, errors, longMarkTasks
- Boolean observations — offlineLaunch, restoreMatches, gpsMatches, launchMatches, mapMatches, photosMatch

The report uses nearest-rank p95. A missing observation, build mismatch, failed comparison,
recorded loss, false readiness, error, avoidable long marking task or mark p95 at or above 100
ms blocks signoff. Review memory, launch, frame and battery deltas with the evidence. The
command checks supplied observations only. Device verification stays pending until a reviewer
examines the measurements.
