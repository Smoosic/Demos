import { test, expect, Page } from '@playwright/test';
import { announceSource, smoosicSource } from './helpers';
import {
  openEditor, editorErrors, EditorPage, pressKey, openMenu, openSubmenu, clickRibbon, clickLeft, openMarking,
  dialog, expectOpen, expectClosed, setControl, controlValue, readScore, DialogHandle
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
    test.skip(!!check.localOnly && published(), check.localOnly);
    test.skip(!!check.publishedOnly && !published(), check.publishedOnly);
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
