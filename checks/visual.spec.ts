import { test, expect, Page } from '@playwright/test';
import { openPage, announceSource, referenceScores, publishedWithout } from './helpers';
/**
 * Visual checks: each page of each reference score and of the scripted demos is compared with its
 * approved picture (the baselines in visual.spec.ts-snapshots).  A difference is shown in the report
 * (npm run check:report) with the baseline, the new picture and the difference.  To approve a change,
 * run npm run check:approve, optionally with -- --grep <name>.
 */
announceSource();
const comparePages = async (page: Page, name: string, url: string, pages?: number[]) => {
  const result = await openPage(page, url);
  expect(result.status, result.error ?? '').toBe('done');
  expect(result.pages ?? 0, 'pages drawn').toBeGreaterThan(0);
  // The demo pages scroll the score inside a container.  Let it grow instead, so each score page can be
  // scrolled into the window and taken whole.
  await page.addStyleTag({ content: '#outer-container { overflow: visible !important; height: auto !important; }' });
  // Smoosic shows its splash screen for a second when it starts; a small score is drawn before it closes.
  await expect(page.locator('.modal.show'), 'splash screen and other dialogs closed').toHaveCount(0, { timeout: 10000 });
  const toCompare = pages ?? Array.from({ length: result.pages! }, (_, ix) => ix);
  for (const pg of toCompare) {
    const locator = page.locator(`#smoosic-svg-div-${pg}`);
    await expect(locator, `${name} has page ${pg}`).toHaveCount(1);
    await locator.scrollIntoViewIfNeeded();
    // soft, so every page of the score is compared and reported, not just the first that differs
    await expect.soft(locator).toHaveScreenshot(`${name}-p${pg}.png`);
  }
}
for (const score of referenceScores().filter((ss) => ss.pages.length > 0)) {
  test(score.name, async ({ page }) => {
    await comparePages(page, score.name, `/test/reference.html?score=${score.name}`, score.pages);
  });
}
/**
 * Two reference scores in each of the other music fonts: Precious Lord for lyrics and chord symbols, the
 * Bach invention for ornaments, slurs and hairpins.  With VexFlow 5 each font is drawn from its own font
 * file, so each gets its own pictures (Smoosic/Smoosic#91).  A published Smoosic before 2.0.8 draws with
 * VexFlow 4, so these are not compared against one.
 */
for (const name of ['precious-lord', 'bach-invention']) {
  for (const font of ['Gonville', 'Petaluma', 'Leland']) {
    test(`${name} in ${font}`, async ({ page }) => {
      test.skip(publishedWithout('2.0.8'), 'the font pictures are drawn with VexFlow 5');
      const score = referenceScores().find((ss) => ss.name === name)!;
      await comparePages(page, `${name}-${font.toLowerCase()}`, `/test/reference.html?score=${name}&font=${font}`, score.pages);
    });
  }
}
for (const demo of ['syncDemo', 'asyncDemo', 'timeSignatureDemo', 'beamGroupsDemo']) {
  test(demo, async ({ page }) => {
    await comparePages(page, demo, `/test/${demo}.html`);
  });
}
/** demos of features newer than some published Smoosic: not compared against one without them (see publishedWithout) */
const localOnlyDemos: Record<string, { reason: string, since?: string }> = {
  guitarTabDemo: { reason: 'the guitar tab features are newer than the published Smoosic (issue #64)', since: '2.0.8' },
  graceNoteDemo: { reason: 'editable grace notes are newer than the published Smoosic (issue #73)', since: '2.0.8' },
  ornamentFingeringDemo: { reason: 'ornament accidentals and fingering are newer than the published Smoosic (issues #79, #15)', since: '2.0.8' }
};
for (const demo of Object.keys(localOnlyDemos)) {
  test(demo, async ({ page }) => {
    test.skip(publishedWithout(localOnlyDemos[demo].since), localOnlyDemos[demo].reason);
    await comparePages(page, demo, `/test/${demo}.html`);
  });
}
