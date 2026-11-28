import { SuiApplication, SuiScoreViewOperations } from 'smoosic';
import { ScoreManifest } from '../scoreFiles';
/**
 * Logic checks of the packaged Smoosic library (logic.html).  Everything here goes through the names
 * that 'smoosic' exports, the way an application using the library would.  The checks run in the
 * browser because the library needs a DOM; they do not compare pictures (see ../../checks/visual.spec.ts).
 */
export declare class logicChecks {
    static run(): Promise<SuiApplication>;
    /**
     * True if this browser has no XSLT and the Smoosic is the published 2.0.5 or earlier, which needs it
     * to write MusicXML.
     */
    static xsltBug(): boolean;
    /**
     * The reference scores cover what the spec asks for (FR-017, SC-006) and all of them load.
     */
    static manifestChecks(manifest: ScoreManifest): void;
    /**
     * Save each reference score in each format the manifest names and load it again.
     */
    static roundTripChecks(manifest: ScoreManifest): void;
    /**
     * Edits through the view, and undo.  Each test starts from a new default score: one 4/4 measure.
     */
    static editChecks(view: SuiScoreViewOperations): void;
    /**
     * The feature demos end with the score they promise.
     */
    static featureDemoChecks(view: SuiScoreViewOperations): void;
}
//# sourceMappingURL=logicChecks.d.ts.map