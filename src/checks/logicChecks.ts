import { Smo } from '../../index';
import * as smoosicLibrary from 'smoosic';
import { SuiApplication, SmoScore, SmoToXml, XmlToSmo, SmoToMidi, MidiToSmo, parseMidi, SuiScoreViewOperations,
  SmoMeasureFormat, SmoInstrument } from 'smoosic';
import { finishQUnit } from '../demoStatus';
import { loadManifest, loadScoreFile, ScoreManifest, ReferenceScore } from '../scoreFiles';
import { scoreShape, pitchSequence, measureTicks, timeSignatureText } from './shape';
import { timeSignatureDemo } from '../timeSignatureDemo';
import { beamGroupsDemo } from '../beamGroupsDemo';
import { ornamentFingeringDemo } from '../ornamentFingeringDemo';
import { graceNoteDemo } from '../graceNoteDemo';
import { guitarTabDemo } from '../guitarTabDemo';

/**
 * Logic checks of the packaged Smoosic library (logic.html).  Everything here goes through the names
 * that 'smoosic' exports, the way an application using the library would.  The checks run in the
 * browser because the library needs a DOM; they do not compare pictures (see ../../checks/visual.spec.ts).
 */
export class logicChecks {
  static async run() {
    const domContainer = document.getElementById('outer-container');
    if (!domContainer) {
      throw new Error('no outer-container');
    }
    const app = await Smo.SuiApplication.configure({ mode: 'library', domContainer });
    const view = app.view;
    if (!view) {
      throw new Error('no view');
    }
    const manifest = await loadManifest();
    logicChecks.manifestChecks(manifest);
    logicChecks.roundTripChecks(manifest);
    logicChecks.editChecks(view);
    logicChecks.featureDemoChecks(view);
    logicChecks.midiVoiceChecks();
    logicChecks.enharmonicKeyChecks(view);
    logicChecks.selectionChecks(view, manifest);
    logicChecks.vexExportChecks(view, manifest);
    logicChecks.endingChecks(view);
    finishQUnit(QUnit);
    QUnit.start();
    return app;
  }
  /**
   * True if this browser has no XSLT and the Smoosic is the published 2.0.5 or earlier, which needs it
   * to write MusicXML.
   */
  static xsltBug(): boolean {
    const source = (window as any).smoDemo?.smoosic ?? {};
    const version: string = source.version ?? '';
    return typeof XSLTProcessor === 'undefined' && source.source === 'published' && /^([01]\.|2\.0\.[0-5]$)/.test(version);
  }
  /**
   * True if the Smoosic is the published 2.0.5 or earlier, which imports a MIDI track as one voice.
   */
  static publishedThrough205(): boolean {
    const source = (window as any).smoDemo?.smoosic ?? {};
    const version: string = source.version ?? '';
    return source.source === 'published' && /^([01]\.|2\.0\.[0-5]$)/.test(version);
  }
  /**
   * A one-track MIDI file (format 1, with a 4/4 conductor track) from notes given in MIDI ticks,
   * 480 to a quarter note.
   */
  static midiFile(notes: { start: number, dur: number, pitch: number }[]): Uint8Array {
    const vlq = (n: number): number[] => {
      const bytes = [n & 0x7f];
      n >>= 7;
      while (n > 0) {
        bytes.unshift((n & 0x7f) | 0x80);
        n >>= 7;
      }
      return bytes;
    };
    const chunk = (id: string, data: number[]): number[] => [...id.split('').map((c) => c.charCodeAt(0)),
      (data.length >> 24) & 255, (data.length >> 16) & 255, (data.length >> 8) & 255, data.length & 255, ...data];
    const events: { t: number, on: boolean, pitch: number }[] = [];
    notes.forEach((n) => {
      events.push({ t: n.start, on: true, pitch: n.pitch });
      events.push({ t: n.start + n.dur, on: false, pitch: n.pitch });
    });
    events.sort((a, b) => a.t - b.t || (a.on === b.on ? 0 : a.on ? 1 : -1));
    const track: number[] = [];
    let last = 0;
    events.forEach((e) => {
      track.push(...vlq(e.t - last), e.on ? 0x90 : 0x80, e.pitch, e.on ? 80 : 0);
      last = e.t;
    });
    track.push(0, 0xff, 0x2f, 0);
    const conductor = [0, 0xff, 0x58, 4, 4, 2, 24, 8, 0, 0xff, 0x2f, 0];
    return new Uint8Array([...chunk('MThd', [0, 1, 0, 2, 1, 0xe0]), ...chunk('MTrk', conductor), ...chunk('MTrk', track)]);
  }
  /**
   * MIDI import puts notes that overlap in one track in separate voices (Smoosic #4).  The published
   * Smoosic 2.0.5 imports a track as one voice, so this runs against the local Smoosic only.
   */
  static midiVoiceChecks() {
    QUnit.module('midi import');
    const voiceTest = logicChecks.publishedThrough205() ? QUnit.test.skip : QUnit.test;
    voiceTest('a note held under moving notes is a second voice', (assert) => {
      const q = 480;
      // C4 held for a whole note under the quarter notes E5 F5 G5 A5
      const bytes = logicChecks.midiFile([{ start: 0, dur: 4 * q, pitch: 60 },
        { start: 0, dur: q, pitch: 76 }, { start: q, dur: q, pitch: 77 }, { start: 2 * q, dur: q, pitch: 79 }, { start: 3 * q, dur: q, pitch: 81 }]);
      const score = new MidiToSmo(parseMidi(bytes), 1024).convert();
      const voices = score.staves[0].measures[0].voices.map((voice) => voice.notes.map((note) =>
        note.pitches.map((p) => `${p.letter}${p.octave}`).join('+') + '/' + note.tickCount).join(' '));
      assert.equal(score.staves.length, 1, 'one staff');
      assert.deepEqual(voices, ['e5/4096 f5/4096 g5/4096 a5/4096', 'c4/16384'], 'the quarter notes in voice 1, the held note in voice 2');
    });
  }
  /**
   * The reference scores cover what the spec asks for (FR-017, SC-006) and all of them load.
   */
  static manifestChecks(manifest: ScoreManifest) {
    QUnit.module('reference scores');
    QUnit.test('every category is covered', (assert) => {
      const covered = new Set<string>();
      manifest.scores.forEach((ss) => ss.covers.forEach((cc) => covered.add(cc)));
      const missing = manifest.categories.filter((cc) => !covered.has(cc));
      assert.deepEqual(missing, [], 'categories with no reference score');
    });
    QUnit.test('at least six scores are compared visually', (assert) => {
      assert.ok(manifest.scores.filter((ss) => ss.pages.length > 0).length >= 6);
    });
    manifest.scores.forEach((entry) => {
      QUnit.test(`${entry.name} loads`, async (assert) => {
        const score = await loadScoreFile(entry.file);
        assert.ok(score.staves.length > 0, 'has staves');
        assert.ok(score.staves[0].measures.length > 0, 'has measures');
      });
    });
  }
  /**
   * Save each reference score in each format the manifest names and load it again.
   */
  static roundTripChecks(manifest: ScoreManifest) {
    manifest.scores.forEach((entry: ReferenceScore) => {
      QUnit.module(`round trip ${entry.name}`, (hooks) => {
        let original: SmoScore;
        hooks.before(async () => {
          original = await loadScoreFile(entry.file);
        });
        if (entry.roundTrip.includes('smo')) {
          QUnit.test('SMO JSON', (assert) => {
            const reloaded = SmoScore.deserialize(JSON.stringify(original.serialize()));
            assert.deepEqual(scoreShape(reloaded), scoreShape(original), 'staves, measures, voices and notes');
          });
        }
        if (entry.roundTrip.includes('xml')) {
          // Known issue in the published Smoosic 2.0.5 and earlier: saving MusicXML needs XSLTProcessor,
          // which Chrome and Edge have removed.  Fixed in the Smoosic source after 2.0.5.  QUnit 'todo'
          // tests are expected to fail; one that passes is reported, so this is removed with the fix.
          const xmlTest = logicChecks.xsltBug() ? QUnit.test.todo : QUnit.test;
          xmlTest('MusicXML', (assert) => {
            const reloaded = XmlToSmo.convert(SmoToXml.convert(original));
            assert.equal(reloaded.staves.length, original.staves.length, 'staves');
            original.staves.forEach((staff, ix) => {
              assert.equal(reloaded.staves[ix].measures.length, staff.measures.length, `staff ${ix} measures`);
              assert.deepEqual(measureTicks(reloaded, ix).map((mm) => mm[0]),
                measureTicks(original, ix).map((mm) => mm[0]), `staff ${ix} measure lengths`);
              assert.deepEqual(pitchSequence(reloaded, ix), pitchSequence(original, ix), `staff ${ix} pitches`);
            });
          });
        }
        if (entry.roundTrip.includes('midi')) {
          // MIDI plays the repeats out and has no notation, so only check that the library can read
          // back what it wrote: the same number of staves, and some measures of music.
          QUnit.test('MIDI', (assert) => {
            const bytes = SmoToMidi.convert(original);
            assert.ok(bytes && (bytes as any).length > 0, 'MIDI written');
            const reloaded = new MidiToSmo(parseMidi(bytes), 1024).convert();
            assert.ok(reloaded.staves.length > 0, 'MIDI read back');
            assert.ok(reloaded.staves[0].measures.length > 0, 'MIDI has measures');
          });
        }
      });
    });
  }
  /**
   * Edits through the view, and undo.  Each test starts from a new default score: one 4/4 measure.
   */
  static editChecks(view: SuiScoreViewOperations) {
    const fresh = async () => {
      const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
      score.preferences.autoPlay = false;
      await view.changeScore(score);
      await view.renderPromise();
      return scoreShape(view.score);
    };
    QUnit.module('edits and undo');
    QUnit.test('halve a duration', async (assert) => {
      const before = await fresh();
      const notesBefore = before[0][0].voices[0].length;
      await view.batchDurationOperation('halveDuration');
      await view.renderPromise();
      const after = scoreShape(view.score);
      assert.equal(after[0][0].voices[0].length, notesBefore + 1, 'one more note');
      assert.equal(view.score.staves[0].measures[0].voices[0].notes[0].tickCount, 2048, 'first note is an eighth');
      await view.undo();
      await view.renderPromise();
      assert.deepEqual(scoreShape(view.score), before, 'undo restores the measure');
    });
    QUnit.test('set pitches', async (assert) => {
      const before = await fresh();
      await view.setPitchesPromise(['c', 'd']);
      await view.renderPromise();
      const notes = view.score.staves[0].measures[0].voices[0].notes;
      assert.deepEqual([notes[0].pitches[0].letter, notes[1].pitches[0].letter], ['c', 'd'], 'pitches set');
      await view.undo();
      await view.undo();
      await view.renderPromise();
      assert.deepEqual(scoreShape(view.score), before, 'undo restores the measure');
    });
    QUnit.test('transpose an octave', async (assert) => {
      const before = await fresh();
      const octave = view.score.staves[0].measures[0].voices[0].notes[0].pitches[0].octave;
      await view.transposeSelections(12);
      await view.renderPromise();
      assert.equal(view.score.staves[0].measures[0].voices[0].notes[0].pitches[0].octave, octave + 1, 'up an octave');
      await view.undo();
      await view.renderPromise();
      assert.deepEqual(scoreShape(view.score), before, 'undo restores the measure');
    });
    QUnit.test('add a measure', async (assert) => {
      const before = await fresh();
      await view.addMeasure(true);
      await view.renderPromise();
      assert.equal(view.score.staves[0].measures.length, 2, 'two measures');
      await view.undo();
      await view.renderPromise();
      assert.deepEqual(scoreShape(view.score), before, 'undo removes it');
    });
    // Smoosic #10: the published Smoosic 2.0.5 and earlier lose the padding, so this runs against the
    // local Smoosic only.
    const paddingTest = logicChecks.publishedThrough205() ? QUnit.test.skip : QUnit.test;
    paddingTest('left padding is kept through undo and paste', async (assert) => {
      await fresh();
      const padding = () => [view.score.staves[0].measures[0].format.padLeft,
        view.storeScore.staves[0].measures[0].format.padLeft];
      await view.setMeasureFormat(new SmoMeasureFormat({ ...SmoMeasureFormat.defaults, padLeft: 40 }));
      await view.renderPromise();
      assert.deepEqual(padding(), [40, 40], 'padding set');
      await view.transposeSelections(1);
      await view.undo();
      await view.renderPromise();
      assert.deepEqual(padding(), [40, 40], 'undo of another change keeps the padding');
      await view.copy();
      await view.paste();
      await view.renderPromise();
      assert.deepEqual(padding(), [40, 40], 'paste keeps the padding');
      await view.undo();
      await view.renderPromise();
      assert.deepEqual(padding(), [40, 40], 'undo of the paste keeps the padding');
      await view.undo();
      await view.renderPromise();
      assert.deepEqual(padding(), [0, 0], 'undo of the padding removes it');
      assert.equal(view.storeScore.formattingManager?.measureFormats[0]?.padLeft ?? 0, 0, 'and the saved format has none');
    });
  }
  /**
   * A transposed part key in C#/Db takes the instrument's enharmonic key choice, through the view, undo and
   * MusicXML (Smoosic #87).  The published Smoosic 2.0.5 and earlier have no such choice, so these run
   * against the local Smoosic only.
   */
  static enharmonicKeyChecks(view: SuiScoreViewOperations) {
    const enharmonicTest = logicChecks.publishedThrough205() ? QUnit.test.skip : QUnit.test;
    QUnit.module('enharmonic key');
    const key = () => view.score.staves[0].measures[0].keySignature.toLowerCase();
    const clarinet = (enharmonicKey: boolean) => new SmoInstrument({ ...SmoInstrument.defaults, instrument: 'clarinet',
      instrumentName: 'Clarinet', family: 'woodwind', keyOffset: 2, enharmonicKey } as any);
    enharmonicTest('a Bb part in concert B reads in C#, or Db with the setting', async (assert) => {
      const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
      score.preferences.autoPlay = false;
      await view.changeScore(score);
      await view.renderPromise();
      await view.addKeySignature('b');
      await view.changeInstrument(clarinet(false), view.tracker.selections);
      await view.renderPromise();
      assert.equal(key(), 'c#', 'C# by default');
      await view.changeInstrument(clarinet(true), view.tracker.selections);
      await view.renderPromise();
      assert.equal(key(), 'db', 'Db with the setting');
      assert.equal(view.storeScore.staves[0].measures[0].keySignature.toLowerCase(), 'db', 'in the stored score too');
      await view.undo();
      await view.renderPromise();
      assert.equal(key(), 'c#', 'undo goes back to C#');
      assert.equal((view.score.staves[0].getStaffInstrument(0) as any).enharmonicKey ?? false, false, 'and to the setting off');
    });
    enharmonicTest('MusicXML keeps the key a transposed part is written in', (assert) => {
      const xml = (fifths: number) => `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Clarinet</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>1</divisions><key><fifths>${fifths}</fifths></key>
<time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef>
<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose></attributes>
<note><pitch><step>D</step><alter>-1</alter><octave>5</octave></pitch><duration>4</duration><type>whole</type></note>
</measure></part></score-partwise>`;
      const load = (text: string) => XmlToSmo.convert(new DOMParser().parseFromString(text, 'text/xml'));
      const flat = load(xml(-5));
      assert.equal(flat.staves[0].measures[0].keySignature.toLowerCase(), 'db', 'a part written in Db imports in Db');
      assert.equal((flat.staves[0].getStaffInstrument(0) as any).enharmonicKey, true, 'with the setting on');
      const sharp = load(xml(7));
      assert.equal(sharp.staves[0].measures[0].keySignature.toLowerCase(), 'c#', 'a part written in C# imports in C#');
      assert.equal((sharp.staves[0].getStaffInstrument(0) as any).enharmonicKey, false, 'with the setting off');
      const exported = new XMLSerializer().serializeToString(SmoToXml.convert(flat));
      assert.ok(/<fifths>-5<\/fifths>/.test(exported), 'the Db part exports with 5 flats');
      const again = load(exported);
      assert.equal(again.staves[0].measures[0].keySignature.toLowerCase(), 'db', 'and imports again in Db');
    });
  }
  /**
   * Selection in each music font (Smoosic/Smoosic#91 and #58).  VexFlow 5 draws music as font text, so
   * Smoosic takes element boxes from VexFlow's geometry rather than the SVG.  For each font, in scores
   * with slurs, hairpins, ornaments, lyrics, chord symbols, grace notes and tab:
   * - every note, grace note, lyric, chord symbol and staff modifier has a box, and what is found at the
   *   middle of its box is that element;
   * - a note's box holds its noteheads, and for a note with no text or grace notes, its left and right
   *   edges are within a staff space of the SVG's (text widths measure correctly, only heights don't);
   * - no box had to be measured from the SVG.
   * The published Smoosic 2.0.5 measures the SVG, so this runs against the local Smoosic only.
   */
  static selectionChecks(view: SuiScoreViewOperations, manifest: ScoreManifest) {
    const lib = smoosicLibrary as any;
    const run = typeof lib.getBoxFallbacks === 'function' ? QUnit.test : QUnit.test.skip;
    QUnit.module('selection in each music font');
    const fromManifest = (name: string) => async () => {
      const entry = manifest.scores.find((ss) => ss.name === name);
      if (!entry) {
        throw new Error(`no reference score ${name}`);
      }
      return loadScoreFile(entry.file);
    };
    const scores: { name: string, load: () => Promise<SmoScore> }[] = [
      { name: 'bach-invention', load: fromManifest('bach-invention') },
      { name: 'precious-lord', load: fromManifest('precious-lord') },
      { name: 'grace notes', load: async () => graceNoteDemo.createScore() },
      { name: 'guitar tab', load: async () => guitarTabDemo.createScore() }
    ];
    const staffSpace = 10;
    const middle = (box: any) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2, width: 1, height: 1 });
    const usable = (box: any) => box && [box.x, box.y, box.width, box.height].every((v: number) => Number.isFinite(v))
      && box.width > 0 && box.height > 0;
    ['Bravura', 'Gonville', 'Petaluma', 'Leland'].forEach((font) => scores.forEach((entry) => {
      run(`${entry.name} in ${font}`, async (assert) => {
        await view.changeScore(await entry.load());
        await view.setEngravingFontFamily(font as any);
        await view.renderPromise();
        const pageMap = (view as any).renderer.pageMap;
        const problems: string[] = [];
        let checked = 0;
        view.score.staves.forEach((staff) => {
          staff.measures.forEach((measure) => {
            // the measure's box is inside its SVG group, which with music drawn as font text is taller
            // than the ink (the playback cursor and measure selection use this box)
            const measureBox = measure.svg.logicalBox;
            const group = document.getElementById(measure.id) as any;
            const measurePage = usable(measureBox) ? pageMap.getRenderer(measureBox) : null;
            if (group && measurePage) {
              const svgBox = group.getBBox();
              const x = svgBox.x + measurePage.box.x;
              const y = svgBox.y + measurePage.box.y;
              if (measureBox.x < x - staffSpace || measureBox.y < y - staffSpace
                || measureBox.x + measureBox.width > x + svgBox.width + staffSpace
                || measureBox.y + measureBox.height > y + svgBox.height + staffSpace) {
                problems.push(`staff ${staff.staffId} measure ${measure.measureNumber.measureIndex}: box `
                  + `${Math.round(measureBox.y)}-${Math.round(measureBox.y + measureBox.height)} is outside the SVG's `
                  + `${Math.round(y)}-${Math.round(y + svgBox.height)}`);
              }
            } else if (group) {
              problems.push(`staff ${staff.staffId} measure ${measure.measureNumber.measureIndex}: no box`);
            }
            measure.voices.forEach((voice, voiceIx) => {
              voice.notes.forEach((note: any, tick: number) => {
                const where = `staff ${staff.staffId} measure ${measure.measureNumber.measureIndex} voice ${voiceIx} tick ${tick}`;
                const box = note.logicalBox;
                if (!usable(box)) {
                  problems.push(`${where}: no box`);
                  return;
                }
                checked += 1;
                const found = pageMap.findArtifact(middle(box)).selections.some((sel: any) =>
                  sel.selector.staff === staff.staffId && sel.selector.measure === measure.measureNumber.measureIndex
                  && sel.selector.voice === voiceIx && sel.selector.tick === tick);
                if (!found) {
                  problems.push(`${where}: the middle of its box finds something else`);
                }
                // the noteheads are in the box
                const vexNote = note.vexNote;
                const page = pageMap.getRenderer(box);
                if (vexNote && page && typeof vexNote.getYs === 'function' && !note.isRest()) {
                  const outside = vexNote.getYs().filter((yy: number) => yy + page.box.y < box.y - 1 || yy + page.box.y > box.y + box.height + 1);
                  if (outside.length) {
                    problems.push(`${where}: noteheads outside its box`);
                  }
                }
                // with nothing beside it, the box is as wide as the SVG says
                const svgEl = note.renderId ? document.getElementById(note.renderId) as any : null;
                if (svgEl && page && note.textModifiers.length === 0 && note.graceNotes.length === 0) {
                  const svgBox = svgEl.getBBox();
                  const left = svgBox.x + page.box.x;
                  const right = left + svgBox.width;
                  if (Math.abs(left - box.x) > staffSpace || Math.abs(right - (box.x + box.width)) > staffSpace) {
                    problems.push(`${where}: box ${Math.round(box.x)}-${Math.round(box.x + box.width)}, SVG ${Math.round(left)}-${Math.round(right)}`);
                  }
                }
                // grace notes, lyrics and chord symbols are found at the middle of their boxes
                [...note.graceNotes, ...note.textModifiers].forEach((mod: any) => {
                  if (!usable(mod.logicalBox)) {
                    if (mod.ctor === 'SmoGraceNote' || (mod.getText && mod.getText().length)) {
                      problems.push(`${where}: ${mod.ctor} has no box`);
                    }
                    return;
                  }
                  checked += 1;
                  const tabs = pageMap.findModifierTabs(middle(mod.logicalBox));
                  if (!tabs.some((tab: any) => tab.modifier.attrs.id === mod.attrs.id)) {
                    problems.push(`${where}: ${mod.ctor} not found at the middle of its box`);
                  }
                });
              });
            });
          });
          // slurs, ties, hairpins and other staff modifiers
          staff.modifiers.forEach((mod: any) => {
            if (!usable(mod.logicalBox)) {
              // a marking that was drawn needs a box to be selected (VexFlow 5 gives a tie an empty one)
              if (mod.element) {
                problems.push(`${mod.ctor} ${mod.attrs.id} was drawn but has no box`);
              }
              return;
            }
            checked += 1;
            const tabs = pageMap.findModifierTabs(middle(mod.logicalBox));
            if (!tabs.some((tab: any) => tab.modifier.attrs.id === mod.attrs.id)) {
              problems.push(`${mod.ctor} ${mod.attrs.id} not found at the middle of its box`);
            }
          });
        });
        assert.ok(checked > 10, `${checked} elements checked`);
        assert.deepEqual(problems.slice(0, 10), [], `${problems.length} problems`);
        assert.deepEqual(lib.getBoxFallbacks(), [], 'no box was measured from the SVG');
      });
    }));
  }
  /**
   * The VexFlow code Smoosic exports runs with the VexFlow Smoosic is built on (Smoosic/Smoosic#91):
   * a score with tuplets, chord symbols, ornaments, lyrics and stems both ways is exported and the code
   * runs without errors and draws notes.  The published Smoosic 2.0.5 exports VexFlow 4 code, so this
   * runs against the local Smoosic only.
   */
  static vexExportChecks(view: SuiScoreViewOperations, manifest: ScoreManifest) {
    const lib = smoosicLibrary as any;
    const run = typeof lib.getBoxFallbacks === 'function' && lib.SmoToVex ? QUnit.test : QUnit.test.skip;
    QUnit.module('VexFlow code export');
    run('exported code for solovey runs with VexFlow 5', async (assert) => {
      const entry = manifest.scores.find((ss) => ss.name === 'solovey');
      assert.ok(entry, 'the solovey reference score');
      await view.changeScore(await loadScoreFile(entry!.file));
      await view.renderPromise();
      const divId = 'vex-export-check';
      let div = document.getElementById(divId);
      if (!div) {
        div = document.createElement('div');
        div.id = divId;
        document.body.appendChild(div);
      }
      div.innerHTML = '';
      const code: string = lib.SmoToVex.convert(view.score, { div: divId, page: 0 });
      assert.ok(/const VF = VexFlow;/.test(code), 'the code uses the VexFlow 5 global');
      assert.notOk(/first_note|stem_direction|num_notes|setMusicFont|Vex\.Flow/.test(code), 'no VexFlow 4 names');
      let error = '';
      try {
        new Function('VexFlow', `${code}\nmain();`)(lib.VexFlow);
      } catch (e: any) {
        error = String(e?.message ?? e);
      }
      assert.equal(error, '', 'the code runs');
      assert.ok(div.querySelectorAll('.vf-stavenote').length > 10, 'it draws notes');
      div.remove();
    });
  }
  /**
   * Endings (voltas) and multi-measure rests (Smoosic/Smoosic#91):
   * - an ending that crosses system breaks is drawn in part on every line it crosses (before, an ending
   *   was drawn only if it fitted on one line);
   * - the VexFlow code exported for the score runs (VexFlow 5's Volta.draw takes no stave);
   * - with multi-measure rests, each rest's measure box is inside its SVG group.
   * The published Smoosic 2.0.5 doesn't have these fixes, so this runs against the local Smoosic only.
   */
  static endingChecks(view: SuiScoreViewOperations) {
    const lib = smoosicLibrary as any;
    const run = typeof lib.SmoSystemStaff?.prototype?.getVoltasCrossing === 'function' ? QUnit.test : QUnit.test.skip;
    QUnit.module('endings and multi-measure rests');
    /** the default score, 24 measures long */
    const longScore = (): SmoScore => {
      const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
      while (score.staves[0].measures.length < 24) {
        score.addMeasure(score.staves[0].measures.length - 1);
      }
      return score;
    };
    run('an ending across system breaks is drawn on every line', async (assert) => {
      const score = longScore();
      const params = lib.SmoVolta.defaults;
      params.startBar = 2;
      params.endBar = 20;
      params.number = 1;
      lib.SmoOperation.addEnding(score, new lib.SmoVolta(params));
      await view.changeScore(score);
      await view.renderPromise();
      const staff = view.score.staves[0];
      const ending = (staff as any).getVoltasCrossing(2, 20)[0];
      assert.ok(ending, 'the ending is in the score');
      const lines = new Set(staff.measures.filter((mm) => mm.measureNumber.measureIndex >= 2 && mm.measureNumber.measureIndex <= 20)
        .map((mm) => mm.svg.lineIndex));
      assert.ok(lines.size > 1, `the ending crosses ${lines.size} lines`);
      const drawnLines = new Set((ending.elements as Element[]).filter((el) => el.isConnected && el.querySelector('rect'))
        .map((el) => [...el.classList].find((cc) => cc.startsWith('smo-line-'))));
      const missing = [...lines].filter((line) => !drawnLines.has(`smo-line-${line}`));
      assert.deepEqual(missing, [], 'every line it crosses has part of it');
      // the exported VexFlow code draws the ending
      const divId = 'vex-ending-check';
      const div = document.createElement('div');
      div.id = divId;
      document.body.appendChild(div);
      let error = '';
      let code = '';
      try {
        code = lib.SmoToVex.convert(view.score, { div: divId, page: 0 });
        new Function('VexFlow', `${code}\nmain();`)(lib.VexFlow);
      } catch (e: any) {
        // name the line of exported code that failed (new Function adds 2 lines before the code)
        const at = /<anonymous>:(\d+):\d+/.exec(String(e?.stack ?? ''));
        const line = at ? code.split('\n')[parseInt(at[1], 10) - 3] : undefined;
        error = String(e?.message ?? e) + (line ? ` at: ${line.trim()}` : '');
      }
      div.remove();
      assert.equal(error, '', 'the exported code runs');
    });
    run('a multi-measure rest has a box inside its SVG group', async (assert) => {
      const score = longScore();
      score.staves[0].partInfo.expandMultimeasureRests = false;
      await view.changeScore(score);
      await view.renderPromise();
      const pageMap = (view as any).renderer.pageMap;
      const staffSpace = 10;
      let rests = 0;
      const problems: string[] = [];
      view.score.staves[0].measures.forEach((measure) => {
        const group = document.getElementById(measure.id) as any;
        if (!group || !((measure.svg as any).multimeasureLength > 0)) {
          return;
        }
        rests += 1;
        const box = measure.svg.logicalBox;
        const page = pageMap.getRenderer(box);
        const svgBox = group.getBBox();
        const x = svgBox.x + page.box.x;
        const y = svgBox.y + page.box.y;
        if (box.x < x - staffSpace || box.y < y - staffSpace || box.x + box.width > x + svgBox.width + staffSpace
          || box.y + box.height > y + svgBox.height + staffSpace) {
          problems.push(`measure ${measure.measureNumber.measureIndex}: box ${Math.round(box.x)},${Math.round(box.y)} `
            + `${Math.round(box.width)}x${Math.round(box.height)}, SVG ${Math.round(x)},${Math.round(y)} `
            + `${Math.round(svgBox.width)}x${Math.round(svgBox.height)}`);
        }
      });
      assert.ok(rests > 0, `${rests} multi-measure rests drawn`);
      assert.deepEqual(problems, [], 'each box is inside its SVG group');
    });
  }
  /**
   * The feature demos end with the score they promise.
   */
  static featureDemoChecks(view: SuiScoreViewOperations) {
    QUnit.module('feature demos');
    QUnit.test('time signature with preserve music', async (assert) => {
      const before = pitchSequence(timeSignatureDemo.createScore());
      await timeSignatureDemo.steps(view);
      const measures = view.score.staves[0].measures;
      assert.equal(measures.length, 3, 'two 4/4 measures become three 3/4 measures');
      assert.deepEqual(measures.map((mm) => timeSignatureText(mm)), ['3/4', '3/4', '3/4'], 'all 3/4');
      assert.deepEqual(pitchSequence(view.score), before, 'the same notes in the same order');
    });
    QUnit.test('beam groups', async (assert) => {
      await beamGroupsDemo.steps(view);
      const groups = view.score.staves[0].measures.map((mm) => {
        const prefs: any = mm.modifiers.find((mod: any) => mod.ctor === 'SmoBeamPreferences');
        return prefs ? prefs.groups : [];
      });
      assert.deepEqual(groups, beamGroupsDemo.groups, 'each measure has its beam groups');
    });
    // The notes the player and MIDI export play for the ornament demo's first measure (Smoosic #1).
    // The published Smoosic 2.0.5 doesn't export PopulateAudioData or play ornament accidentals, so
    // this runs against the local Smoosic only.
    const populate = (smoosicLibrary as any).PopulateAudioData;
    const playbackTest = typeof populate === 'function' ? QUnit.test : QUnit.test.skip;
    playbackTest('ornament playback', (assert) => {
      const score = ornamentFingeringDemo.createScore();
      const roadmap = new (smoosicLibrary as any).ScoreRoadMapBuilder(score);
      roadmap.populate(0);
      populate(score, roadmap);
      const notes = score.staves[0].measures[0].voices[0].notes;
      const played = (tick: number): string[] => notes[tick].audioData.playedNotes.map((pn: any) =>
        pn.pitches.map((p: any) => `${p.letter}${p.accidental === 'n' ? '' : p.accidental}`).join('+'));
      const trill = played(0);
      assert.ok(trill.length > 2 && trill.every((name, ix) => name === (ix % 2 === 0 ? 'c' : 'd#')),
        `the trill with a sharp above alternates C and D#: ${trill.join(' ')}`);
      assert.deepEqual(played(1), ['eb', 'd', 'c#', 'd'], 'the turn plays its flat above and sharp below');
      assert.deepEqual(played(2), ['e', 'f', 'e', 'd', 'e'], 'the delayed turn comes after the main note');
      assert.deepEqual(played(3), ['f', 'g', 'f'], 'the mordent plays main, upper, main');
      const lengths = notes.map((note: any) => note.audioData.playedNotes.reduce((sum: number, pn: any) => sum + pn.duration, 0));
      assert.deepEqual(lengths.map((n: number) => Math.round(n)), [4096, 4096, 4096, 4096], 'each ornament fits in its quarter note');
    });
  }
}
