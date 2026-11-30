const WHATSNEW = { // the curated in-app notes: plain words, LATEST RELEASE ONLY (Beta 1.114, Andrew: the accumulated list cluttered the About pane). A release REPLACES this entry with its own in the same change - it never accumulates; the full history lives in CHANGELOG.md, not the app
  v: '@@VERSION@@', items: [
    "City loading can no longer hang forever on one stalled answer",
    "Tapping a street picks the run the tap is actually on",
    "Very large cities are refused whole with a plain message, not loaded in part",
    "A street lookup that never answered no longer uses up its one try"
  ] }; // entries stay short: one plain line each (Beta 1.223 rule)
