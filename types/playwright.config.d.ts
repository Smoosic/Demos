/**
 * Browser checks for the Smoosic demos: page checks (every demo page finishes without errors),
 * logic checks (the QUnit pages) and visual checks (each score page compared with its baseline).
 * The browser is Playwright's own Chromium, so every machine with the same lock file draws with the
 * same engine.  Run one page at a time so that rendering time is not affected by other pages.
 */
declare const _default: import("@playwright/test").PlaywrightTestConfig<{}, {}>;
export default _default;
//# sourceMappingURL=playwright.config.d.ts.map