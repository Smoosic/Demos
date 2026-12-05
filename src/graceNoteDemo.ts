import { Smo } from '../index';
import { SmoScore, SuiScoreViewOperations, SmoMeasure, SmoMusic } from 'smoosic';
/**
 * Editable grace notes (Smoosic issue #73), in two measures:
 * - measure 1, note 1: a grace chord, slashed, with a slur from the grace chord to its note
 * - measure 1, note 2: dotted grace notes (a dotted eighth and a sixteenth), slurred together
 * - measure 1, note 3: four sixteenth grace notes with the beam broken after the second
 * - measure 1, note 4: three sixteenth grace notes with a slur over them, and a slur from the last one to the note
 * - measure 2: a slur from a note to the grace note of the next note
 *
 * The notes are built with calls the published Smoosic already has; the grace notes, their beam states
 * and the slurs on grace notes are added to the score's saved form, which is then loaded.  So this file
 * compiles against the published Smoosic as well as the local one.
 */
export class graceNoteDemo {
  /** a note selector in the score's saved form; grace is the grace note index, or -1 for the note */
  static selector(measure: number, tick: number, grace: number = -1) {
    return { staff: 0, measure, voice: 0, tick, pitches: grace >= 0 ? [grace] : [] };
  }
  /** a grace note in the saved form */
  static grace(letters: string, octave: number, ticks: number, more: any = {}) {
    const pitches = letters.split('').map((letter) => ({ letter, accidental: 'n', octave }));
    return { ctor: 'SmoGraceNote', pitches, ticks: { numerator: ticks, denominator: 1, remainder: 0 }, ...more };
  }
  static createScore(): SmoScore {
    const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
    score.preferences.autoPlay = false;
    const startPitch = SmoMeasure.defaultPitchForClef['treble'];
    while (score.staves[0].measures.length < 2) {
      score.addMeasure(score.staves[0].measures.length);
    }
    ['cdef', 'gabc'].forEach((letters, ix) => {
      const measure = score.staves[0].measures[ix];
      measure.voices = [{ notes: SmoMusic.notesFromLetters(startPitch, 'treble', 'c', 4096, letters) }];
    });
    return graceNoteDemo.addGraceNotes(score);
  }
  /**
   * Add the grace notes and the slurs on them to the score's saved form, and load it
   */
  static addGraceNotes(score: SmoScore): SmoScore {
    const doc: any = score.serialize({ skipStaves: false, useDictionary: false, preserveStaffIds: false });
    const staff = doc.staves[0];
    const g = graceNoteDemo.grace;
    const notes = (measure: number) => staff.measures[measure].voices[0].notes;
    notes(0)[0].graceNotes = [g('eg', 4, 2048, { slash: true })];
    notes(0)[1].graceNotes = [g('f', 4, 3072), g('g', 4, 1024)];
    notes(0)[2].graceNotes = [g('a', 4, 1024), g('g', 4, 1024, { beamState: 'end' }), g('a', 4, 1024), g('b', 4, 1024)];
    notes(0)[3].graceNotes = [g('c', 5, 1024), g('b', 4, 1024), g('a', 4, 1024)];
    notes(1)[1].graceNotes = [g('b', 4, 2048)];
    const sel = graceNoteDemo.selector;
    const slur = (from: any, to: any) => ({ ctor: 'SmoSlur', startSelector: from, endSelector: to });
    staff.modifiers = (staff.modifiers ?? []).concat([
      slur(sel(0, 0, 0), sel(0, 0)),
      slur(sel(0, 1, 0), sel(0, 1, 1)),
      slur(sel(0, 3, 0), sel(0, 3, 2)),
      slur(sel(0, 3, 2), sel(0, 3)),
      slur(sel(1, 0), sel(1, 1, 0))
    ]);
    return SmoScore.deserialize(JSON.stringify(doc));
  }
  /**
   * The steps, on a view that shows a score from {@link createScore}.
   */
  static async steps(view: SuiScoreViewOperations) {
    await view.changeScore(graceNoteDemo.createScore());
    await view.renderPromise();
  }
  static async run() {
    const app = await Smo.SuiApplication.configure({
      mode: 'library',
      domContainer: 'outer-container'
    });
    const view = app.view;
    if (!view) {
      throw new Error('no view');
    }
    await graceNoteDemo.steps(view);
    return app;
  }
}
