import { Page, Locator, expect } from '@playwright/test';
import { openPage, sampleLoadingBug, PageResult } from './helpers';
/**
 * Helpers for the dialog checks (dialogs.spec.ts).  They drive the full editor page (demo.html) the way
 * a user does: menus, ribbon buttons and keys.  The score is read through window.smoApp, the test hook
 * that src/demoStatus.ts sets to the running application.
 */

/** A function run in the page with the application, that returns a value read from it */
export type AppReader = (app: any) => any;

/** The page and console errors collected since the page was opened */
export interface EditorPage {
  page: Page,
  result: PageResult
}

/**
 * With the published Smoosic 2.0.5 and earlier, the editor logs one uncaught error at start-up when a sound
 * font cannot be fetched (see sampleLoadingBug in helpers.ts).  The dialog checks ignore that one error
 * in that case only.
 */
const isKnownStartupError = (text: string) => sampleLoadingBug() && /Failed to fetch/i.test(text);

/** the errors so far, without the known start-up error */
export const editorErrors = (ed: EditorPage) => ed.result.errors.filter((ee) => !isKnownStartupError(ee));

/**
 * Open the full editor in a fresh page, with printing replaced by a counter, and wait until it has
 * drawn its starting score.  The start-up help card is closed, as a user would close it.
 */
export const openEditor = async (page: Page, localCopies: Record<string, string> = {}): Promise<EditorPage> => {
  await page.addInitScript(() => {
    (window as any).__printCalls = 0;
    window.print = () => { (window as any).__printCalls += 1; };
  });
  const result = await openPage(page, '/test/demo.html', 60000, localCopies);
  if (result.status !== 'done' && !(result.status === 'error' && isKnownStartupError(result.error ?? ''))) {
    throw new Error(`demo.html did not start: ${result.status} ${result.error ?? ''}`);
  }
  await page.waitForFunction(() => !!(window as any).smoApp, undefined, { timeout: 30000 });
  const closer = page.locator('.helpDialog .help-closer button');
  if (await closer.isVisible()) {
    await closer.click();
  }
  await waitForDraw(page);
  return { page, result };
}

/**
 * Wait until the editor has drawn its changes.  The editor first redraws only the measures that
 * changed, and redraws the whole score a little later, when it is idle.  Markings get their place on
 * the page, which selecting them needs, only in the full redraw: pass `full` to wait for it.
 */
export const waitForDraw = async (page: Page, full: boolean = false) => {
  await page.evaluate(async (whole: boolean) => {
    const app = (window as any).smoApp;
    await app.view.renderer.updatePromise();
    if (whole) {
      await app.view.renderer.renderPromise();
    }
  }, full);
}

/** wait for drawing, then read a value from the application */
export const readScore = async (page: Page, reader: AppReader): Promise<any> => {
  await waitForDraw(page);
  return page.evaluate((src: string) => {
    const fn = new Function('app', `return (${src})(app);`);
    return fn((window as any).smoApp);
  }, reader.toString());
}

/** press a key and wait for the editor to draw the result */
export const pressKey = async (page: Page, key: string) => {
  await page.keyboard.press(key);
  await waitForDraw(page);
}

const exact = (text: string) => new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);

/** open a menu from the left column and choose an entry by its label */
export const openMenu = async (page: Page, menuId: string, label: string) => {
  await page.click(`#controls-left-${menuId}-${menuId}`);
  const entry = page.locator('.mitem-label:visible').filter({ hasText: exact(label) });
  await expect(entry, `menu ${menuId} has entry '${label}'`).toHaveCount(1);
  await entry.click();
  await waitForDraw(page);
}

/** click an entry of the submenu that a menu entry opened */
export const openSubmenu = async (page: Page, label: string) => {
  const entry = page.locator('.msub .mitem-label:visible').filter({ hasText: exact(label) });
  await expect(entry, `submenu has entry '${label}'`).toHaveCount(1);
  await entry.click();
  await waitForDraw(page);
}

/** click a button of the top ribbon */
export const clickRibbon = async (page: Page, id: string) => {
  await page.click(`#controls-top-1-${id}-${id}`);
}

/** click a button of the left column that is not a menu (the library) */
export const clickLeft = async (page: Page, id: string) => {
  await page.click(`#controls-left-${id}-${id}`);
}

/** The open dialog with this title, and the parts of it the checks use */
export interface DialogHandle {
  root: Locator,
  title: Locator,
  ok: Locator,
  cancel: Locator,
  /** the one button of a dialog that offers only Close */
  close: Locator,
  remove: Locator,
  control: (suffix: string) => Locator
}
/** dialogs show their title in .dlg-title; message boxes (modalMessage.vue) in .dialog-label */
const titleSelector = '.dlg-title, .dialog-label';
/**
 * The dialog with this title.  `control(name)` finds a control by the end of its id ('thickness-text'
 * for '<dialog id>-thickness-text'), or by its text when the name starts with 'text=' (for buttons
 * that have no id).
 */
export const dialog = (page: Page, title: string): DialogHandle => {
  const root = page.locator('.attributeModal').filter({ has: page.locator(titleSelector, { hasText: exact(title) }) });
  return {
    root,
    title: root.locator(titleSelector),
    ok: root.locator('button.ok-button'),
    cancel: root.locator('button.cancel-button'),
    close: root.locator('button.close-button'),
    remove: root.locator('.buttonContainer button', { hasText: exact('Remove') }),
    control: (name: string) => name.startsWith('text=')
      ? root.getByText(name.slice(5), { exact: true }).first()
      : name.startsWith('css=') ? root.locator(name.slice(4)).first()
      // the button beside a label, for buttons that have no id
      : name.startsWith('button=') ? root.locator(`xpath=.//*[normalize-space(text())='${name.slice(7)}']` +
        '/ancestor::div[.//button][1]//button').first()
      : root.locator(controlXPath(name)).first()
  };
}
/**
 * Dialog controls have ids '<dialog id>-<name>', where the dialog id is 'smoo-vue-modal-container-<n>'
 * (the font picker puts 'fontpick-' in front); a few have just '<name>'.  Match the name exactly, so
 * that 'text' does not find 'line-text'.
 */
const controlXPath = (name: string) => {
  const prefix = 'smoo-vue-modal-container-';
  return `xpath=.//*[@id='${name}' or (contains(@id, '${prefix}') and ` +
    `substring-after(substring-after(@id, '${prefix}'), '-') = '${name}')]`;
}
/** the titles of the dialogs open now */
export const openDialogTitles = async (page: Page): Promise<string[]> =>
  (await page.locator(`.attributeModal:visible :is(${titleSelector})`).allTextContents()).map((tt) => tt.trim());

export const expectOpen = async (page: Page, title: string) => {
  await expect(dialog(page, title).title, `dialog '${title}' is open`).toBeVisible();
}
export const expectClosed = async (page: Page, title: string) => {
  await expect(dialog(page, title).root, `dialog '${title}' is closed`).toHaveCount(0);
  await waitForDraw(page);
}

/**
 * Open the dialog of a marking near the selection the way a keyboard user does: Alt+Right moves the
 * selection to the next marking and Enter opens its dialog.  Dialogs of other markings met on the
 * way are cancelled.
 */
export const openMarking = async (page: Page, title: string) => {
  const seen: string[] = [];
  // the markings the selection can move to are known once the whole score is drawn
  await waitForDraw(page, true);
  for (let i = 0; i < 12; ++i) {
    await page.keyboard.press('Alt+ArrowRight');
    await waitForDraw(page);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    await waitForDraw(page);
    const titles = await openDialogTitles(page);
    if (titles.includes(title)) {
      return;
    }
    for (const other of titles) {
      seen.push(other);
      await dialog(page, other).cancel.click();
      await expectClosed(page, other);
    }
  }
  throw new Error(`the '${title}' dialog did not open; dialogs met: ${seen.join(', ') || 'none'}`);
}

/**
 * Change a control the way a user does.
 * - Selects (select.vue): open the list and choose the option with the label `value`.
 * - Text and number fields: type the value and leave the field.
 * - Toggles: click when the state is not `value`.
 * - Text editors (contenteditable): click into them and type the value.
 * - Buttons and other elements: click (the value is not used).
 */
export const setControl = async (page: Page, dlg: DialogHandle, suffix: string, value: string | boolean) => {
  const selectButton = suffix.includes('=') ? null : dlg.control(`${suffix}-select-button`);
  if (selectButton && await selectButton.count()) {
    await selectButton.click();
    await dlg.control(`${suffix}-select`).locator('li.sel-opt', { hasText: exact(String(value)) }).click();
  } else {
    const input = dlg.control(suffix);
    const kind = await input.evaluate((el: HTMLElement) =>
      el.isContentEditable ? 'editor' : el.tagName === 'INPUT' ? ((el as HTMLInputElement).type === 'checkbox' ? 'checkbox' : 'field') : 'button');
    if (kind === 'checkbox') {
      if ((await toggleState(input)) !== value) {
        await input.click();
      }
    } else if (kind === 'field') {
      await input.fill(String(value));
      await input.press('Tab');
    } else if (kind === 'editor') {
      await input.click();
      await page.keyboard.type(String(value));
    } else {
      await input.click();
    }
  }
  await page.waitForTimeout(100);
  await waitForDraw(page);
}

/** the value a control shows */
export const controlValue = async (dlg: DialogHandle, suffix: string): Promise<string> => {
  const selectButton = dlg.control(`${suffix}-select-button`);
  if (await selectButton.count()) {
    return (await selectButton.innerText()).trim();
  }
  const input = dlg.control(suffix);
  if ((await input.getAttribute('type')) === 'checkbox') {
    return String(await toggleState(input));
  }
  return (await input.inputValue()).trim();
}
/**
 * Whether a toggle is on.  The toggle component (toggle.vue) does not keep its checkbox checked; it
 * marks the switch around it with 'is-on'.
 */
const toggleState = (input: Locator): Promise<boolean> => input.evaluate((el: HTMLInputElement) => {
  const switchEl = el.closest('.tgl');
  return switchEl ? switchEl.classList.contains('is-on') : el.checked;
});
