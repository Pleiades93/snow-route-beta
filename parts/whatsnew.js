const WHATSNEW = { // the curated in-app notes: plain words, LATEST RELEASE ONLY (Beta 1.114, Andrew: the accumulated list cluttered the About pane). A release REPLACES this entry with its own in the same change - it never accumulates; the full history lives in CHANGELOG.md, not the app
  v: '@@VERSION@@', items: [
    "Offline launches always open the app, never another page from this site",
    "One bad GPS timestamp can no longer freeze the dot for the whole session"
  ] }; // entries stay short: one plain line each (Beta 1.223 rule)
