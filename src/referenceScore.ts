import { Smo } from '../index';
import { findReferenceScore, loadScoreFile } from './scoreFiles';
/**
 * Draw one of the reference scores in ../scores, chosen by the page's query string:
 * reference.html?score=<name>, where <name> is from ../scores/manifest.json.  The visual checks
 * take a picture of each page.  The zoom is fixed so that the drawing does not depend on the window.
 */
export class referenceScore {
  static async run() {
    const name = new URLSearchParams(window.location.search).get('score');
    if (!name) {
      throw new Error('reference.html needs ?score=<name>');
    }
    const entry = await findReferenceScore(name);
    document.title = entry.title;
    // The score is read before the application starts, so register Smoosic's constructors first
    // (see syncDemo.ts).
    Smo.SuiApplication.initSync();
    const score = await loadScoreFile(entry.file);
    // Sounds are not part of what is checked.
    score.preferences.autoPlay = false;    if (score.layoutManager) {
      score.layoutManager.globalLayout.zoomScale = 1;
    }
    return await Smo.SuiApplication.configure({
      mode: 'library',
      initialScore: score,
      domContainer: 'outer-container'
    });
  }
}
