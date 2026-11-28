import { defineConfig, devices } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
// Serve the stylesheets of the same Smoosic the demos were last built with (npm run build or build:local).
const readSource = (): string => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'build', 'smoosic-source.json'), 'utf8')).source ?? '';
  } catch {
    return '';
  }
};
const smoosicSource = process.env.SMOOSIC_SOURCE || readSource();
// The checks run their own server on a port of their own, so 'npm run server' (port 3001) can stay running.
const checkPort = 3011;
/**
 * Browser checks for the Smoosic demos: page checks (every demo page finishes without errors),
 * logic checks (the QUnit pages) and visual checks (each score page compared with its baseline).
 * The browser is Playwright's own Chromium, so every machine with the same lock file draws with the
 * same engine.  Run one page at a time so that rendering time is not affected by other pages.
 */
export default defineConfig({
  testDir: 'checks',
  workers: 1,
  fullyParallel: false,
  timeout: 120000,
  reporter: [['list'], ['html', { outputFolder: 'checks/report', open: 'never' }]],
  outputDir: 'test-results',
  expect: {
    timeout: 15000,
    toHaveScreenshot: {
      // A pixel differs when its color is more than 'threshold' away; a picture differs when more than
      // maxDiffPixels pixels differ.  One moved note head changes a few hundred pixels.
      threshold: 0.2,
      maxDiffPixels: 20,
      animations: 'disabled',
      caret: 'hide'
    }
  },
  use: {
    baseURL: `http://localhost:${checkPort}`,
    viewport: { width: 1900, height: 2300 },
    deviceScaleFactor: 1,
    trace: 'off'
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1900, height: 2300 }, deviceScaleFactor: 1 } }
  ],
  webServer: {
    command: 'node server.js',
    port: checkPort,
    // A server that is already running may serve the other Smoosic's stylesheets, so always start one.
    reuseExistingServer: false,
    env: { SMOOSIC_SOURCE: smoosicSource, PORT: String(checkPort) }
  }
});
