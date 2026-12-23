const WHATSNEW = { // the curated in-app notes: plain words, LATEST RELEASE ONLY (Beta 1.114, Andrew: the accumulated list cluttered the About pane). A release REPLACES this entry with its own in the same change - it never accumulates; the full history lives in CHANGELOG.md, not the app
  v: '@@VERSION@@', items: [
    "Deleting a route can no longer remove a different route saved in its place",
    "Deleting a photo keeps the picture if the change cannot be saved",
    "Offline maps only count as downloaded when the files can actually be read",
    "Restoring a backup now reports any photos the backup is missing"
  ] }; // entries stay short: one plain line each (Beta 1.223 rule)
