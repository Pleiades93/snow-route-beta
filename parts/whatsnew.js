const WHATSNEW = { // the curated in-app notes: plain words, LATEST RELEASE ONLY (Beta 1.114, Andrew: the accumulated list cluttered the About pane). A release REPLACES this entry with its own in the same change - it never accumulates; the full history lives in CHANGELOG.md, not the app
  v: '@@VERSION@@', items: [
    "One broken created route can no longer make a whole backup unrestorable",
    "Restores now say what they had to drop, right in the result",
    "Notes for streets a route no longer has are kept, not erased by the next save",
    "Offline map downloads no longer re-weigh every saved file"
  ] }; // entries stay short: one plain line each (Beta 1.223 rule)
