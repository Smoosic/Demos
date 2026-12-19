import { runner } from './src/runner';
import { SuiApplication, SmoScore, IsPitchLetter, 
  SmoMusic, SmoMeasure, SmoNote, SmoOrnament, SmoInstrument, SmoSystemStaff,
  SmoSystemGroup, SmoSelector, SmoBeamer, 
  createAndDisplayDialog, SuiNoteMenu, SuiMenuCustomizer, SmoOperation,
  SmoToXml, XmlToSmo, SuiXhrLoader, MidiToSmo, parseMidi, cardKeysHtmlEn,
   cardNotesLetterHtmlEn, cardNotesChromaticHtmlEn, cardNotesChordsHtmlEn,
    cardNotesRestsHtmlEn, cardDurationNotesHtmlEn, cardDurationTupletsHtmlEn,
    cardSelectionsNotesHtmlEn, cardSelectionsModifiersHtmlEn, cardSelectionsNonSelectableHtmlEn, cardSelectionsSlashHtmlEn,
    cardBeamsAndStemsDirectionHtmlEn, cardBeamsAndStemsGroupingHtmlEn,
    cardMeasuresAddDeleteHtmlEn, cardVoicesCreateDeleteHtmlEn, cardPartAddDeleteHtmlEn, SmoScoreArchive } from 'smoosic';
  import { test as QTest, module as QModule, start as QStart } from 'qunit';  
/**
 * Expose the Smoosic symbols we need in the demo programs, and add them to our 
 * default namespace
 */
export const Smo = { SuiApplication, SmoScore, IsPitchLetter, 
  SmoMusic, SmoMeasure, SmoNote, SmoOrnament, SmoInstrument, SmoSystemStaff,
  SmoSystemGroup, SmoSelector, SmoBeamer, createAndDisplayDialog,
  SuiNoteMenu, SuiMenuCustomizer, SmoOperation, 
  SmoToXml, XmlToSmo, SuiXhrLoader, MidiToSmo, parseMidi, cardKeysHtmlEn,
   cardNotesLetterHtmlEn, cardNotesChromaticHtmlEn, cardNotesChordsHtmlEn,
    cardNotesRestsHtmlEn, cardDurationNotesHtmlEn, cardDurationTupletsHtmlEn,
    cardSelectionsNotesHtmlEn, cardSelectionsModifiersHtmlEn, cardSelectionsNonSelectableHtmlEn, cardSelectionsSlashHtmlEn,
    cardBeamsAndStemsDirectionHtmlEn, cardBeamsAndStemsGroupingHtmlEn,
    cardMeasuresAddDeleteHtmlEn, cardVoicesCreateDeleteHtmlEn, cardPartAddDeleteHtmlEn, SmoScoreArchive
   }
// The QUnit pages add their tests after Smoosic has started, and then start QUnit themselves.
if (typeof QUnit !== 'undefined') {
  QUnit.config.autostart = false;
}
export const demo = { runner, Smo, QTest, QModule, QStart };
export default demo;
