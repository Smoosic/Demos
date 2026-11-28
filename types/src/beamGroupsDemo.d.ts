import { SmoScore, SuiScoreViewOperations } from 'smoosic';
/**
 * Beam groups for irregular meters (Smoosic 2.0.5).  Two measures of 7/8 are beamed differently:
 * 2+2+3 in the first measure and 3+2+2 in the second.
 */
export declare class beamGroupsDemo {
    /** the beam groups of the first and second measure, in eighth notes */
    static readonly groups: number[][];
    /**
     * A score of two 7/8 measures of eighth notes.
     */
    static createScore(): SmoScore;
    /**
     * The steps, on a view that shows a score from {@link createScore}.
     */
    static steps(view: SuiScoreViewOperations): Promise<void>;
    static run(): Promise<import("smoosic").SuiApplication>;
}
//# sourceMappingURL=beamGroupsDemo.d.ts.map