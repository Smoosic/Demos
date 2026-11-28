import { Smo } from '../index';
import { SmoScore, SmoTimeSignature, SuiScoreViewOperations, SmoMeasure, SmoMusic } from 'smoosic';
/**
 * Beam groups for irregular meters (Smoosic 2.0.5).  Two measures of 7/8 are beamed differently:
 * 2+2+3 in the first measure and 3+2+2 in the second.
 */
export class beamGroupsDemo {
  /** the beam groups of the first and second measure, in eighth notes */
  static readonly groups: number[][] = [[2, 2, 3], [3, 2, 2]];
  /**
   * A score of two 7/8 measures of eighth notes.
   */
  static createScore(): SmoScore {
    const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
    score.preferences.autoPlay = false;
    const startPitch = SmoMeasure.defaultPitchForClef['treble'];
    score.addMeasure(1);
    ['cdefgab', 'cbagfed'].forEach((letters, ix) => {
      const measure = score.staves[0].measures[ix];
      measure.timeSignature = new SmoTimeSignature({
        ...SmoTimeSignature.defaults,
        times: [{ actualBeats: 7, beatDuration: 8 }]
      });
      const notes = SmoMusic.notesFromLetters(startPitch, 'treble', 'c', 2048, letters);
      measure.voices = [{ notes }];
    });
    return score;
  }
  /**
   * The steps, on a view that shows a score from {@link createScore}.
   */
  static async steps(view: SuiScoreViewOperations) {
    await view.changeScore(beamGroupsDemo.createScore());
    await view.renderPromise();
    // The first note is selected to start with.  Beam groups apply to the measures of the selected notes.
    await view.setBeamGroups(beamGroupsDemo.groups[0], 'selections');
    await view.moveSelectionRightMeasure();
    await view.setBeamGroups(beamGroupsDemo.groups[1], 'selections');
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
    await beamGroupsDemo.steps(view);
    return app;
  }
}
