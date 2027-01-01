import { Page, test } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
/**
 * Shared helpers for the browser checks.  A demo page reports its progress in window.smoDemo
 * (see src/demoStatus.ts); these helpers open a page, keep it off the network and wait for it.
 */
export interface PageResult {
  status: 'running' | 'done' | 'error' | 'timeout',
  error?: string,
  pages?: number,
  qunit?: {
    total: number, passed: number, failed: number,
    failures: { module: string, name: string, message: string, expected: string, actual: string }[]
  },
  smoosic?: any,
  /** requests to other hosts, which the checks do not allow */
  blocked: string[],
  /** uncaught errors and console errors */
  errors: string[]
}
const sourceFile = path.join(__dirname, '..', 'build', 'smoosic-source.json');
export const smoosicSource = (): any => {
  try {
    return JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
  } catch {
    return { source: 'unknown' };
  }
}
/** compare two versions like '2.0.8': negative, 0 or positive */
const compareVersions = (a: string, b: string): number => {
  const pa = a.split('.').map((s) => parseInt(s, 10) || 0);
  const pb = b.split('.').map((s) => parseInt(s, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); ++i) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
}
/**
 * Is the Smoosic being checked without a feature that is in the local source?  A local Smoosic always has it.
 * A published one has it from version `since` (the first release with it); with no `since`, no published
 * Smoosic has it yet.
 */
export const publishedWithout = (since?: string): boolean => {
  const ss = smoosicSource();
  if (ss.source !== 'published') return false;
  return !since || compareVersions(ss.version ?? '0', since) < 0;
}
export const sourceHeader = () => {
  const ss = smoosicSource();
  return `Smoosic source: ${ss.source} ${ss.version ?? ''} (${ss.path ?? ''}) built ${ss.builtAt ?? '?'}`;
}
/**
 * Requests that are allowed to fail while checking: sound samples and sound fonts (Smoosic plays
 * without them, and sound is not checked) and the pictures in the application's help cards.
 */
export const isSoundRequest = (url: string) => /\.(mp3|wav|ogg|sf2|gif)(\?|$)/i.test(url) ||
  url.includes('SmoSounds') || url.includes('midi-js-soundfonts');
/**
 * Known issue in the published Smoosic 2.0.5 and earlier: in application mode, a sound font that cannot be
 * fetched (as when checking, which keeps pages off the network) ends in an uncaught 'Failed to fetch'.
 * Fixed in the Smoosic source after 2.0.5 (SuiSampleMedia.samplePromise).  Tests of application-mode pages
 * are marked 'expected to fail' with such a Smoosic; Playwright fails them once they pass, so this is
 * removed when the fix is published.
 */
export const sampleLoadingBug = (): boolean => {
  const ss = smoosicSource();
  const version: string = ss.version ?? '';
  return ss.source === 'published' && /^([01]\.|2\.0\.[0-5]$)/.test(version);
}
/**
 * Print which Smoosic is being checked, once per spec file, and attach it to the report.
 */
export const announceSource = () => {
  test.beforeAll(async () => {
    console.log(sourceHeader());
  });
}
/**
 * Open a demo page, refusing every request that does not go to the local server, and wait until the
 * page says it has finished (or 60 seconds).  `localCopies` answers some requests to other sites with
 * a file of this project instead (remote URL -> path from the project folder).
 */
export const openPage = async (page: Page, url: string, timeout: number = 60000,
  localCopies: Record<string, string> = {}): Promise<PageResult> => {
  const blocked: string[] = [];
  const errors: string[] = [];
  await page.route('**/*', async (route) => {
    const requestUrl = route.request().url();
    const hostname = new URL(requestUrl).hostname;
    if (hostname === 'localhost' || requestUrl.startsWith('data:') || requestUrl.startsWith('blob:')) {
      await route.continue();
    } else if (localCopies[requestUrl]) {
      await route.fulfill({ path: path.join(__dirname, '..', localCopies[requestUrl]) });
    } else {
      blocked.push(requestUrl);
      await route.abort();
    }
  });
  page.on('pageerror', (err) => errors.push(`uncaught: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // The browser logs each refused request as a console error; those are listed in 'blocked'.
      if (!text.includes('net::ERR_FAILED') && !text.includes('ERR_BLOCKED')) {
        errors.push(`console: ${text}`);
      }
    }
  });
  await page.goto(url);
  try {
    await page.waitForFunction(() => {
      const status = (window as any).smoDemo;
      return status && status.status !== 'running';
    }, undefined, { timeout, polling: 250 });
  } catch {
    const partial = await page.evaluate(() => (window as any).smoDemo ?? null);
    return { ...(partial ?? {}), status: 'timeout', blocked, errors };
  }
  const result = await page.evaluate(() => JSON.parse(JSON.stringify((window as any).smoDemo)));
  return { ...result, blocked, errors };
}
/** a readable list of QUnit failures, for an assertion message */
export const describeFailures = (result: PageResult) =>
  (result.qunit?.failures ?? []).map((ff) =>
    `${ff.module} > ${ff.name}: ${ff.message} (expected ${ff.expected}, actual ${ff.actual})`).join('\n');
/** The reference scores, from scores/manifest.json */
export interface ReferenceScore { name: string, file: string, title: string, pages: number[], covers: string[] }
export const referenceScores = (): ReferenceScore[] =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scores', 'manifest.json'), 'utf8')).scores;
