import { SmoScore, SmoNote, SmoMeasure } from 'smoosic';
/**
 * The musical content of a score in a form that is easy to compare: for each staff, each measure,
 * each voice, the notes as 'ticks:type:pitches' strings (for example '4096:n:c4,e4' or '2048:r').
 */
export interface MeasureShape {
  timeSignature: string,
  voices: string[][]
}
export type ScoreShape = MeasureShape[][];
const pitchText = (note: SmoNote) => note.pitches.map((p) => `${p.letter}${p.accidental === 'n' ? '' : p.accidental}${p.octave}`).join(',');
export const noteText = (note: SmoNote, withPitches: boolean = true) => {
  const rest = note.noteType !== 'n';
  const base = `${note.tickCount}:${note.noteType}`;
  return rest || !withPitches ? base : `${base}:${pitchText(note)}`;
}
/** '3/4', or '3/4+2/4' for a time signature with several parts */
export const timeSignatureText = (measure: SmoMeasure) =>
  measure.timeSignature.times.map((time) => `${time.actualBeats}/${time.beatDuration}`).join('+');
export const scoreShape = (score: SmoScore, withPitches: boolean = true): ScoreShape =>
  score.staves.map((staff) => staff.measures.map((measure) => ({
    timeSignature: timeSignatureText(measure),
    voices: measure.voices.map((voice) => voice.notes.map((note) => noteText(note, withPitches)))
  })));
/** the pitches of the notes (not rests) of voice 1 of a staff, in order, ties and bar lines ignored */
export const pitchSequence = (score: SmoScore, staff: number = 0): string[] => {
  const rv: string[] = [];
  score.staves[staff].measures.forEach((measure) => {
    measure.voices[0].notes.forEach((note) => {
      if (note.noteType === 'n') {
        rv.push(pitchText(note));
      }
    });
  });
  return rv;
}
/** the total ticks of each voice of each measure of a staff */
export const measureTicks = (score: SmoScore, staff: number): number[][] =>
  score.staves[staff].measures.map((measure) => measure.voices.map((voice) =>
    voice.notes.reduce((sum, note) => sum + note.tickCount, 0)));
