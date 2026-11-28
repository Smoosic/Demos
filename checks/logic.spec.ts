import { test, expect } from '@playwright/test';
import { openPage, announceSource, isSoundRequest, describeFailures, sampleLoadingBug } from './helpers';
/**
 * The QUnit logic checks of the packaged Smoosic library (test/logic.html and the file conversion
 * tests).  They must pass without the network.
 */
announceSource();
for (const file of ['logic.html', 'fileConversionDemo.html']) {
  test(file, async ({ page }) => {
    // fileConversionDemo.html runs Smoosic in application mode (see sampleLoadingBug)
    test.fail(file === 'fileConversionDemo.html' && sampleLoadingBug(),
      'Smoosic 2.0.5: sound font loading failure is uncaught in application mode');
    const result = await openPage(page, `/test/${file}`, 240000);
    expect(result.status, result.error ?? '').toBe('done');
    expect(result.blocked.filter((url) => !isSoundRequest(url)), 'requests that left this machine').toEqual([]);
    expect(result.qunit, 'QUnit results').toBeTruthy();
    console.log(`${file}: ${result.qunit!.passed} of ${result.qunit!.total} QUnit tests passed`);
    expect(result.qunit!.failed, describeFailures(result)).toBe(0);
    expect(result.qunit!.total).toBeGreaterThan(0);
  });
}
