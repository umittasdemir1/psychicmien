/**
 * This build's id: every page carries it (Base.astro, <meta name="wz-build">) and /version.json serves it. A page a
 * browser kept from an earlier deploy (a phone restoring a tab from its cache) sees a newer id there and reloads
 * itself, so nobody is left on an old page whose files are gone (2026-12-21). Set once per build.
 */
export const BUILD = Date.now().toString(36);
