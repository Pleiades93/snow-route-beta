const WHATSNEW = { // the curated in-app notes: plain words, LATEST RELEASE ONLY (Beta 1.114, Andrew: the accumulated list cluttered the About pane). A release REPLACES this entry with its own in the same change - it never accumulates; the full history lives in CHANGELOG.md, not the app
  v: '@@VERSION@@', items: [
    "Restoring a backup can no longer overwrite a good photo with a broken one",
    "A route replaced in another tab is safe from the old tab - its edits are kept as drafts",
    "GPS recording no longer counts a stationary bounce as distance or coverage",
    "Map downloads now say which files were refreshed and which were kept from before"
  ] }; // entries stay short: one plain line each (Beta 1.223 rule)
