import { Page } from '@playwright/test';
import { AppReader } from './dialogHelpers';
/**
 * The dialogs checked by dialogs.spec.ts, one entry each.  To check a new dialog, add an entry: how to get
 * the score ready, how a user opens the dialog, what it must show, and one setting to change.
 * See specs/045-dialog-regression-tests/data-model.md in Smoosic.
 *
 * `read`, `present` and similar functions run in the page, with the running application (window.smoApp)
 * as their argument; they must not use anything from this file.
 */

/** One thing a user does in the editor */
export type Step =
  { key: string } |                 // press a key (Playwright key name, for example 'Shift+ArrowRight')
  { menu: string, entry: string } | // left column menu id and the label of its entry
  { submenu: string } |             // the label of an entry in the submenu the last menu entry opened
  { ribbon: string } |              // top ribbon button id
  { left: string } |                // left column button that is not a menu
  { ok: string } |                  // click OK in the dialog with this title
  { click: string, in: string } |   // click the control whose id ends with `click` in the dialog titled `in`
  { marking: true };                // select the marking with Alt+Right and open its dialog with Enter

export interface DialogCheck {
  /** name in the report and for --grep: '<Group>: <dialog>' */
  name: string,
  /** exact title of the dialog */
  title: string,
  /** get the score ready */
  prepare?: Step[],
  /** open the dialog */
  open: Step[],
  /**
   * open it again for the OK and Remove steps, when that is not the same as `open`; 'none' when it
   * cannot be opened again (OK and Remove are then checked on the first opening, and Cancel is not)
   */
  reopen?: Step[] | 'none',
  /** controls the dialog must show: the end of their id, or 'text=<label>' for controls without an id */
  controls: string[],
  /** remote files the dialog needs, answered with a copy in this project (URL -> path) */
  localCopies?: Record<string, string>,
  /** a control that must show the value the score has now */
  current?: { control: string, read: AppReader },
  /**
   * the setting to change, and how to read its effect from the score.  `then` is a control to click
   * after changing it (for example 'Done Editing' in a text editor).
   */
  edit?: { control: string, value: string | boolean, then?: string, read: AppReader, expected: any },
  /** when the dialog changes the score: as each control changes, on OK, or not at all */
  applies: 'live' | 'ok' | 'none',
  /**
   * the dialog offers only Close (no OK or Cancel), because it applies each change as it is made;
   * the check makes the change, closes the dialog and checks the change was kept
   */
  closeOnly?: boolean,
  /** for a dialog with a Remove button: is the marking still in the score? */
  remove?: { present: AppReader },
  /** a check of its own after the dialog is open, instead of the OK and Cancel steps (print, save) */
  special?: (page: Page) => Promise<void>,
  /** skip against a published Smoosic without the change (see `since`), for this reason */
  localOnly?: string,
  /** check only a published Smoosic without the change (see `since`), for this reason; a localOnly check replaces it */
  publishedOnly?: string,
  /**
   * for localOnly and publishedOnly: the first published Smoosic with the change.  Leave it out while no
   * published Smoosic has the change, and add it when one does.
   */
  since?: string,
  /** 'DLG-nnn: text': a known problem listed in specs/045-dialog-regression-tests/issues.md */
  knownIssue?: string,
  /**
   * 'DLG-nnn: text': a problem fixed in the Smoosic source after the published 2.0.5.  Against a published
   * Smoosic up to 2.0.5 the check is expected to fail; once the fix is published it passes and Playwright
   * reports that, so the mark can be removed.
   */
  fixedInSource?: string
}

/**
 * Two notes of the same pitch, selected, at the start of the score: what line markings need.  The
 * starting score is a measure of rests; entering a pitch moves the selection to the next note.
 */
const twoNotes: Step[] = [
  { key: 'c' }, { key: 'c' }, { key: 'ArrowLeft' }, { key: 'ArrowLeft' }, { key: 'Shift+ArrowRight' }
];
/** one note (a C) at the start of the score, selected */
const oneNote: Step[] = [{ key: 'c' }, { key: 'ArrowLeft' }];
/** one note with the default dynamic, selected */
const withDynamic: Step[] = [...oneNote, { menu: 'textMenu', entry: 'Dynamics' }, { ok: 'Dynamics Properties' }];
/** a second part, so the score is shown as a score and not as one part (some Score menu entries need it) */
const secondPart: Step[] = [{ menu: 'partMenu', entry: 'Create New Part/Stave' }, { ok: 'Create Part' }];

/** a guitar tab stave under the staff, added with the Guitar Tablature dialog */
const tabStave: Step[] = [{ menu: 'partMenu', entry: 'Guitar Tablature' }, { ok: 'Guitar Tab Properties' }];
/** the guitar tab features are newer than the published Smoosic */
const guitarTabOnly = 'the guitar tab features are newer than the published Smoosic (Smoosic issue #64)';

/** a line marking added from the Lines menu between two notes, then selected and opened */
const lineMarking = (entry: string): Pick<DialogCheck, 'prepare' | 'open'> => ({
  prepare: [...twoNotes, { menu: 'staffModifierMenu', entry }],
  open: [{ marking: true }]
});

export const dialogChecks: DialogCheck[] = [
  // ---------------------------------------------------------------- Lines
  {
    name: 'Lines: slur',
    title: 'Slur Properties',
    ...lineMarking('Slur'),
    controls: ['spacing-text', 'thickness-text', 'x-offset-text', 'y-offset-text', 'cp1x-text', 'cp2y-text'],
    current: {
      control: 'thickness-text',
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoSlur').thickness
    },
    edit: {
      control: 'thickness-text', value: '7', expected: 7,
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoSlur')?.thickness
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.staves[0].renderableModifiers.some((m: any) => m.ctor === 'SmoSlur') }
  },
  {
    name: 'Lines: tie',
    title: 'Tie Properties',
    ...lineMarking('Tie'),
    controls: ['line-1-from-select-button', 'line-1-to-select-button', 'cp1-text', 'cp2-text', 'first-x-shift-text',
      'last-x-shift-text', 'y-shift-text', 'tie-spacing-text'],
    current: {
      control: 'cp1-text',
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoTie').cp1
    },
    edit: {
      control: 'cp1-text', value: '13', expected: 13,
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoTie')?.cp1
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.staves[0].renderableModifiers.some((m: any) => m.ctor === 'SmoTie') },
    localOnly: 'the tie dialog was rewritten after Smoosic 2.0.5 (feature 044)',
    since: '2.0.8'
  },
  {
    name: 'Lines: tab tie',
    title: 'Tab Tie Properties',
    prepare: [...tabStave, ...twoNotes, { menu: 'staffModifierMenu', entry: 'Tab tie' }, { submenu: 'Hammer-on' }],
    open: [{ marking: true }],
    controls: ['kind-select-button', 'text'],
    edit: {
      control: 'kind', value: 'Pull-off', expected: 'pullOff',
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoTabTie')?.kind
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.staves[0].renderableModifiers.some((m: any) => m.ctor === 'SmoTabTie') },
    localOnly: guitarTabOnly,
    since: '2.0.8'
  },
  {
    name: 'Lines: vibrato',
    title: 'Vibrato Properties',
    ...lineMarking('Vibrato'),
    controls: ['harsh'],
    edit: {
      control: 'harsh', value: true, expected: true,
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoVibrato')?.harsh
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.staves[0].renderableModifiers.some((m: any) => m.ctor === 'SmoVibrato') },
    localOnly: guitarTabOnly,
    since: '2.0.8'
  },
  {
    name: 'Lines: hairpin',
    title: 'Hairpin Properties',
    ...lineMarking('Cresc. Hairpin'),
    controls: ['height-text', 'y-offset-text', 'x-offset-right-text', 'x-offset-left-text'],
    current: {
      control: 'height-text',
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoStaffHairpin').height
    },
    edit: {
      control: 'height-text', value: '15', expected: 15,
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoStaffHairpin')?.height
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.staves[0].renderableModifiers.some((m: any) => m.ctor === 'SmoStaffHairpin') }
  },
  {
    name: 'Lines: pedal marking',
    title: 'Pedal Marking Properties',
    ...lineMarking('Pedal Marking'),
    controls: ['bracket', 'start-mark', 'release-mark', 'depress-text', 'release-text'],
    edit: {
      control: 'depress-text', value: 'Ped.', expected: 'Ped.',
      read: (app) => app.view.score.staves[0].renderableModifiers.find((m: any) => m.ctor === 'SmoPedalMarking')?.depressText
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.staves[0].renderableModifiers.some((m: any) => m.ctor === 'SmoPedalMarking') }
  },
  {
    name: 'Lines: volta',
    title: 'Volta Properties',
    ...lineMarking('nth ending'),
    controls: ['number-text', 'x1-offset-text', 'x2-offset-text', 'y-offset-text'],
    current: {
      control: 'y-offset-text',
      read: (app) => app.view.score.staves[0].measures[0].getModifiersByType('SmoVolta')[0].yOffset
    },
    edit: {
      control: 'y-offset-text', value: '25', expected: 25,
      read: (app) => app.view.score.staves[0].measures[0].getModifiersByType('SmoVolta')[0]?.yOffset
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.staves[0].measures[0].getModifiersByType('SmoVolta').length > 0 }
  },
  {
    name: 'Lines: text bracket',
    title: 'Text Bracket Properties',
    ...lineMarking('Cresc. Bracket'),
    controls: ['line-text', 'position-select-button', 'text', 'superscript'],
    // text brackets are kept in the staff's textBrackets list only (#50)
    current: {
      control: 'text',
      read: (app) => app.view.score.staves[0].textBrackets[0].text
    },
    edit: {
      control: 'superscript', value: 'poco', expected: 'poco',
      read: (app) => {
        const staff = app.view.score.staves[0];
        return staff.modifiers.some((m: any) => m.ctor === 'SmoStaffTextBracket') ? 'a bracket is in modifiers'
          : staff.textBrackets[0]?.superscript;
      }
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.staves[0].renderableModifiers.some((m: any) => m.ctor === 'SmoStaffTextBracket') },
    fixedInSource: 'DLG-005: text brackets were added to the staff modifiers instead of its textBrackets list (#50)'
  },
  // ---------------------------------------------------------------- Text
  {
    name: 'Text: text block',
    title: 'Text Properties',
    open: [{ menu: 'textMenu', entry: 'Score Text' }],
    // the menu entry always adds a new text, and score text cannot be selected with keys
    reopen: 'none',
    controls: ['editor-add-block-button', 'editor-remove-block-button', 'insert-special-select-button', 'done-editing'],
    // the text is put in the score when editing ends
    edit: {
      control: 'css=.tiptap', value: 'Hello', then: 'done-editing', expected: true,
      read: (app) => JSON.stringify(app.view.score.textGroups.map((tg: any) => tg.serialize())).includes('Hello')
    },
    applies: 'live',
    remove: { present: (app) => app.view.score.textGroups.length > 0 }
  },
  {
    name: 'Text: lyrics',
    title: 'Lyric Editor',
    prepare: oneNote,
    open: [{ menu: 'textMenu', entry: 'Lyrics' }],
    controls: ['previous-note', 'next-note', 'delete-lyric', 'done-editing'],
    edit: {
      control: 'css=.tiptap', value: 'la', expected: true,
      read: (app) => JSON.stringify(app.view.score.staves[0].measures[0].voices[0].notes[0].getTrueLyrics()
        .map((ll: any) => ll.serialize())).includes('la')
    },
    applies: 'live',
    closeOnly: true,
    fixedInSource: 'DLG-007: Cancel kept the text typed in the editor; the dialog now offers only Close (#46)'
  },
  {
    name: 'Text: chords',
    title: 'Edit Chord Symbol',
    prepare: oneNote,
    open: [{ menu: 'textMenu', entry: 'Chord Changes' }],
    controls: ['symbol-select-button', 'text-position-select-button', 'previous-note', 'next-note', 'delete-chord', 'done-editing'],
    edit: {
      control: 'css=.tiptap', value: 'G7', expected: true,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getChords().length > 0
    },
    applies: 'live',
    closeOnly: true,
    fixedInSource: 'DLG-007: Cancel kept the text typed in the editor; the dialog now offers only Close (#46)'
  },
  {
    name: 'Text: annotations',
    title: 'Annotation',
    prepare: oneNote,
    open: [{ menu: 'textMenu', entry: 'Annotation' }],
    controls: ['delete-annotation', 'done-editing'],
    edit: {
      control: 'css=.tiptap', value: 'dolce', expected: true,
      read: (app) => JSON.stringify(app.view.score.staves[0].measures[0].voices[0].notes[0].getAnnotations()
        .map((ll: any) => ll.serialize())).includes('dolce')
    },
    applies: 'live',
    closeOnly: true,
    fixedInSource: 'DLG-007: Cancel kept the text typed in the editor; the dialog now offers only Close (#46)'
  },
  {
    name: 'Text: dynamics',
    title: 'Dynamics Properties',
    prepare: oneNote,
    open: [{ menu: 'textMenu', entry: 'Dynamics' }],
    controls: ['text-select-button', 'y-line-text', 'y-offset-px-text', 'x-offset-text', 'font-size-text'],
    current: {
      control: 'font-size-text',
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getModifiers('SmoDynamicText')[0].fontSize
    },
    edit: {
      control: 'font-size-text', value: '36', expected: 36,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getModifiers('SmoDynamicText')[0]?.fontSize
    },
    applies: 'live',
    remove: {
      present: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getModifiers('SmoDynamicText').length > 0
    }
  },
  {
    name: 'Text: rehearsal mark',
    title: 'Rehearsal Mark Properties',
    prepare: [{ menu: 'textMenu', entry: 'Rehearsal Letter' }],
    open: [{ marking: true }],
    controls: ['symbol', 'cardinality-select-button', 'increment'],
    current: { control: 'symbol', read: (app) => app.view.score.staves[0].measures[0].getRehearsalMark().symbol },
    edit: {
      control: 'symbol', value: 'B', expected: 'B',
      read: (app) => app.view.score.staves[0].measures[0].getRehearsalMark()?.symbol
    },
    applies: 'live',
    remove: { present: (app) => !!app.view.score.staves[0].measures[0].getRehearsalMark() }
  },
  // ---------------------------------------------------------------- Measure
  {
    name: 'Measure: add measures',
    title: 'Insert Measures',
    open: [{ menu: 'measureModal', entry: 'Add Measures' }],
    controls: ['page-width-input-text', 'append-checkbox'],
    edit: { control: 'page-width-input-text', value: '2', expected: 3, read: (app) => app.view.score.staves[0].measures.length },
    applies: 'ok'
  },
  {
    name: 'Measure: time signature',
    title: 'Time Signature',
    open: [{ ribbon: 'ribbonTime' }],
    controls: ['use-symbol', 'display-ts', 'preserve-music', 'display-string'],
    edit: {
      control: 'use-symbol', value: true, expected: true,
      read: (app) => app.view.score.staves[0].measures[0].timeSignature.useSymbol
    },
    applies: 'ok'
  },
  {
    name: 'Measure: key signature',
    title: 'Key Signature',
    open: [{ ribbon: 'keySignature' }],
    controls: ['key-select-button', 'apply-to-select-button'],
    edit: { control: 'key', value: 'G Major', expected: 'g', read: (app) => app.view.score.staves[0].measures[0].keySignature },
    applies: 'ok'
  },
  {
    name: 'Measure: tempo',
    title: 'Tempo Properties',
    open: [{ ribbon: 'ribbonTempo' }],
    controls: ['tempo-mode-select-button', 'bpm-text', 'beat-duration-select-button', 'display', 'y-offset-text'],
    current: { control: 'bpm-text', read: (app) => app.view.score.staves[0].measures[0].tempo.bpm },
    edit: { control: 'bpm-text', value: '100', expected: 100, read: (app) => app.view.score.staves[0].measures[0].tempo.bpm },
    applies: 'live'
  },
  {
    name: 'Measure: measure format',
    title: 'Measure Formatting',
    open: [{ menu: 'measureModal', entry: 'Format Measure' }],
    controls: ['system-break', 'measureIndex-text', 'pad-left-text', 'pad-all-in-system'],
    edit: { control: 'pad-left-text', value: '10', expected: 10, read: (app) => app.view.score.staves[0].measures[0].format.padLeft },
    applies: 'live'
  },
  {
    name: 'Measure: endings',
    title: 'Measure Endings',
    open: [{ menu: 'measureModal', entry: 'Endings' }],
    controls: ['text=Start Endings', 'text=End Endings', 'start-ending-buttons-startRepeat'],
    edit: {
      // SmoBarline.barlines.startRepeat
      control: 'start-ending-buttons-startRepeat', value: true, expected: 3,
      read: (app) => app.view.score.staves[0].measures[0].getStartBarline().barline
    },
    applies: 'live'
  },
  {
    name: 'Measure: paste special',
    title: 'Paste Special',
    // a note with a dynamic, copied, and the next note selected
    prepare: [...withDynamic, { key: 'Control+c' }, { key: 'ArrowRight' }],
    open: [{ menu: 'editMenu', entry: 'Paste Special...' }],
    controls: ['dynamics-toggle', 'lyrics-toggle', 'articulations-toggle', 'replace-toggle'],
    edit: {
      control: 'dynamics-toggle', value: true, expected: 1,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[1].getModifiers('SmoDynamicText').length
    },
    applies: 'ok'
  },
  {
    name: 'Measure: delete special',
    title: 'Delete Special',
    prepare: withDynamic,
    open: [{ menu: 'editMenu', entry: 'Delete Special...' }],
    controls: ['dynamics-toggle', 'lyrics-toggle', 'graceNotes-toggle', 'microtones-toggle'],
    edit: {
      control: 'dynamics-toggle', value: true, expected: 0,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getModifiers('SmoDynamicText').length
    },
    applies: 'ok'
  },
  // ---------------------------------------------------------------- Notes
  {
    name: 'Notes: durations',
    title: 'Durations',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Durations' }],
    controls: ['button=Increase Duration', 'button=Decrease Duration', 'button=Add Dot', 'button=Remove Dot'],
    edit: {
      control: 'button=Increase Duration', value: true, expected: 8192,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].tickCount
    },
    applies: 'live'
  },
  {
    name: 'Notes: pitch',
    title: 'Change Pitches',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Pitches' }],
    controls: ['text=Change Pitch', 'text=Intervals', 'pitch-buttons-upStep'],
    edit: {
      control: 'pitch-buttons-upStep', value: true, expected: 'c#',
      read: (app) => {
        const pitch = app.view.score.staves[0].measures[0].voices[0].notes[0].pitches[0];
        return pitch.letter + pitch.accidental;
      }
    },
    applies: 'live',
    fixedInSource: 'DLG-008: the Pitches dialog moved the selection to the next note when it opened (#47)'
  },
  {
    name: 'Notes: articulations',
    title: 'Articulations',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Articulations' }],
    controls: ['art-select-select-button', 'shape-buttons-accent'],
    edit: {
      control: 'shape-buttons-accent', value: true, expected: 1,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getArticulations().length
    },
    applies: 'live'
  },
  {
    name: 'Notes: ornaments',
    title: 'Ornaments',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Ornaments' }],
    controls: ['text=Basic', 'text=Jazz', 'shape-buttons-trill'],
    edit: {
      control: 'shape-buttons-trill', value: true, expected: 1,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getOrnaments().length
    },
    applies: 'live',
    fixedInSource: "DLG-001: the title showed quote marks ('Ornaments')"
  },
  {
    name: 'Notes: ornaments (trill, mordent and turn options)',
    title: 'Ornaments',
    prepare: [...oneNote, { menu: 'noteMenu', entry: 'Ornaments' }, { click: 'shape-buttons-trill', in: 'Ornaments' },
      { ok: 'Ornaments' }],
    open: [{ menu: 'noteMenu', entry: 'Ornaments' }],
    controls: ['accidental-above-select-button', 'accidental-below-select-button', 'delayed'],
    edit: {
      control: 'accidental-above', value: 'Sharp', expected: '#',
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].ornaments[0]?.accidentalAbove ?? ''
    },
    applies: 'live',
    localOnly: 'ornament accidentals are newer than the published Smoosic (issue #79)',
    since: '2.0.8'
  },
  {
    name: 'Notes: fingering',
    title: 'Fingering',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Fingering' }],
    controls: ['label-0', 'finger-0-select-button', 'finger-position-0-select-button', 'string-0-select-button',
      'string-position-0-select-button'],
    edit: {
      control: 'finger-0', value: '2', expected: '2',
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].fingering?.entries[0]?.finger ?? ''
    },
    applies: 'ok',
    localOnly: 'finger and string numbers are newer than the published Smoosic (issue #15)',
    since: '2.0.8'
  },
  {
    name: 'Notes: microtones',
    title: 'Microtones',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Microtones' }],
    controls: ['text=Value', 'shape-buttons-flat75sz'],
    edit: {
      control: 'shape-buttons-flat75sz', value: true, expected: 1,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getMicrotones().length
    },
    applies: 'live'
  },
  {
    name: 'Notes: note head',
    title: 'Note Heads and Stems',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Head and Stem' }],
    controls: ['text=Head Shapes', 'text=Note Stems', 'shape-buttons-CX'],
    edit: {
      control: 'shape-buttons-CX', value: true, expected: 'CX',
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].noteHead
    },
    applies: 'live',
    fixedInSource: 'DLG-009: the head shape buttons made the note a rest'
  },
  {
    name: 'Notes: grace notes',
    title: 'Grace Notes',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Grace Notes' }],
    controls: ['button=Add Grace Note', 'button=Remove Grace Note', 'button=Toggle Slash'],
    edit: {
      control: 'button=Add Grace Note', value: true, expected: 1,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getGraceNotes().length
    },
    applies: 'live',
    publishedOnly: 'the grace note dialog became grace note mode after Smoosic 2.0.6 (Smoosic #73); see the next check',
    since: '2.0.8'
  },
  {
    // grace note mode (Smoosic #73): the dialog leaves the keys with the score, and offers only Close.
    // Opened on a note without grace notes, it adds one, so + makes two.
    // dialogs.spec.ts also checks the mode itself: keys, arrows, clicks and Escape.
    name: 'Notes: grace notes (grace note mode)',
    title: 'Grace Notes',
    prepare: oneNote,
    open: [{ menu: 'noteMenu', entry: 'Grace Notes' }],
    controls: ['previous-grace', 'next-grace', 'add-grace', 'remove-grace', 'slur-to-note', 'slash-grace'],
    edit: {
      control: 'add-grace', value: true, expected: 2,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].getGraceNotes().length
    },
    applies: 'live',
    closeOnly: true,
    localOnly: 'the grace note dialog became grace note mode after Smoosic 2.0.6 (Smoosic #73)',
    since: '2.0.8'
  },
  {
    name: 'Notes: custom tuplet',
    title: 'Custom Tuplet',
    prepare: oneNote,
    open: [{ menu: 'tupletMenu', entry: 'Custom Tuplet' }],
    controls: ['num-notes-text', 'notes-occupied-text', 'ratioed', 'bracketed'],
    edit: {
      control: 'num-notes-text', value: '3', expected: true,
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes.some((n: any) => !!n.tupletId)
    },
    applies: 'ok'
  },
  {
    name: 'Notes: beam groups',
    title: 'Beam Groups',
    open: [{ menu: 'beamMenu', entry: 'Beam Groups' }],
    controls: ['add-group', 'clear', 'apply-to-select-button'],
    // the starting measure uses the default grouping for its meter (none set)
    edit: {
      control: 'add-group', value: true, expected: true,
      read: (app) => app.view.score.staves[0].measures[0].getBeamGroups().length > 0
    },
    applies: 'ok'
  },
  // ---------------------------------------------------------------- Score
  {
    name: 'Score: preferences',
    title: 'Score Preferences',
    open: [{ menu: 'scoreMenu', entry: 'Smoosic Preferences' }],
    controls: ['autoAdvance', 'autoPlay', 'showPiano', 'transposeScore', 'autosave-interval-text'],
    edit: { control: 'hideEmptyLines', value: true, expected: true, read: (app) => app.view.score.preferences.hideEmptyLines },
    applies: 'live'
  },
  {
    name: 'Score: identification',
    title: 'Score Information',
    open: [{ menu: 'scoreMenu', entry: 'Score Info' }],
    controls: ['score-name-input', 'score-title-input', 'score-subtitle-input', 'score-composer-input', 'score-copyright-input'],
    current: { control: 'score-title-input', read: (app) => app.view.score.scoreInfo.title },
    edit: { control: 'score-title-input', value: 'Regression', expected: 'Regression', read: (app) => app.view.score.scoreInfo.title },
    applies: 'live',
    fixedInSource: 'DLG-010: Cancel did not undo changes'
  },
  {
    name: 'Score: fonts',
    title: 'Score Fonts',
    open: [{ menu: 'scoreMenu', entry: 'Score Fonts' }],
    controls: ['score-font-select-select-button', 'chord-font-picker-font-family-select-select-button',
      'lyric-font-picker-font-family-select-select-button'],
    edit: { control: 'score-font-select', value: 'Gonville', expected: 'Gonville', read: (app) => app.view.score.engravingFont },
    applies: 'live'
  },
  {
    name: 'Score: page layout',
    title: 'Page Layout',
    prepare: secondPart,
    open: [{ menu: 'scoreMenu', entry: 'Page Margins' }],
    controls: ['text=Left Margin', 'text=Right Margin', 'text=Inter-System Gap', 'page-size-select-select-button'],
    // the left margin field (its id is 'page-width-input-text': DLG-004)
    edit: {
      control: 'page-width-input-text', value: '40', expected: 40,
      read: (app) => app.view.score.layoutManager.getPageLayouts()[0].leftMargin
    },
    applies: 'live',
    publishedOnly: 'the Page Layout fields have their own ids after Smoosic 2.0.5 (Smoosic PR #56); see the next check',
    since: '2.0.8'
  },
  {
    name: 'Score: page layout (field ids)',
    title: 'Page Layout',
    prepare: secondPart,
    open: [{ menu: 'scoreMenu', entry: 'Page Margins' }],
    controls: ['left-margin-text', 'right-margin-text', 'top-margin-text', 'bottom-margin-text', 'inter-gap-text',
      'intra-gap-text', 'apply-to-select-select-button'],
    edit: {
      control: 'left-margin-text', value: '40', expected: 40,
      read: (app) => app.view.score.layoutManager.getPageLayouts()[0].leftMargin
    },
    applies: 'live',
    localOnly: 'the Page Layout fields have their own ids after Smoosic 2.0.5 (Smoosic PR #56, which fixed DLG-004)',
    since: '2.0.8'
  },
  {
    name: 'Score: global layout',
    title: 'Score Layout',
    prepare: secondPart,
    open: [{ menu: 'scoreMenu', entry: 'Score Layout' }],
    controls: ['page-size-select-select-button', 'page-width-input-text', 'zoom-scale-input-text', 'note-spacing-input-text'],
    edit: {
      // the score shown and the score that is saved
      control: 'note-spacing-input-text', value: '2', expected: [2, 2],
      read: (app) => [app.view.score.layoutManager.getGlobalLayout().noteSpacing,
        app.view.storeScore.layoutManager.getGlobalLayout().noteSpacing]
    },
    applies: 'live',
    fixedInSource: 'DLG-006: Score Layout did not save note spacing, zoom or measures per system, and Cancel did not undo them (#45)'
  },
  {
    name: 'Score: view',
    title: 'View Staves',
    prepare: secondPart,
    open: [{ menu: 'partMenu', entry: 'Show/Hide Staves' }],
    controls: ['horizontalDisplay', '0-group-checkbox', '1-group-checkbox'],
    edit: { control: '1-group-checkbox', value: false, expected: 1, read: (app) => app.view.score.staves.length },
    applies: 'ok'
  },
  {
    name: 'Score: view (music stave above the tab)',
    title: 'View Staves',
    // Show/Hide Staves is shown when there is more than one part
    prepare: [...tabStave, ...secondPart],
    open: [{ menu: 'partMenu', entry: 'Show/Hide Staves' }],
    controls: ['horizontalDisplay', '0-group-checkbox', '0-music-stave-checkbox'],
    edit: {
      control: '0-music-stave-checkbox', value: false, expected: true,
      read: (app) => app.view.score.staves[0].tabStaves[0]?.hideMusicStave ?? false
    },
    applies: 'ok',
    localOnly: guitarTabOnly,
    since: '2.0.8'
  },
  {
    name: 'Score: transpose',
    title: 'Transpose Score',
    prepare: oneNote,
    open: [{ menu: 'scoreMenu', entry: 'Transpose Score' }],
    controls: ['page-width-input-text'],
    edit: {
      control: 'page-width-input-text', value: '2', expected: 'd',
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].pitches[0].letter
    },
    applies: 'live'
  },
  // ---------------------------------------------------------------- Parts
  {
    name: 'Parts: part info',
    title: 'Part Properties',
    open: [{ menu: 'partMenu', entry: 'Part Properties' }],
    controls: ['part-name-input', 'part-abbreviation-input', 'expandMultimeasureRests', 'page-width-input-text'],
    current: { control: 'part-name-input', read: (app) => app.view.score.staves[0].partInfo.partName },
    edit: { control: 'part-name-input', value: 'Flute', expected: 'Flute', read: (app) => app.view.score.staves[0].partInfo.partName },
    applies: 'live'
  },
  {
    name: 'Parts: part info (cues in score)',
    title: 'Part Properties',
    open: [{ menu: 'partMenu', entry: 'Part Properties' }],
    controls: ['cueInScore'],
    edit: { control: 'cueInScore', value: true, expected: true, read: (app) => app.view.score.staves[0].partInfo.cueInScore },
    applies: 'live',
    localOnly: 'the Vue part dialog lost this toggle, and it was put back after the published Smoosic',
    since: '2.0.8'
  },
  {
    name: 'Parts: instrument',
    title: 'Instrument Properties',
    open: [{ menu: 'partMenu', entry: 'Instrument Properties' }],
    controls: ['instrument-select-select-button', 'clef-select-select-button', 'stafflines-text', 'keyOffset-text'],
    edit: {
      control: 'instrument-select', value: 'Violin', expected: 'violin',
      read: (app) => app.view.score.staves[0].measureInstrumentMap[0].instrument
    },
    applies: 'ok'
  },
  {
    name: 'Parts: instrument (enharmonic key)',
    title: 'Instrument Properties',
    open: [{ menu: 'partMenu', entry: 'Instrument Properties' }],
    controls: ['instrument-select-select-button', 'keyOffset-text', 'enharmonic-key'],
    edit: {
      control: 'enharmonic-key', value: true, expected: true,
      read: (app) => (app.view.score.staves[0].measureInstrumentMap[0] as any).enharmonicKey ?? false
    },
    applies: 'ok',
    localOnly: 'the enharmonic key setting is newer than the published Smoosic (issue #87)',
    since: '2.0.8'
  },
  {
    name: 'Parts: staff groups',
    title: 'Staff Groups',
    prepare: secondPart,
    open: [{ menu: 'scoreMenu', entry: 'System Groups' }],
    controls: ['0-connector-select-button'],
    edit: {
      // SmoSystemGroup.connectorTypes.brace
      control: '0-connector', value: 'Brace', expected: 0,
      read: (app) => app.view.score.systemGroups[0]?.leftConnector
    },
    applies: 'live'
  },
  {
    name: 'Parts: tab stave',
    title: 'Guitar Tab Properties',
    open: [{ menu: 'partMenu', entry: 'Guitar Tablature' }],
    controls: ['linesInput-text', 'toggleStems'],
    edit: { control: 'linesInput-text', value: '14', expected: 1, read: (app) => app.view.score.staves[0].tabStaves.length },
    applies: 'ok'
  },
  {
    name: 'Parts: tab stave (hide music stave)',
    title: 'Guitar Tab Properties',
    open: [{ menu: 'partMenu', entry: 'Guitar Tablature' }],
    controls: ['linesInput-text', 'toggleStems', 'hideMusicStave'],
    edit: {
      control: 'hideMusicStave', value: true, expected: true,
      read: (app) => app.view.score.staves[0].tabStaves[0]?.hideMusicStave ?? false
    },
    applies: 'live',
    localOnly: guitarTabOnly,
    since: '2.0.8'
  },
  {
    name: 'Notes: fret text',
    title: 'Fret Text',
    prepare: [...tabStave, ...oneNote],
    open: [{ menu: 'noteMenu', entry: 'Fret Text' }],
    controls: ['text-0'],
    edit: {
      control: 'text-0', value: 'x', expected: 'x',
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].fretText?.texts[0]?.text ?? ''
    },
    applies: 'ok',
    localOnly: guitarTabOnly,
    since: '2.0.8'
  },
  {
    name: 'Notes: bend',
    title: 'Bend',
    prepare: [...tabStave, ...oneNote],
    open: [{ menu: 'noteMenu', entry: 'Bend' }],
    controls: ['type-0', 'text-0', 'add'],
    edit: {
      control: 'text-0', value: '1/2', expected: '1/2',
      read: (app) => app.view.score.staves[0].measures[0].voices[0].notes[0].bend?.phrase[0]?.text ?? ''
    },
    applies: 'ok',
    localOnly: guitarTabOnly,
    since: '2.0.8'
  },
  {
    name: 'Parts: new part',
    title: 'Create Part',
    open: [{ menu: 'partMenu', entry: 'Create New Part/Stave' }],
    controls: ['instrument-select-select-button', 'clef-select-select-button', 'part-name', 'stafflines-text'],
    edit: { control: 'part-name', value: 'Flute', expected: 2, read: (app) => app.view.score.staves.length },
    applies: 'ok'
  },
  // ---------------------------------------------------------------- File and library
  {
    name: 'File: save',
    title: 'Save File',
    open: [{ menu: 'fileMenu', entry: 'Save' }],
    controls: ['save-saveFileName-input'],
    applies: 'none',
    // OK downloads the score (the file is not kept)
    special: async (page: Page) => {
      const download = page.waitForEvent('download', { timeout: 15000 });
      await page.locator('.attributeModal button.ok-button').click();
      const file = await download;
      if (!/\.smz$/.test(file.suggestedFilename())) {
        throw new Error(`unexpected file name ${file.suggestedFilename()}`);
      }
      await file.cancel();
      await page.locator('.attributeModal .dlg-title', { hasText: 'Save File' }).waitFor({ state: 'detached' });
    }
  },
  {
    name: 'File: print',
    title: 'Printing',
    open: [{ menu: 'fileMenu', entry: 'Print' }],
    controls: ['text=Print complete!'],
    applies: 'none',
    special: async (page: Page) => {
      if (await page.evaluate(() => (window as any).__printCalls) !== 1) {
        throw new Error('the browser was not asked to print');
      }
      await page.locator('.attributeModal button.ok-button').click();
      await page.locator('.attributeModal .dialog-label').waitFor({ state: 'detached' });
    }
  },
  {
    name: 'Library',
    title: 'Music Library',
    open: [{ left: 'libraryMenu' }],
    localCopies: { 'https://smoosic.github.io/SmoScores/links/smoLibrary.json': 'scores/library/smoLibrary.json' },
    controls: ['text=Piano Music', 'text=Hymn Arrangements', 'text=Shows (plays and movies)'],
    applies: 'none'
  },
  {
    // offline: the library index cannot be fetched, so the editor says so
    name: 'Library: offline',
    title: 'Music Library',
    open: [{ left: 'libraryMenu' }],
    controls: [],
    applies: 'none',
    special: async (page: Page) => {
      const message = page.locator('.attributeModal', { hasText: 'could not be loaded' });
      await message.waitFor({ state: 'visible' });
      await message.locator('button.ok-button').click();
      await message.waitFor({ state: 'detached' });
    },
    localOnly: 'before Smoosic 2.0.6 the library showed nothing when it could not be loaded (#48)',
    since: '2.0.8'
  }
];
