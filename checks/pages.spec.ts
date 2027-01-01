import { test, expect } from '@playwright/test';
import { openPage, announceSource, isSoundRequest, describeFailures, sampleLoadingBug, publishedWithout } from './helpers';
/**
 * Every demo page loads, runs its steps to the end and draws its score, with no errors and without
 * needing anything from the network except sound samples.
 */
const pages: { file: string, draws: boolean, qunit?: boolean, application?: boolean, localOnly?: string, since?: string }[] = [
  { file: 'demo.html', draws: true, application: true },
  { file: 'syncDemo.html', draws: true },
  { file: 'asyncDemo.html', draws: true },
  { file: 'demoMenuDialog.html', draws: true, application: true },
  { file: 'fileConversionDemo.html', draws: true, qunit: true, application: true },
  { file: 'loadFileDemo.html', draws: true },
  { file: 'loadXml.html', draws: true },
  { file: 'timeSignatureDemo.html', draws: true },
  { file: 'beamGroupsDemo.html', draws: true },
  { file: 'guitarTabDemo.html', draws: true, localOnly: 'the guitar tab features are newer than the published Smoosic (issue #64)', since: '2.0.8' },
  { file: 'graceNoteDemo.html', draws: true, localOnly: 'editable grace notes are newer than the published Smoosic (issue #73)', since: '2.0.8' },
  { file: 'ornamentFingeringDemo.html', draws: true, localOnly: 'ornament accidentals and fingering are newer than the published Smoosic (issues #79, #15)', since: '2.0.8' }
];
announceSource();
for (const pp of pages) {
  test(pp.file, async ({ page }) => {
    test.skip(!!pp.localOnly && publishedWithout(pp.since), pp.localOnly);
    test.fail(!!pp.application && sampleLoadingBug(), 'Smoosic 2.0.5: sound font loading failure is uncaught in application mode');
    const result = await openPage(page, `/test/${pp.file}`);
    expect(result.status, result.error ?? '').toBe('done');
    expect(result.errors).toEqual([]);
    expect(result.blocked.filter((url) => !isSoundRequest(url))).toEqual([]);
    if (pp.draws) {
      expect(result.pages ?? 0, 'pages drawn').toBeGreaterThan(0);
    }
    if (pp.qunit) {
      expect(result.qunit?.failed ?? -1, describeFailures(result)).toBe(0);
    }
  });
}
