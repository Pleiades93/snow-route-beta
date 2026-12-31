const WHATSNEW = { // the curated in-app notes: plain words, LATEST RELEASE ONLY (Beta 1.114, Andrew: the accumulated list cluttered the About pane). A release REPLACES this entry with its own in the same change - it never accumulates; the full history lives in CHANGELOG.md, not the app
  v: '@@VERSION@@', items: [
    "Deleting a route now locks its old copy out first, so nothing saved from it can come back",
    "If a deletion is interrupted, the app finishes it safely on the next launch"
  ] }; // entries stay short: one plain line each (Beta 1.223 rule)
