import { SuiApplication } from 'smoosic';
/**
 * This demo loads some files and converts between midi, musicxml and smo.  The files are copies
 * of ones in https://smoosic.github.io/SmoScores, kept in ../scores so the tests run offline.
 */
export declare class fileConversionApp {
    static jsonPath: string;
    static midiTiesPath: string;
    static midiTripletPath: string;
    static midiKeyPath: string;
    static run(): Promise<SuiApplication>;
    static tester(application: SuiApplication): Promise<void>;
}
//# sourceMappingURL=fileConversionDemo.d.ts.map