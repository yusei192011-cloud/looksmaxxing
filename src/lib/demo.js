// `?demo` in the URL runs the whole app against an in-browser fake backend
// (see demoClient.js) so it can be shown without an account and without
// touching real data.
export const IS_DEMO = new URLSearchParams(location.search).has('demo')

// Demo runs share the browser with the real app, so their local state gets
// its own keys — otherwise a demo could flush real queued workouts into the
// fake backend, or leave fake records in the real offline cache.
export const storageKey = (key) => (IS_DEMO ? `demo_${key}` : key)
