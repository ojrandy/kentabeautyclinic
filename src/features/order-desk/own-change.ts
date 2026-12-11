// Set when this browser changes an order, so the live watcher does not report
// our own change as a colleague's.
let lastOwnChange = 0;

export function markOwnChange() {
  lastOwnChange = Date.now();
}

export function changedHereRecently(withinMs = 8000) {
  return Date.now() - lastOwnChange < withinMs;
}
