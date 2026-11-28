import { Smo } from '../index';
import { SmoScore, SmoTimeSignature, SuiScoreViewOperations, SmoMeasure, SmoMusic } from 'smoosic';
/**
 * Changing the time signature without losing music (Smoosic 2.0.5).  Two measures of 4/4 are changed to
 * 3/4 with 'preserve music', so Smoosic re-bars the same eight notes into three measures of 3/4 instead of
 * cutting off what does not fit.
 */
export class timeSignatureDemo {
  /**
   * A score of two 4/4 measures of quarter notes: c d e f | g a b c
   */
  static createScore(): SmoScore {
    const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
    score.preferences.autoPlay = false;
    const startPitch = SmoMeasure.defaultPitchForClef['treble'];
    score.addMeasure(1);
    ['cdef', 'gabc'].forEach((letters, ix) => {
      const notes = SmoMusic.notesFromLetters(startPitch, 'treble', 'c', 4096, letters);
      score.staves[0].measures[ix].voices = [{ notes }];
    });
    return score;
  }
  /**
   * The steps, on a view that shows a score from {@link createScore}.
   */
  static async steps(view: SuiScoreViewOperations) {
    await view.changeScore(timeSignatureDemo.createScore());
    await view.renderPromise();
    // Select all eight notes, so that both measures change.  The first note is selected to start with.
    for (let i = 0; i < 7; ++i) {
      await view.growSelectionRight();
    }
    // The new time signature: 3/4
    const timeSignature = new SmoTimeSignature({
      ...SmoTimeSignature.defaults,
      times: [{ actualBeats: 3, beatDuration: 4 }]
    });
    // preserveMusic re-bars the music; without it, each measure would keep only what fits in 3/4.
    await view.setTimeSignature(timeSignature, { applyTo: 'Selected', preserveMusic: true });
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
    await timeSignatureDemo.steps(view);
    return app;
  }
}
