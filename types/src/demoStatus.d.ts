import { SuiApplication } from 'smoosic';
/**
 * What a demo page tells the browser checks (../checks) about its progress, in `window.smoDemo`.
 * It starts as 'running' and ends once as 'done' or 'error'.
 */
export interface QUnitFailure {
    module: string;
    name: string;
    message: string;
    expected: string;
    actual: string;
}
export interface QUnitSummary {
    total: number;
    passed: number;
    failed: number;
    failures: QUnitFailure[];
}
export interface DemoStatus {
    status: 'running' | 'done' | 'error';
    error?: string;
    /** how many score pages are drawn */
    pages?: number;
    /** QUnit pages only */
    qunit?: QUnitSummary;
    /** which Smoosic this page was built with (build/smoosic-source.json) */
    smoosic: any;
}
export declare const countPages: () => number;
/**
 * Run a demo entry and report when it has finished: the demo's own steps, then the rendering of its
 * score, then the fonts.  A QUnit page reports when its run ends instead (see {@link finishQUnit}).
 */
export declare const runDemo: (entry: () => Promise<SuiApplication | null | void> | SuiApplication | void, waitForQUnit?: boolean) => Promise<void>;
/**
 * Collect QUnit results into the page status, and end the page when the run ends.
 * Call before `QUnit.start()`.
 */
export declare const finishQUnit: (qunit: any) => void;
//# sourceMappingURL=demoStatus.d.ts.map