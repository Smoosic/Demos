import { SmoScore, XmlToSmo } from 'smoosic';
/**
 * The reference scores in ../scores, described by ../scores/manifest.json.
 */
export interface ReferenceScore {
  name: string,
  file: string,
  title: string,
  covers: string[],
  pages: number[],
  roundTrip: ('smo' | 'xml' | 'midi')[],
  source: string
}
export interface ScoreManifest {
  categories: string[],
  scores: ReferenceScore[]
}
export const scoresPath = '../scores/';
export const loadManifest = async (): Promise<ScoreManifest> => {
  const response = await fetch(`${scoresPath}manifest.json`);
  if (!response.ok) {
    throw new Error(`cannot load the score manifest: ${response.status}`);
  }
  return await response.json();
}
const fileUrl = (file: string) => scoresPath + file.split('/').map((part) => encodeURIComponent(part)).join('/');
/**
 * Load a reference score file: SMO JSON, or MusicXML.
 */
export const loadScoreFile = async (file: string): Promise<SmoScore> => {
  const response = await fetch(fileUrl(file));
  if (!response.ok) {
    throw new Error(`cannot load ${file}: ${response.status}`);
  }
  const text = await response.text();
  if (file.endsWith('.xml')) {
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    return XmlToSmo.convert(xml);
  }
  return SmoScore.deserialize(text);
}
export const findReferenceScore = async (name: string): Promise<ReferenceScore> => {
  const manifest = await loadManifest();
  const entry = manifest.scores.find((ss) => ss.name === name);
  if (!entry) {
    throw new Error(`no reference score named '${name}'`);
  }
  return entry;
}
