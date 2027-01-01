import { test, expect, Page } from '@playwright/test';
import { announceSource, smoosicSource, publishedWithout } from './helpers';
import {
  openEditor, editorErrors, EditorPage, pressKey, openMenu, openSubmenu, clickRibbon, clickLeft, openMarking,
  dialog, expectOpen, expectClosed, setControl, controlValue, readScore, DialogHandle, waitForDraw
} from './dialogHelpers';
import { dialogChecks, DialogCheck, Step } from './dialogCatalog';
/**
 * Every major Smoosic dialog, opened in the full editor (demo.html) the way a user opens it.  Each check
 * gets the score ready, opens the dialog, checks what it shows, changes a setting and checks the score,
 * then checks Cancel, OK and Remove.  Any page or console error fails the check.
 * The dialogs are listed in dialogCatalog.ts.
 */
announceSource();
// a control that is not there fails its step quickly instead of using up the whole test time
test.use({ actionTimeout: 15000 });

const published = () => smoosicSource().source === 'published';
/** checking a published Smoosic of version 2.0.5 or earlier */
const publishedUpTo205 = () => published() && /^([01]\.|2\.0\.[0-5]$)/.test(smoosicSource().version ?? '');

const runStep = async (page: Page, check: DialogCheck, step: Step) => {
  if ('key' in step) {
    await pressKey(page, step.key);
  } else if ('menu' in step) {
    await openMenu(page, step.menu, step.entry);
  } else if ('submenu' in step) {
    await openSubmenu(page, step.submenu);
  } else if ('ribbon' in step) {
    await clickRibbon(page, step.ribbon);
  } else if ('left' in step) {
    await clickLeft(page, step.left);
  } else if ('marking' in step) {
    await openMarking(page, check.title);
  } else if ('ok' in step) {
    await dialog(page, step.ok).ok.click();
    await expectClosed(page, step.ok);
  } else if ('click' in step) {
    await dialog(page, step.in).control(step.click).click();
    await waitForDraw(page);
  }
}

const openDialog = async (ed: EditorPage, check: DialogCheck, steps: Step[] = check.open) => {
  for (const step of steps) {
    await runStep(ed.page, check, step);
  }
  const dlg = dialog(ed.page, check.title);
  await expectOpen(ed.page, check.title);
  if (check.closeOnly) {
    await expect(dlg.close, 'Close button').toBeVisible();
    await expect(dlg.ok, 'no OK button').toHaveCount(0);
    await expect(dlg.cancel, 'no Cancel button').toHaveCount(0);
    return dlg;
  }
  await expect(dlg.ok, 'OK button').toBeVisible();
  // a message box (print) has OK only; its own check covers it
  if (!check.special) {
    await expect(dlg.cancel, 'Cancel button').toBeVisible();
  }
  return dlg;
}
const reopenDialog = (ed: EditorPage, check: DialogCheck) =>
  openDialog(ed, check, Array.isArray(check.reopen) ? check.reopen : check.open);

/** change the check's setting, and click its `then` control if it has one */
const makeEdit = async (page: Page, dlg: DialogHandle, check: DialogCheck) => {
  await setControl(page, dlg, check.edit!.control, check.edit!.value);
  if (check.edit!.then) {
    await setControl(page, dlg, check.edit!.then, true);
  }
}

const noErrors = (ed: EditorPage, when: string) => {
  expect(editorErrors(ed), `errors ${when}`).toEqual([]);
}

for (const check of dialogChecks) {
  test(check.name, async ({ page }) => {
    test.skip(!!check.localOnly && publishedWithout(check.since), check.localOnly);
    test.skip(!!check.publishedOnly && !publishedWithout(check.since), check.publishedOnly);
    test.fail(!!check.knownIssue, check.knownIssue);
    test.fail(!!check.fixedInSource && publishedUpTo205(), `fixed after Smoosic 2.0.5: ${check.fixedInSource}`);
    const ed = await openEditor(page, check.localCopies);
    noErrors(ed, 'when the editor started');

    await test.step('prepare the score', async () => {
      for (const step of check.prepare ?? []) {
        await runStep(page, check, step);
      }
      noErrors(ed, 'while preparing the score');
    });

    const dlg = await test.step('open the dialog', async () => {
      let opened: DialogHandle;
      try {
        opened = await openDialog(ed, check);
      } catch (e: any) {
        // a dialog that throws while opening does not appear: say why
        const errors = editorErrors(ed);
        if (errors.length) {
          e.message = `${e.message}\nerrors in the page: ${errors.join(' | ')}`;
        }
        throw e;
      }
      for (const control of check.controls) {
        await expect(opened.control(control), `control '${control}'`).toBeVisible();
      }
      const hasRemove = (await opened.remove.count()) > 0;
      expect(hasRemove, check.remove ? 'the dialog offers Remove' : 'the dialog has no Remove button').toBe(!!check.remove);
      noErrors(ed, 'when opening the dialog');
      return opened;
    });

    if (check.current) {
      const current = check.current;
      await test.step('it shows the current value', async () => {
        const fromScore = await readScore(page, current.read);
        expect(await controlValue(dlg, current.control)).toBe(String(fromScore));
      });
    }

    if (check.special) {
      const special = check.special;
      await test.step('its own check', async () => {
        await special(page);
        noErrors(ed, 'in its own check');
      });
      return;
    }

    const canReopen = check.reopen !== 'none';
    if (check.closeOnly) {
      // a dialog with only Close keeps every change
      await test.step('a change is kept when the dialog closes', async () => {
        if (check.edit) {
          expect(await readScore(page, check.edit.read), 'the setting to change already has the new value')
            .not.toEqual(check.edit.expected);
          await makeEdit(page, dlg, check);
        }
        await dlg.close.click();
        await expectClosed(page, check.title);
        if (check.edit) {
          expect(await readScore(page, check.edit.read)).toEqual(check.edit.expected);
        }
        noErrors(ed, 'when closing');
      });
    } else if (check.applies === 'none' || !check.edit) {
      // a dialog that cannot be opened again is still open for its Remove step
      if (canReopen || !check.remove) {
        await test.step('Cancel closes it', async () => {
          await dlg.cancel.click();
          await expectClosed(page, check.title);
          noErrors(ed, 'when cancelling');
        });
      }
    } else {
      const edit = check.edit;
      const before = await readScore(page, edit.read);
      expect(before, 'the setting to change already has the new value').not.toEqual(edit.expected);
      await test.step(check.applies === 'live' ? 'a change is applied at once' : 'a change waits for OK', async () => {
        await makeEdit(page, dlg, check);
        expect(await readScore(page, edit.read)).toEqual(check.applies === 'live' ? edit.expected : before);
        noErrors(ed, 'when changing a setting');
      });
      if (canReopen) {
        await test.step('Cancel puts the score back', async () => {
          await dlg.cancel.click();
          await expectClosed(page, check.title);
          expect(await readScore(page, edit.read)).toEqual(before);
          noErrors(ed, 'when cancelling');
        });
      }
      // a dialog that cannot be opened again goes on to its Remove step instead
      if (canReopen || !check.remove) await test.step('OK keeps the change', async () => {
        const again = canReopen ? await reopenDialog(ed, check) : dlg;
        if (canReopen) {
          await makeEdit(page, again, check);
        }
        await again.ok.click();
        await expectClosed(page, check.title);
        expect(await readScore(page, edit.read)).toEqual(edit.expected);
        noErrors(ed, 'when clicking OK');
      });
    }

    if (check.remove) {
      const remove = check.remove;
      await test.step('Remove takes the marking out', async () => {
        expect(await readScore(page, remove.present), 'the marking is in the score').toBe(true);
        const again = canReopen ? await reopenDialog(ed, check) : dlg;
        await again.remove.click();
        await expectClosed(page, check.title);
        expect(await readScore(page, remove.present), 'the marking is still in the score').toBe(false);
        noErrors(ed, 'when removing');
      });
    }
  });
}

test('every known issue names an entry of issues.md', () => {
  for (const check of dialogChecks.filter((cc) => cc.knownIssue || cc.fixedInSource)) {
    expect(check.knownIssue ?? check.fixedInSource, check.name).toMatch(/^DLG-\d{3}: /);
  }
});

/**
 * Grace note mode (Smoosic issue #73), in the full editor: the keys act on the selected grace notes.
 * Selecting a grace note doesn't open the modeless grace note dialog (Smoosic #100): selecting one of
 * its pitches does, and so does Notes > Grace Notes.  The published Smoosic doesn't have grace note mode.
 */
test('grace note mode: the keys act on the selected grace notes', async ({ page }) => {
  test.skip(publishedWithout('2.0.8'), 'grace note mode is newer than the published Smoosic (Smoosic #73)');
  const ed = await openEditor(page);
  const title = 'Grace Notes';
  const graceState = (app: any) => {
    const note = app.view.score.staves[0].measures[0].voices[0].notes[0];
    const sel = app.view.tracker.getSelectedGraceIndices();
    return {
      grace: note.graceNotes.map((gg: any) => ({
        pitches: gg.pitches.map((pp: any) => pp.letter).join(''), ticks: gg.ticks.numerator, beamState: gg.beamState
      })),
      selected: sel ? sel.indices : [],
      noteTicks: note.tickCount,
      notePitch: note.pitches[0].letter,
      nextTicks: app.view.score.staves[0].measures[0].voices[0].notes[1].tickCount
    };
  };
  await test.step('Shift+G adds grace notes and selects each one; Notes > Grace Notes opens the dialog', async () => {
    await pressKey(page, 'c');
    await pressKey(page, 'ArrowLeft');
    await pressKey(page, 'Shift+G');
    await expectClosed(page, title);
    await pressKey(page, 'Shift+G');
    const st = await readScore(page, graceState);
    expect(st.grace.length).toBe(2);
    expect(st.selected).toEqual([1]);
    await openMenu(page, 'noteMenu', 'Grace Notes');
    await expectOpen(page, title);
    const dlg = dialog(page, title);
    await expect(dlg.close, 'Close button').toBeVisible();
    await expect(dlg.root.locator('[id$="-next-grace"]'), 'right arrow at the last grace note').toBeDisabled();
    await expect(dlg.root.locator('[id$="-previous-grace"]'), 'left arrow').toBeEnabled();
  });
  await test.step('length keys change only the grace note', async () => {
    await pressKey(page, ',');
    await pressKey(page, 'Shift+>');
    const st = await readScore(page, graceState);
    expect(st.grace[1].ticks).toBe(1536);
    expect(st.grace[0].ticks).toBe(2048);
    expect(st.noteTicks).toBe(4096);
    expect(st.nextTicks).toBe(4096);
  });
  await test.step('pitch letters and intervals act on the grace note', async () => {
    await pressKey(page, 'e');
    await pressKey(page, '3');
    const st = await readScore(page, graceState);
    expect(st.grace[1].pitches).toBe('eg');
    expect(st.notePitch).toBe('c');
  });
  await test.step('the arrows move between the grace notes and stop at the ends', async () => {
    await pressKey(page, 'ArrowLeft');
    expect((await readScore(page, graceState)).selected).toEqual([0]);
    await pressKey(page, 'ArrowLeft');
    expect((await readScore(page, graceState)).selected).toEqual([0]);
    await expect(dialog(page, title).root.locator('[id$="-previous-grace"]')).toBeDisabled();
    await dialog(page, title).root.locator('[id$="-next-grace"]').click();
    expect((await readScore(page, graceState)).selected).toEqual([1]);
    await page.keyboard.press('Shift+ArrowLeft');
    expect((await readScore(page, graceState)).selected).toEqual([0, 1]);
  });
  await test.step('beam and slur keys act on the grace notes', async () => {
    await pressKey(page, 'ArrowLeft');
    await pressKey(page, 'x');
    let st = await readScore(page, graceState);
    expect(st.grace[0].beamState).toBe(2);
    await dialog(page, title).root.locator('[id$="-slur-to-note"]').click();
    const slur = await readScore(page, (app: any) => app.view.score.staves[0].modifiers
      .filter((mm: any) => mm.ctor === 'SmoSlur').map((mm: any) => [mm.startSelector.pitches, mm.endSelector.pitches]));
    expect(slur).toEqual([[[0], []]]);
  });
  await test.step('+ adds after the selected grace note and x deletes it', async () => {
    await dialog(page, title).root.locator('[id$="-add-grace"]').click();
    let st = await readScore(page, graceState);
    expect(st.grace.length).toBe(3);
    expect(st.selected).toEqual([1]);
    await dialog(page, title).root.locator('[id$="-remove-grace"]').click();
    st = await readScore(page, graceState);
    expect(st.grace.length).toBe(2);
  });
  await test.step('Escape closes the dialog and keeps the grace note; Escape again selects the note', async () => {
    await pressKey(page, 'Escape');
    await expectClosed(page, title);
    expect((await readScore(page, graceState)).selected).toHaveLength(1);
    await pressKey(page, 'Escape');
    expect((await readScore(page, graceState)).selected).toEqual([]);
  });
  await test.step('clicking a grace note selects it, Shift+Up on its chord opens the dialog, clicking a note ends grace note mode', async () => {
    const ids = await readScore(page, (app: any) => {
      const notes = app.view.score.staves[0].measures[0].voices[0].notes;
      return { grace: notes[0].graceNotes[1].attrs.id };
    });
    // markings, grace notes among them, can be clicked once the full redraw has placed them.  Click
    // where the grace note is drawn: the middle of its box.  (Its SVG group's box is taller than the
    // grace note now that VexFlow 5 draws music as font text, so its middle can miss; Smoosic/Smoosic#91.)
    await waitForDraw(page, true);
    const graceAt = await readScore(page, (app: any) => {
      const box = app.view.score.staves[0].measures[0].voices[0].notes[0].graceNotes[1].logicalBox;
      const client = app.view.renderer.pageMap.svgToClient(box);
      return { x: client.x + client.width / 2, y: client.y + client.height / 2 };
    });
    expect(ids.grace).toBeTruthy();
    await page.mouse.move(graceAt.x, graceAt.y);
    await page.mouse.click(graceAt.x, graceAt.y);
    await waitForDraw(page);
    await expectClosed(page, title);
    let st = await readScore(page, graceState);
    expect(st.selected).toEqual([1]);
    // the grace note is the chord e-g: Shift+Up selects one of its pitches, which opens the dialog
    expect(st.grace[1].pitches).toBe('eg');
    await pressKey(page, 'Shift+ArrowUp');
    await expectOpen(page, title);
    expect((await readScore(page, graceState)).selected).toEqual([1]);
    // click the third note where it is on the screen
    const at = await readScore(page, (app: any) => {
      const box = app.view.score.staves[0].measures[0].voices[0].notes[2].logicalBox;
      const client = app.view.renderer.pageMap.svgToClient(box);
      return { x: client.x + client.width / 2, y: client.y + client.height / 2 };
    });
    await page.mouse.move(at.x, at.y);
    await page.mouse.click(at.x, at.y);
    await waitForDraw(page);
    await expectClosed(page, title);
    expect((await readScore(page, graceState)).selected).toEqual([]);
    await pressKey(page, 'ArrowLeft');
    await pressKey(page, 'ArrowLeft');
  });
  await test.step('Alt+arrow selects a grace note without opening the dialog', async () => {
    await pressKey(page, 'Alt+ArrowRight');
    expect((await readScore(page, graceState)).selected).toEqual([0]);
    await expectClosed(page, title);
  });
  await test.step('undo steps back through the changes', async () => {
    await pressKey(page, 'Control+z');
    await pressKey(page, 'Control+z');
    const st = await readScore(page, graceState);
    expect(st.grace.length).toBe(2);
  });
  expect(editorErrors(ed), 'page and console errors').toEqual([]);
});

/**
 * A slash has no note head, so the caret took its width from nothing and was 0 wide: a selected
 * slash showed no caret.  It is as wide as the slash.
 */
test('the caret covers a selected slash', async ({ page }) => {
  test.skip(publishedWithout('2.0.8'), 'the published Smoosic draws no caret on a slash');
  const ed = await openEditor(page);
  await page.evaluate(() => (window as any).smoApp.view.toggleSlash());
  await waitForDraw(page);
  const caret = page.locator('svg rect.note-entry-caret');
  await expect(caret).toHaveCount(1);
  const slash = await page.evaluate(() => {
    const view = (window as any).smoApp.view;
    const note = view.tracker.selections[0].note;
    const box = note.vexNote.getBoundingBox();
    return { type: note.noteType, x: box.getX(), width: box.getW() };
  });
  expect(slash.type).toBe('/');
  expect(slash.width).toBeGreaterThan(5);
  expect(parseFloat((await caret.getAttribute('width'))!)).toBeCloseTo(slash.width, 1);
  expect(parseFloat((await caret.getAttribute('x'))!)).toBeCloseTo(slash.x, 1);
  expect(editorErrors(ed), 'page and console errors').toEqual([]);
});

/**
 * Shift+Up on a chord selects one of its pitches, and the caret colors that notehead.  VexFlow 4 drew
 * a notehead as a <path> and VexFlow 5 draws it as music-font <text>; the caret colors either.
 */
test('Shift+Up colors the selected pitch of a chord', async ({ page }) => {
  const ed = await openEditor(page);
  await pressKey(page, 'c');
  await pressKey(page, 'ArrowLeft');
  await pressKey(page, '3');
  await pressKey(page, 'Shift+ArrowUp');
  const glyphs = page.locator('svg g.vf-notehead :is(path, text)[fill="#933"]');
  await expect(glyphs, 'one notehead is colored for the selected pitch').toHaveCount(1);
  expect(editorErrors(ed), 'page and console errors').toEqual([]);
});

/**
 * A part set to "Show as Cues in Score" (a solo part above its accompaniment) is drawn with cue-size
 * notes in the full score, and full size in its own part.  A one-staff score counts as a part, so the
 * check uses two staves.
 */
test('a part shown as cues in the score is drawn small', async ({ page }) => {
  test.skip(publishedWithout('2.0.8'), 'the cues toggle and drawing are newer than the published Smoosic');
  const ed = await openEditor(page);
  await page.evaluate(async () => {
    const view = (window as any).smoApp.view;
    await view.addStaffSimple({ clef: 'bass' });
    await view.renderer.updatePromise();
  });
  await waitForDraw(page, true);
  await pressKey(page, 'c');
  /** the font size of the first notehead in each staff */
  const headSizes = () => page.evaluate(() => {
    const score = (window as any).smoApp.view.score;
    return score.staves.map((staff: any) => {
      const id = staff.measures[0].voices[0].notes[0].renderId;
      const head = document.querySelector(`[id="${id}"] .vf-notehead text`);
      return head ? parseFloat(head.getAttribute('font-size') ?? '0') : 0;
    });
  });
  const before = await headSizes();
  expect(before[0], 'the solo part starts at full size').toBe(before[1]);

  // show the solo part on its own, as the ribbon's part list does
  await page.evaluate(async () => {
    const view = (window as any).smoApp.view;
    view.exposePart(view.storeScore.staves[0]);
    await view.renderer.updatePromise();
  });
  await waitForDraw(page, true);
  await openMenu(page, 'partMenu', 'Part Properties');
  const dlg = dialog(page, 'Part Properties');
  await setControl(page, dlg, 'cueInScore', true);
  await dlg.ok.click();
  await expectClosed(page, 'Part Properties');
  expect(await headSizes(), 'the part on its own is still full size')
    .toEqual([before[0]]);

  await openMenu(page, 'partMenu', 'View All');
  await waitForDraw(page, true);
  const after = await headSizes();
  expect(after[0], 'the solo part is drawn as cues in the score').toBeLessThan(after[1]);
  expect(after[1], 'the accompaniment keeps its size').toBe(before[1]);
  expect(editorErrors(ed), 'page and console errors').toEqual([]);
});
