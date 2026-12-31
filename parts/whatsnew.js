const WHATSNEW = { // the curated in-app notes: plain words, LATEST RELEASE ONLY (Beta 1.114, Andrew: the accumulated list cluttered the About pane). A release REPLACES this entry with its own in the same change - it never accumulates; the full history lives in CHANGELOG.md, not the app
  v: '@@VERSION@@', items: [
    "Turns, braking and stops now keep their distance when GPS readings arrive seconds apart",
    "A GPS reading delivered twice no longer wipes out the distance recorded after it"
  ] }; // entries stay short: one plain line each (Beta 1.223 rule)
