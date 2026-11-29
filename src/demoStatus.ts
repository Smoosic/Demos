import { SuiApplication } from 'smoosic';
/**
 * What a demo page tells the browser checks (../checks) about its progress, in `window.smoDemo`.
 * It starts as 'running' and ends once as 'done' or 'error'.
 */
export interface QUnitFailure {
  module: string, name: string, message: string, expected: string, actual: string
}
export interface QUnitSummary {
  total: number, passed: number, failed: number, failures: QUnitFailure[]
}
export interface DemoStatus {
  status: 'running' | 'done' | 'error',
  error?: string,
  /** how many score pages are drawn */
  pages?: number,
  /** QUnit pages only */
  qunit?: QUnitSummary,
  /** which Smoosic this page was built with (build/smoosic-source.json) */
  smoosic: any
}
const win = window as any;
export const countPages = () => document.querySelectorAll('[id^="smoosic-svg-div-"]').length;
const setError = (message: string) => {
  const status: DemoStatus = win.smoDemo;
  if (status && status.status === 'running') {
    status.status = 'error';
    status.error = message;
  }
}
const loadSourceRecord = async (): Promise<any> => {
  try {
    const response = await fetch('../build/smoosic-source.json');
    return response.ok ? await response.json() : {};
  } catch {
    return {};
  }
}
/**
 * Run a demo entry and report when it has finished: the demo's own steps, then the rendering of its
 * score, then the fonts.  A QUnit page reports when its run ends instead (see {@link finishQUnit}).
 */
export const runDemo = async (entry: () => Promise<SuiApplication | null | void> | SuiApplication | void,
  waitForQUnit: boolean = false) => {
  const status: DemoStatus = { status: 'running', smoosic: {} };
  win.smoDemo = status;
  window.addEventListener('error', (ev: ErrorEvent) => setError(ev.message));
  window.addEventListener('unhandledrejection', (ev: PromiseRejectionEvent) => setError(String(ev.reason)));
  status.smoosic = await loadSourceRecord();
  console.log(`Smoosic source: ${status.smoosic.source ?? 'unknown'} ${status.smoosic.version ?? ''}`);
  try {
    const app = await entry();
    if (waitForQUnit) {
      return;
    }
    if (app && app.view) {
      // Test hook for the browser checks only (../checks/dialogs.spec.ts reads the score through it to
      // tell whether a dialog's change was applied).  Nothing in the demo pages uses it.
      win.smoApp = app;
      await app.view.renderPromise();
    }
    await document.fonts.ready;
    if (status.status === 'running') {
      status.pages = countPages();
      status.status = 'done';
    }
  } catch (e: any) {
    console.error(e);
    setError(e?.message ?? String(e));
  }
}
/**
 * Collect QUnit results into the page status, and end the page when the run ends.
 * Call before `QUnit.start()`.
 */
export const finishQUnit = (qunit: any) => {
  const failures: QUnitFailure[] = [];
  qunit.log((details: any) => {
    if (!details.result) {
      failures.push({
        module: details.module, name: details.name, message: details.message ?? '',
        expected: JSON.stringify(details.expected), actual: JSON.stringify(details.actual)
      });
    }
  });
  qunit.on('runEnd', (run: any) => {
    const status: DemoStatus = win.smoDemo;
    status.qunit = {
      total: run.testCounts.total, passed: run.testCounts.passed, failed: run.testCounts.failed, failures
    };
    status.pages = countPages();
    if (status.status === 'running') {
      status.status = 'done';
    }
  });
}
