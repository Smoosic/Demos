/**
 * MusicXML round trip: each MusicXML score in the SmoScores checkout next to this one (Finale, MuseScore
 * and Smoosic exports) is imported, exported, and the export imported again.  The two imports must hold
 * the same music.  Each export is written to checks/musicxml-out/ so it can be checked against the
 * MusicXML schema.  The scores come from SmoScores, so this runs against the local Smoosic only.
 */
import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { openEditor, editorErrors, openMenu, dialog, waitForDraw } from './dialogHelpers';
import { smoosicSource } from './helpers';

const published = () => smoosicSource().source === 'published';
const scoresRoot = path.join(__dirname, '..', '..', 'SmoScores');
// Playwright empties test-results at the start of a run, so the exports go in a folder of their own
const outDir = path.join(__dirname, 'musicxml-out');

/** every MusicXML file in SmoScores, as a path relative to it */
const musicXmlFiles = (): string[] => {
  const found: string[] = [];
  const visit = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'legacy') {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        visit(full);
      } else if (/\.(xml|mxl|musicxml)$/i.test(entry.name)) {
        found.push(path.relative(scoresRoot, full).split(path.sep).join('/'));
      }
    }
  };
  if (fs.existsSync(scoresRoot)) {
    visit(scoresRoot);
  }
  return found.sort();
};

test.setTimeout(20 * 60 * 1000);

test('MusicXML scores survive export and import', async ({ page }) => {
  test.skip(published(), 'the round trip runs against the local Smoosic and SmoScores');
  const files = musicXmlFiles();
  expect(files.length, 'MusicXML scores in SmoScores').toBeGreaterThan(40);
  fs.mkdirSync(outDir, { recursive: true });
  const ed = await openEditor(page);
  const warnings: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'warning' || msg.type() === 'error') {
      warnings.push(msg.text());
    }
  });
  const failures: string[] = [];
  for (const file of files) {
    warnings.length = 0;
    const before = editorErrors(ed).length;
    const result: { problems: string[], exported: string } = await page.evaluate(async (file: string) => {
      const Smo = (window as any).Smo;
      const JSZip = (window as any).JSZip;
      const problems: string[] = [];
      const url = '/smoscores/' + file.split('/').map(encodeURIComponent).join('/');
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      let text = '';
      if (file.toLowerCase().endsWith('.mxl')) {
        // the score file the container names, as the MusicXML standard says
        const zip = await JSZip.loadAsync(bytes);
        const container = await zip.file('META-INF/container.xml').async('text');
        const rootPath = /full-path="([^"]+)"/.exec(container)![1];
        text = await zip.file(rootPath).async('text');
      } else {
        text = new TextDecoder('utf-8').decode(bytes);
      }
      const parse = (xmlText: string) => new DOMParser().parseFromString(xmlText, 'text/xml');
      /** what a score holds, one line per measure of each staff, to compare two imports */
      const summarize = (score: any): string[] => {
        const lines: string[] = [`staves ${score.staves.length}`];
        score.staves.forEach((staff: any, sx: number) => {
          const counts: Record<string, number> = {};
          staff.modifiers.forEach((mod: any) => {
            counts[mod.ctor] = (counts[mod.ctor] ?? 0) + 1;
          });
          lines.push(`staff ${sx} measures ${staff.measures.length} modifiers ${JSON.stringify(counts)}`);
          staff.measures.forEach((measure: any, mx: number) => {
            const ts = measure.timeSignature;
            const head = [`${sx}/${mx}`, `key ${measure.keySignature}`, `time ${ts.actualBeats}/${ts.beatDuration}`,
              `clef ${measure.clef}`, `xpose ${measure.transposeIndex}`,
              `bars ${measure.getStartBarline().barline}-${measure.getEndBarline().barline}`,
              `tempo ${measure.tempo.display ? measure.tempo.bpm + '/' + measure.tempo.beatDuration : '-'}`];
            const voices = measure.voices.map((voice: any) => voice.notes.map((note: any) => {
              // a slash shows no pitch, so the export puts it on the middle line
              const pitches = note.isRest() ? 'r' : note.isSlash() ? '/' :
                note.pitches.map((p: any) => `${p.letter}${p.accidental}${p.octave}`).join('.');
              const head = note.noteHead && note.noteHead !== 'n' ? `<${note.noteHead}>` : '';
              const grace = note.graceNotes.length ? `g${note.graceNotes.length}` : '';
              const lyrics = note.getTrueLyrics().map((ly: any) => ly.getText()).join('|');
              const arts = note.articulations.map((a: any) => a.articulation).join(',');
              const orns = note.getOrnaments().map((o: any) => o.ornament).join(',');
              const tuplet = note.isTuplet ? 't' : '';
              return `${pitches}${head}:${note.tickCount}${tuplet}${grace}` +
                `${lyrics ? '"' + lyrics + '"' : ''}${arts ? '[' + arts + ']' : ''}${orns ? '{' + orns + '}' : ''}`;
            }).join(' '));
            lines.push(head.join(' ') + ' | ' + voices.join(' || '));
          });
        });
        return lines;
      };
      let first: any = null;
      let exported = '';
      let second: any = null;
      try {
        first = Smo.XmlToSmo.convert(parse(text));
        const exportedDoc = Smo.SmoToXml.convert(first);
        exported = new XMLSerializer().serializeToString(exportedDoc);
        second = Smo.XmlToSmo.convert(parse(exported));
      } catch (e: any) {
        problems.push(`${first ? 'export' : 'import'} failed: ${e?.stack ?? e}`.split('\n').slice(0, 4).join('\n      '));
        return { problems, exported };
      }
      const a = summarize(first);
      const b = summarize(second);
      if (first.staves.length === 1 && first.staves[0].measures.length === 1 && text.length > 5000) {
        problems.push('the import gave the default score');
      }
      // Smoosic spreads a tuplet's ticks over its notes as whole numbers (1366, 1365, 1365) or
      // exactly (1365.33 each), depending on how it was read.  Either is the same music.
      const tupletTicks = /(\d+(?:\.\d+)?)t/g;
      const sameMusic = (x: string | undefined, y: string | undefined) => {
        if (x === undefined || y === undefined) {
          return x === y;
        }
        if (x.replace(tupletTicks, 't') !== y.replace(tupletTicks, 't')) {
          return false;
        }
        const xt = [...x.matchAll(tupletTicks)].map((m) => parseFloat(m[1]));
        const yt = [...y.matchAll(tupletTicks)].map((m) => parseFloat(m[1]));
        return xt.every((ticks, ix) => Math.abs(ticks - yt[ix]) < 1);
      };
      for (let i = 0; i < Math.max(a.length, b.length) && problems.length < 6; ++i) {
        if (!sameMusic(a[i], b[i])) {
          problems.push(`import:   ${a[i] ?? '(none)'}\n      again:    ${b[i] ?? '(none)'}`);
        }
      }
      return { problems, exported };
    }, file);
    const base = file.replace(/[\\/]/g, '_').replace(/\.(xml|mxl|musicxml)$/i, '');
    fs.writeFileSync(path.join(outDir, base + '.musicxml'), result.exported);
    const errors = editorErrors(ed).slice(before);
    const problems = [...result.problems, ...errors.slice(0, 2), ...warnings.slice(0, 2).map((w) => 'console: ' + w)];
    if (problems.length) {
      failures.push(`${file}:\n    ${problems.join('\n    ')}`);
    }
  }
  console.log(`${files.length} MusicXML scores, ${failures.length} with differences\n` + failures.join('\n'));
  expect(failures).toEqual([]);
});

/** The notes of each staff, one line per measure, as text the page can evaluate */
const summarizeNotes = `(score) => score.staves.map((staff) => staff.measures.map((measure) =>
  measure.voices.map((voice) => voice.notes.map((note) =>
    (note.isRest() ? 'r' : note.pitches.map((p) => p.letter + p.accidental + p.octave).join('.')) + ':' +
    Math.round(note.tickCount)).join(' ')).join(' || ')).join('\\n')).join('\\n')`;

/**
 * Finale and most other programs exchange compressed MusicXML (.mxl): a zip archive with the file
 * 'mimetype' first and stored, META-INF/container.xml naming the score file, and the score.  Save a
 * score in that format from the Save dialog, check the archive, and open it again.
 */
test('a score saved as compressed MusicXML opens again', async ({ page }) => {
  test.skip(published(), 'the published Smoosic has no compressed MusicXML format');
  const ed = await openEditor(page);
  // a voice with lyrics and a piano part of two staves
  const before = await page.evaluate(async (summarizeText: string) => {
    const app = (window as any).smoApp;
    const Smo = (window as any).Smo;
    const text = await (await fetch('/smoscores/Dichterliebe01.xml')).text();
    const score = Smo.XmlToSmo.read(new DOMParser().parseFromString(text, 'text/xml'));
    score.scoreInfo.name = 'Dichterliebe';
    await app.view.changeScore(score);
    app.view.markScoreSaved();
    return { staves: app.view.storeScore.staves.length, notes: eval(summarizeText)(app.view.storeScore) };
  }, summarizeNotes);
  await waitForDraw(page);
  expect(before.staves).toBe(3);

  await openMenu(page, 'fileMenu', 'Save');
  const save = dialog(page, 'Save File');
  await save.control('format-select').selectOption('.mxl');
  await expect(save.control('save-saveFileName-input')).toHaveValue('Dichterliebe.mxl');
  const download = page.waitForEvent('download', { timeout: 15000 });
  await save.ok.click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Dichterliebe.mxl');
  fs.mkdirSync(outDir, { recursive: true });
  const saved = path.join(outDir, 'saved-Dichterliebe.mxl');
  await file.saveAs(saved);
  await page.locator('.attributeModal .dlg-title', { hasText: 'Save File' }).waitFor({ state: 'detached' });

  // The first entry of the zip is 'mimetype', stored (not compressed), holding the media type
  const bytes = fs.readFileSync(saved);
  expect(bytes.readUInt32LE(0), 'a zip local file header').toBe(0x04034b50);
  expect(bytes.readUInt16LE(8), 'mimetype is stored').toBe(0);
  const nameLength = bytes.readUInt16LE(26);
  const extraLength = bytes.readUInt16LE(28);
  expect(bytes.toString('latin1', 30, 30 + nameLength)).toBe('mimetype');
  const dataStart = 30 + nameLength + extraLength;
  expect(bytes.toString('latin1', dataStart, dataStart + bytes.readUInt32LE(18)))
    .toBe('application/vnd.recordare.musicxml');

  // The container names the score, a partwise MusicXML document
  const contents = await page.evaluate(async (base64: string) => {
    const zip = await (window as any).JSZip.loadAsync(base64, { base64: true });
    const container = await zip.file('META-INF/container.xml').async('text');
    const rootFile = new DOMParser().parseFromString(container, 'text/xml').getElementsByTagName('rootfile')[0];
    const rootPath = rootFile.getAttribute('full-path');
    const root = await zip.file(rootPath).async('text');
    return { rootPath, mediaType: rootFile.getAttribute('media-type'), start: root.slice(0, 300) };
  }, bytes.toString('base64'));
  expect(contents.rootPath).toBe('Dichterliebe.musicxml');
  expect(contents.mediaType).toBe('application/vnd.recordare.musicxml+xml');
  expect(contents.start).toContain('<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN"');

  // Open it with File > Open: the same notes come back
  await page.evaluate(async () => {
    const app = (window as any).smoApp;
    const Smo = (window as any).Smo;
    await app.view.changeScore(Smo.SmoScore.getDefaultScore(Smo.SmoScore.defaults, null));
    app.view.markScoreSaved();
  });
  await waitForDraw(page);
  await openMenu(page, 'fileMenu', 'Open');
  const open = dialog(page, 'Load File');
  await open.root.locator('input[type=file]').first().setInputFiles(saved);
  await expect(open.ok).toBeEnabled();
  await open.ok.click();
  await page.locator('.attributeModal .dlg-title', { hasText: 'Load File' }).waitFor({ state: 'detached' });
  await expect.poll(() => page.evaluate(() => (window as any).smoApp.view.storeScore.staves.length)).toBe(3);
  await waitForDraw(page);
  const after = await page.evaluate((summarizeText: string) =>
    eval(summarizeText)((window as any).smoApp.view.storeScore), summarizeNotes);
  expect(after).toBe(before.notes);
  expect(editorErrors(ed)).toEqual([]);
});

/** A damaged .mxl file is not opened, and the user is told why */
test('a damaged compressed MusicXML file is reported', async ({ page }) => {
  test.skip(published(), 'the published Smoosic does not report this');
  await openEditor(page);
  fs.mkdirSync(outDir, { recursive: true });
  const damaged = path.join(outDir, 'damaged.mxl');
  fs.writeFileSync(damaged, 'this is not a zip archive');
  const staves = await page.evaluate(() => (window as any).smoApp.view.storeScore.staves.length);
  await openMenu(page, 'fileMenu', 'Open');
  const open = dialog(page, 'Load File');
  await open.root.locator('input[type=file]').first().setInputFiles(damaged);
  await expect(open.ok).toBeEnabled();
  await open.ok.click();
  await expect(page.locator('.attributeModal')).toContainText('not a compressed MusicXML file');
  await page.locator('.attributeModal button.ok-button').click();
  expect(await page.evaluate(() => (window as any).smoApp.view.storeScore.staves.length)).toBe(staves);
});

/**
 * Note heads and slashes: a score made in Smoosic with X, triangle and diamond heads and a slash
 * exports the MusicXML notehead of each, and reads back with heads that draw the same.  A file with
 * a slash notation region (measure-style/slash) reads as slash notes.
 */
test('note heads and slashes survive export and import', async ({ page }) => {
  test.skip(published(), 'the published Smoosic does not export note heads');
  const ed = await openEditor(page);
  const result = await page.evaluate(async () => {
    const app = (window as any).smoApp;
    const Smo = (window as any).Smo;
    const score = Smo.SmoScore.getDefaultScore(Smo.SmoScore.defaults, null);
    const measure = score.staves[0].measures[0];
    const note = (ticks: number, pitches: string[], noteHead: string, noteType = 'n') => {
      const params = Smo.SmoNote.defaults;
      params.pitches = pitches.map((p) => ({ letter: p[0], accidental: 'n', octave: parseInt(p[1], 10) }));
      params.ticks = { numerator: ticks, denominator: 1, remainder: 0 };
      params.stemTicks = ticks;
      params.noteHead = noteHead;
      params.noteType = noteType;
      return new Smo.SmoNote(params);
    };
    // a filled diamond half note, a hollow triangle quarter, an X chord and a slash
    measure.voices[0].notes = [note(8192, ['c5'], 'D2'), note(4096, ['a4'], 'T1'),
      note(2048, ['c4', 'e4'], 'X2'), note(2048, ['g5'], '', '/')];
    await app.view.changeScore(score);
    const doc = Smo.SmoToXml.convert(app.view.storeScore);
    const xml = new XMLSerializer().serializeToString(doc);
    const notes = [...doc.querySelectorAll('note')].map((n: Element) => ({
      step: n.querySelector('pitch step')?.textContent + (n.querySelector('pitch octave')?.textContent ?? ''),
      head: n.querySelector('notehead')?.textContent ?? '',
      filled: n.querySelector('notehead')?.getAttribute('filled') ?? '',
      stem: n.querySelector('stem')?.textContent ?? ''
    }));
    const again = Smo.XmlToSmo.read(new DOMParser().parseFromString(xml, 'text/xml'));
    const read = again.staves[0].measures[0].voices[0].notes.map((n: any) => `${n.noteType}${n.noteHead}`);

    // Slash notation from another program: the second measure is in slash notation
    const pitch = (step: string) => `<pitch><step>${step}</step><octave>4</octave></pitch>`;
    const quarters = (steps: string[], extra = '') => steps.map((s) =>
      `<note>${pitch(s)}<duration>1</duration><voice>1</voice><type>quarter</type>${extra}</note>`).join('');
    const slashXml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list>
<part id="P1">
<measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key>
<time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
${quarters(['C', 'D'])}${quarters(['E'], '<notehead>circle-x</notehead>')}${quarters(['F'], '<notehead>slash</notehead>')}</measure>
<measure number="2"><attributes><measure-style><slash type="start" use-stems="no"/></measure-style></attributes>
${quarters(['B', 'B', 'B', 'B'])}</measure>
<measure number="3"><attributes><measure-style><slash type="stop"/></measure-style></attributes>
${quarters(['G'], '<notehead filled="no">x</notehead>')}${quarters(['A'], '<notehead>do</notehead>')}${quarters(['B', 'C'])}</measure>
</part></score-partwise>`;
    const slashScore = Smo.XmlToSmo.read(new DOMParser().parseFromString(slashXml, 'text/xml'));
    const slashRead = slashScore.staves[0].measures.map((m: any) =>
      m.voices[0].notes.map((n: any) => `${n.noteType}${n.noteHead === 'n' ? '' : n.noteHead}`).join(' '));
    await app.view.changeScore(slashScore);
    return { notes, read, slashRead, xml };
  });
  await waitForDraw(page);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'noteheads.musicxml'), result.xml);
  expect(result.notes).toEqual([
    { step: 'C5', head: 'diamond', filled: 'yes', stem: '' },
    { step: 'A4', head: 'triangle', filled: 'no', stem: '' },
    { step: 'C4', head: 'x', filled: '', stem: '' },
    { step: 'E4', head: 'x', filled: '', stem: '' },
    // one slash, on the middle line, without a stem
    { step: 'B4', head: 'slash', filled: '', stem: 'none' }
  ]);
  // the heads read back draw the same: a filled diamond, a hollow triangle, an X
  expect(result.read).toEqual(['nD2', 'nT1', 'nX', '/n']);
  expect(result.slashRead).toEqual(['n n nCX /', '/ / / /', 'nX1 nDO n n']);
  expect(editorErrors(ed)).toEqual([]);
});
