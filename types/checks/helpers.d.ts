import { Page } from '@playwright/test';
/**
 * Shared helpers for the browser checks.  A demo page reports its progress in window.smoDemo
 * (see src/demoStatus.ts); these helpers open a page, keep it off the network and wait for it.
 */
export interface PageResult {
    status: 'running' | 'done' | 'error' | 'timeout';
    error?: string;
    pages?: number;
    qunit?: {
        total: number;
        passed: number;
        failed: number;
        failures: {
            module: string;
            name: string;
            message: string;
            expected: string;
            actual: string;
        }[];
    };
    smoosic?: any;
    /** requests to other hosts, which the checks do not allow */
    blocked: string[];
    /** uncaught errors and console errors */
    errors: string[];
}
export declare const smoosicSource: () => any;
export declare const sourceHeader: () => string;
/**
 * Requests that are allowed to fail while checking: sound samples and sound fonts (Smoosic plays
 * without them, and sound is not checked) and the pictures in the application's help cards.
 */
export declare const isSoundRequest: (url: string) => boolean;
/**
 * Known issue in the published Smoosic 2.0.5 and earlier: in application mode, a sound font that cannot be
 * fetched (as when checking, which keeps pages off the network) ends in an uncaught 'Failed to fetch'.
 * Fixed in the Smoosic source after 2.0.5 (SuiSampleMedia.samplePromise).  Tests of application-mode pages
 * are marked 'expected to fail' with such a Smoosic; Playwright fails them once they pass, so this is
 * removed when the fix is published.
 */
export declare const sampleLoadingBug: () => boolean;
/**
 * Print which Smoosic is being checked, once per spec file, and attach it to the report.
 */
export declare const announceSource: () => void;
/**
 * Open a demo page, refusing every request that does not go to the local server, and wait until the
 * page says it has finished (or 60 seconds).
 */
export declare const openPage: (page: Page, url: string, timeout?: number) => Promise<PageResult>;
/** a readable list of QUnit failures, for an assertion message */
export declare const describeFailures: (result: PageResult) => string;
/** The reference scores, from scores/manifest.json */
export interface ReferenceScore {
    name: string;
    file: string;
    title: string;
    pages: number[];
    covers: string[];
}
export declare const referenceScores: () => ReferenceScore[];
//# sourceMappingURL=helpers.d.ts.map