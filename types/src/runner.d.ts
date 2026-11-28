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
 * - timeSignatureDemo, beamGroupsDemo: show recent Smoosic features
 * - logicChecks: QUnit logic checks of the packaged Smoosic library (logic.html)
 */
export declare class runner {
    static main(): Promise<void>;
    static asyncDemoMain(): Promise<void>;
    static asyncLoadFile(): Promise<void>;
    static asyncLoadXml(): Promise<void>;
    static syncDemoMain(): Promise<void>;
    static demoMenuDialog(): Promise<void>;
    static runFileConversionDemo(): Promise<void>;
    static referenceScore(): Promise<void>;
    static timeSignatureDemo(): Promise<void>;
    static beamGroupsDemo(): Promise<void>;
    static logicChecks(): Promise<void>;
}
//# sourceMappingURL=runner.d.ts.map