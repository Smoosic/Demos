import { Smo } from '../index';
import { SmoScore, SuiScoreViewOperations, SmoMeasure, SmoMusic } from 'smoosic';
/**
 * Ornament accidentals and delayed ornaments (Smoosic issue #79), and finger and string numbers
 * (Smoosic issue #15), in two measures:
 * - measure 1: a trill with a sharp above, a turn with a flat above and a sharp below, a delayed turn,
 *   and a mordent with a natural below
 * - measure 2: a C major chord fingered 1, 3, 5 (above, the default); a note with finger 2 on the left
 *   and string 3 (above, circled); a chord with string numbers below; a note with the thumb on the right
 *
 * The notes are built with calls the published Smoosic already has; the ornaments and fingering are
 * added to the score's saved form, which is then loaded.  So this file compiles against the published
 * Smoosic as well as the local one.
 */
export class ornamentFingeringDemo {
  static pitch(letter: string, octave: number) {
    return { letter, accidental: 'n', octave };
  }
  static createScore(): SmoScore {
    const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
    score.preferences.autoPlay = false;
    const startPitch = SmoMeasure.defaultPitchForClef['treble'];
    while (score.staves[0].measures.length < 2) {
      score.addMeasure(score.staves[0].measures.length);
    }
    ['cdef', 'cgeb'].forEach((letters, ix) => {
      const measure = score.staves[0].measures[ix];
      measure.voices = [{ notes: SmoMusic.notesFromLetters(startPitch, 'treble', 'c', 4096, letters) }];
    });
    return ornamentFingeringDemo.addMarkings(score);
  }
  /**
   * Add the ornaments and fingering to the score's saved form, and load it
   */
  static addMarkings(score: SmoScore): SmoScore {
    const doc: any = score.serialize({ skipStaves: false, useDictionary: false, preserveStaffIds: false });
    const notes = (measure: number) => doc.staves[0].measures[measure].voices[0].notes;
    const p = ornamentFingeringDemo.pitch;
    const ornament = (code: string, more: any = {}) => ({ ctor: 'SmoOrnament', ornament: code, ...more });
    notes(0)[0].ornaments = [ornament('tr', { accidentalAbove: '#' })];
    notes(0)[1].ornaments = [ornament('turn', { accidentalAbove: 'b', accidentalBelow: '#' })];
    notes(0)[2].ornaments = [ornament('turn', { offset: 'after' })];
    notes(0)[3].ornaments = [ornament('mordent', { accidentalBelow: 'n' })];
    const fingering = (entries: any[]) => ({ ctor: 'SmoFingering', entries });
    notes(1)[0].pitches = [p('c', 4), p('e', 4), p('g', 4)];
    notes(1)[0].fingering = fingering([
      { pitchIndex: 0, finger: '1' }, { pitchIndex: 1, finger: '3' }, { pitchIndex: 2, finger: '5' }]);
    notes(1)[1].fingering = fingering([{ pitchIndex: 0, finger: '2', fingerPosition: 'left', stringNumber: 3 }]);
    notes(1)[2].pitches = [p('e', 4), p('b', 4)];
    notes(1)[2].fingering = fingering([
      { pitchIndex: 0, stringNumber: 4, stringPosition: 'below' }, { pitchIndex: 1, stringNumber: 2, stringPosition: 'below' }]);
    notes(1)[3].fingering = fingering([{ pitchIndex: 0, finger: 'T', fingerPosition: 'right' }]);
    return SmoScore.deserialize(JSON.stringify(doc));
  }
  /**
   * The steps, on a view that shows a score from {@link createScore}.
   */
  static async steps(view: SuiScoreViewOperations) {
    await view.changeScore(ornamentFingeringDemo.createScore());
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
    await ornamentFingeringDemo.steps(view);
    return app;
  }
}
