import { SmoScore, SmoNote, SmoMeasure } from 'smoosic';
/**
 * The musical content of a score in a form that is easy to compare: for each staff, each measure,
 * each voice, the notes as 'ticks:type:pitches' strings (for example '4096:n:c4,e4' or '2048:r').
 */
export interface MeasureShape {
    timeSignature: string;
    voices: string[][];
}
export type ScoreShape = MeasureShape[][];
export declare const noteText: (note: SmoNote, withPitches?: boolean) => string;
/** '3/4', or '3/4+2/4' for a time signature with several parts */
export declare const timeSignatureText: (measure: SmoMeasure) => string;
export declare const scoreShape: (score: SmoScore, withPitches?: boolean) => ScoreShape;
/** the pitches of the notes (not rests) of voice 1 of a staff, in order, ties and bar lines ignored */
export declare const pitchSequence: (score: SmoScore, staff?: number) => string[];
/** the total ticks of each voice of each measure of a staff */
export declare const measureTicks: (score: SmoScore, staff: number) => number[][];
//# sourceMappingURL=shape.d.ts.map