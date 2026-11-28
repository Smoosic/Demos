import { SmoScore, SuiScoreViewOperations } from 'smoosic';
/**
 * Changing the time signature without losing music (Smoosic 2.0.5).  Two measures of 4/4 are changed to
 * 3/4 with 'preserve music', so Smoosic re-bars the same eight notes into three measures of 3/4 instead of
 * cutting off what does not fit.
 */
export declare class timeSignatureDemo {
    /**
     * A score of two 4/4 measures of quarter notes: c d e f | g a b c
     */
    static createScore(): SmoScore;
    /**
     * The steps, on a view that shows a score from {@link createScore}.
     */
    static steps(view: SuiScoreViewOperations): Promise<void>;
    static run(): Promise<import("smoosic").SuiApplication>;
}
//# sourceMappingURL=timeSignatureDemo.d.ts.map