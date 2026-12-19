/**
 * Every score in the Smoosic library opens and draws without errors in each music font
 * (Smoosic/Smoosic#91, specs/053-vexflow-5 SC-001).  The scores come from the SmoScores checkout next to
 * this one, so this runs against the local Smoosic only.  It draws more than 400 scores, so it isn't part
 * of check:local; run it with `npm run check:library`.
 */
import { test, expect } from '@playwright/test';
import { openEditor, editorErrors } from './dialogHelpers';
import { smoosicSource } from './helpers';

const published = () => smoosicSource().source === 'published';

const fonts = ['Bravura', 'Gonville', 'Petaluma', 'Leland'];
const libraryRoot = 'https://smoosic.github.io/SmoScores/';

test.setTimeout(90 * 60 * 1000);

test('every library score draws in each music font', async ({ page }) => {
  test.skip(published(), 'the library check runs against the local Smoosic and SmoScores');
  const ed = await openEditor(page);
  // the scores the library lists: smoLibrary.json and the lists it links to
  const urls: string[] = await page.evaluate(async (root: string) => {
    const found = new Set<string>();
    const visit = async (file: string) => {
      const list = await (await fetch(`/smoscores/links/${file}`)).json();
      for (const child of list.children ?? []) {
        const url: string = child.url ?? '';
        if (/\/links\/[^/]+\.json$/.test(url)) {
          await visit(url.split('/').pop()!);
        } else if (url.startsWith(root)) {
          found.add(url.substring(root.length));
        }
      }
    };
    await visit('smoLibrary.json');
    return [...found];
  }, libraryRoot);
  expect(urls.length).toBeGreaterThan(100);
  const failures: string[] = [];
  for (const file of urls) {
    const before = editorErrors(ed).length;
    const problem: string = await page.evaluate(async ({ file, fonts }) => {
      const Smo = (window as any).Smo;
      const app = (window as any).smoApp;
      try {
        const url = '/smoscores/' + file.split('/').map(encodeURIComponent).join('/');
        if (/\.(xml|mxl|musicxml)$/.test(file)) {
          // MusicXML, compressed or not, the way the editor opens a library score
          await app.view.loadRemoteScore(url);
        } else {
          const response = await fetch(url);
          if (!response.ok) {
            return `cannot fetch: ${response.status}`;
          }
          const score = file.endsWith('.smz')
            ? await Smo.SmoScoreArchive.load(new Uint8Array(await response.arrayBuffer()))
            : Smo.SmoScore.deserialize(await response.text());
          await app.view.changeScore(score);
        }
        for (const font of fonts) {
          await app.view.setEngravingFontFamily(font);
          await app.view.renderer.updatePromise();
          await app.view.renderer.renderPromise();
        }
        return '';
      } catch (e: any) {
        return String(e?.message ?? e);
      }
    }, { file, fonts });
    const errors = editorErrors(ed).slice(before);
    if (problem || errors.length) {
      failures.push(`${file}: ${problem} ${errors.slice(0, 2).join(' | ')}`);
    }
  }
  console.log(`${urls.length} library scores drawn in ${fonts.length} fonts, ${failures.length} with errors`);
  expect(failures).toEqual([]);
});
