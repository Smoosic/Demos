import { SmoScore } from 'smoosic';
/**
 * The reference scores in ../scores, described by ../scores/manifest.json.
 */
export interface ReferenceScore {
    name: string;
    file: string;
    title: string;
    covers: string[];
    pages: number[];
    roundTrip: ('smo' | 'xml' | 'midi')[];
    source: string;
}
export interface ScoreManifest {
    categories: string[];
    scores: ReferenceScore[];
}
export declare const scoresPath = "../scores/";
export declare const loadManifest: () => Promise<ScoreManifest>;
/**
 * Load a reference score file: SMO JSON, or MusicXML.
 */
export declare const loadScoreFile: (file: string) => Promise<SmoScore>;
export declare const findReferenceScore: (name: string) => Promise<ReferenceScore>;
//# sourceMappingURL=scoreFiles.d.ts.map