
import { mainApp } from './mainApp';
import { asyncDemo } from './asyncDemo';
import { syncDemo } from './syncDemo';
import { Smo } from '../index';
import { customMenuApp } from './customMenuDialog';
import { fileConversionApp } from './fileConversionDemo';
import { referenceScore } from './referenceScore';
import { timeSignatureDemo } from './timeSignatureDemo';
import { beamGroupsDemo } from './beamGroupsDemo';
import { guitarTabDemo } from './guitarTabDemo';
import { graceNoteDemo } from './graceNoteDemo';
import { ornamentFingeringDemo } from './ornamentFingeringDemo';
import { logicChecks } from './checks/logicChecks';
import { runDemo } from './demoStatus';

/**
 * The entry points of the demo pages in ../test.  Each page calls one of these when it has loaded.
 * Every entry reports its progress in `window.smoDemo` (see demoStatus.ts), which the browser checks
 * in ../checks wait for:
 *
 * - main: the full Smoosic application (demo.html)
 * - syncDemoMain, asyncDemoMain: build a score in code, all at once or step by step
 * - demoMenuDialog: add a custom menu option and dialog
 * - runFileConversionDemo: QUnit tests of loading and converting files
 * - asyncLoadFile, asyncLoadXml: load a score from a SMO file or a MusicXML file
 * - referenceScore: draw one of the reference scores in ../scores (reference.html?score=<name>)
 * - timeSignatureDemo, beamGroupsDemo, guitarTabDemo, graceNoteDemo, ornamentFingeringDemo: show recent Smoosic features
 * - logicChecks: QUnit logic checks of the packaged Smoosic library (logic.html)
 */
export class runner {
  static async main() {
    // Smo needs to be exported for language strings to be loaded
    // We will find a better way to do this.
    (window as any).Smo = Smo;
    await runDemo(() => mainApp.run());
  }
  static async asyncDemoMain() {
    await runDemo(() => asyncDemo.run());
  }
  static async asyncLoadFile() {
    // A copy of https://smoosic.github.io/SmoScores/hymns/Precious Lord.smz
    const path = '../scores/hymns/Precious Lord.smz';
    await runDemo(() => Smo.SuiApplication.configure({
      mode: 'library',
      domContainer: 'outer-container',
      remoteScore: path
    }));
  }
  static async asyncLoadXml() {
    // A copy of https://smoosic.github.io/SmoScores/Beethoven_AnDieFerneGeliebte.xml
    const path = '../scores/Beethoven_AnDieFerneGeliebte.xml';
    await runDemo(() => Smo.SuiApplication.configure({
      mode: 'library',
      domContainer: 'outer-container',
      remoteScore: path
    }));
  }
  static async syncDemoMain() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => syncDemo.run());
  }
  static async demoMenuDialog() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => customMenuApp.run());
  }
  static async runFileConversionDemo() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => fileConversionApp.run(), true);
  }
  static async referenceScore() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => referenceScore.run());
  }
  static async timeSignatureDemo() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => timeSignatureDemo.run());
  }
  static async beamGroupsDemo() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => beamGroupsDemo.run());
  }
  static async guitarTabDemo() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => guitarTabDemo.run());
  }
  static async graceNoteDemo() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => graceNoteDemo.run());
  }
  static async ornamentFingeringDemo() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => ornamentFingeringDemo.run());
  }
  static async logicChecks() {
    (window as any).Smo = Smo; // see above comment
    await runDemo(() => logicChecks.run(), true);
  }
}
