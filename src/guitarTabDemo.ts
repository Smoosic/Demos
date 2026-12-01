import { Smo } from '../index';
import { SmoScore, SuiScoreViewOperations, SmoMeasure, SmoMusic, SmoTabStave, SmoOperation,
  SmoArticulation, SmoLyric } from 'smoosic';
/**
 * Guitar tablature (Smoosic issue #64): a tab stave under four measures that shows each tab feature.
 * - measure 1: an accent and a 'let ring' annotation on the first note, drawn on the tab too; a hammer-on,
 *   a pull-off and a slide up; an 'x' instead of the fret number on the lower note of the chord
 * - measure 2: a slide down, a bend (up 'Full', then down), a tap, and a vibrato
 * - measures 3 and 4: their own tab stave, with the music stave hidden (faint on screen) and a harsh
 *   vibrato, which is drawn on the tab stave
 *
 * The score is built with calls the published Smoosic already has; the newer objects (tab ties, fret
 * text, bends, vibrato and the hidden music stave) are added to its saved form, which is then loaded.
 * So this file compiles against the published Smoosic as well as the local one.
 */
export class guitarTabDemo {
  /** a note selector in the score's saved form */
  static selector(measure: number, tick: number) {
    return { staff: 0, measure, voice: 0, tick, pitches: [] };
  }
  static createScore(): SmoScore {
    const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
    score.preferences.autoPlay = false;
    const startPitch = SmoMeasure.defaultPitchForClef['treble'];
    while (score.staves[0].measures.length < 4) {
      score.addMeasure(score.staves[0].measures.length);
    }
    ['egca', 'gaba', 'cdec', 'egeg'].forEach((letters, ix) => {
      const measure = score.staves[0].measures[ix];
      measure.voices = [{ notes: SmoMusic.notesFromLetters(startPitch, 'treble', 'c', 4096, letters) }];
    });
    const first = score.staves[0].measures[0].voices[0].notes;
    // a chord, for the fret text
    first[2].pitches = [{ letter: 'c', accidental: 'n', octave: 4 }, { letter: 'g', accidental: 'n', octave: 4 }];
    first[0].setArticulation(new SmoArticulation({ ...SmoArticulation.defaults, articulation: SmoArticulation.articulations.accent }), true);
    const annotation = SmoLyric.defaults;
    annotation.text = 'let ring';
    annotation.parser = SmoLyric.parsers.annotation;
    first[0].addAnnotation(new SmoLyric(annotation));
    // two tab staves: measures 1-2, and measures 3-4 (whose music stave is hidden below)
    [[0, 1], [2, 3]].forEach(([start, end]) => {
      const params = SmoTabStave.defaults;
      params.startSelector = { staff: 0, measure: start, voice: 0, tick: 0, pitches: [] };
      params.endSelector = { staff: 0, measure: end, voice: 0, tick: 0, pitches: [] };
      params.allMeasures = false;
      SmoOperation.setTabStave(score, new SmoTabStave(params));
    });
    return guitarTabDemo.addTabFeatures(score);
  }
  /**
   * Add the tab ties, fret text, bend, vibrato and hidden music stave to the score's saved form, and load it
   */
  static addTabFeatures(score: SmoScore): SmoScore {
    const doc: any = score.serialize({ skipStaves: false, useDictionary: false, preserveStaffIds: false });
    const staff = doc.staves[0];
    const sel = guitarTabDemo.selector;
    const tie = (from: number[], to: number[], params: any) => ({
      ctor: 'SmoTabTie', startSelector: sel(from[0], from[1]), endSelector: sel(to[0], to[1]), ...params
    });
    staff.modifiers = (staff.modifiers ?? []).concat([
      tie([0, 0], [0, 1], { hammerType: 'Hammeron' }),
      tie([0, 1], [0, 2], { hammerType: 'Pulloff' }),
      tie([0, 2], [0, 3], { slideType: 'SlideUp' }),
      tie([1, 0], [1, 1], { slideType: 'SlideDown' }),
      tie([1, 2], [1, 3], { hammerType: 'Pulloff', isTap: true }),
      { ctor: 'SmoVibrato', startSelector: sel(1, 2), endSelector: sel(1, 3) },
      { ctor: 'SmoVibrato', startSelector: sel(2, 1), endSelector: sel(2, 3), harsh: true }
    ]);
    staff.measures[0].voices[0].notes[2].fretText = { ctor: 'SmoFretText', texts: [{ pitchIndex: 0, text: 'x' }] };
    staff.measures[1].voices[0].notes[1].bend = { ctor: 'SmoBend', phrase: [{ type: 'UP', text: 'Full' }, { type: 'DOWN', text: '' }] };
    staff.tabStaves[1].hideMusicStave = true;
    return SmoScore.deserialize(JSON.stringify(doc));
  }
  /**
   * The steps, on a view that shows a score from {@link createScore}.
   */
  static async steps(view: SuiScoreViewOperations) {
    await view.changeScore(guitarTabDemo.createScore());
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
    await guitarTabDemo.steps(view);
    return app;
  }
}
