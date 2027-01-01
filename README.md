# Changes
11-28-2026
The demos work with Smoosic 2.0.5 again, and they are now also regression checks for Smoosic: see [Checks](#checks) below.  Two new demos show recent features (time signature changes that keep the music, and beam groups).  The scores the demos use are now copied into `scores/`, and the Smoosic stylesheets are served from the installed package, so the demos work without a network connection (except for sound samples).

4-10-2026
2 new features added to Smoosic, continuous horizontal scroll, and mouse-pitch selection.

The DOM structure Smoosic expects has been simplified, which might be a breaking change for some. There is a single, required configuration field (`domContainer`) for the top-level container.  This makes it possible, in theory, to support multiple scores on the same page which might be useful for some applications.  

12-31-2025
Happy new year!

The demo files weren't working for most people, they should be now.  Some of the exports from Smoosic were broken.  Please open
an issue if the instructions below don't work for you.  If you tried before, please `npm update` and try again.

# Demos
Demo and test HTML that use Smoosic.  This version matches **Smoosic 2.0.5**.

The demo project here should be the same as the demo project in the main Smoosic repository, which is also here:

https://smoosic.github.io/Smoosic/release/html/smoosic.html

Other demos include:

* asyncDemo - shows how to update a score in real-time
* demoMenuDialog - shows how to create customized menus and dialogs  (look under 'Notes' in the right menu)
* fileConversionDemo - shows off the different formats that Smoosic supports (QUnit tests)
* loadFileDemo - loads a file in Smoosic format and renders it
* loadXml - loads a file in MusicXml format
* syncDemo - renders a score synchronously
* timeSignatureDemo - changes two measures of 4/4 to 3/4 with 'preserve music', so the same notes fill three measures
* beamGroupsDemo - beams two measures of 7/8 as 2+2+3 and 3+2+2

Pages used by the checks:

* reference.html?score=&lt;name&gt; - draws one of the reference scores in `scores/manifest.json`, for example `reference.html?score=joplin-entertainer`
* logic.html - QUnit logic checks of the Smoosic library

## Using Demos
You should only need git and npm installed.  Using the demos should be as simple as:

```
git clone https://github.com/Smoosic/Demos.git
``` 

Go into the Demos directory.

```
npm install
npm run build
npm run server
```

Then open the test files in your browser:

```
http://localhost:3001/test/demo.html

http://localhost:3001/test/syncDemo.html

http://localhost:3001/test/asyncDemo.html
```
etc.

**Note:**

You _can_ open the files by clicking on the .html directly, but it won't work as well.  
You will get lots of console error messages from the sound library, and we won't be able to 
store the sound files as blobs.  But it will fall back to the functionality it can use.

## Checks
The demo pages double as regression checks for Smoosic, run in a real browser with [Playwright](https://playwright.dev).  Install the browser once:

```
npx playwright install chromium
```

| Command | What it does |
|---------|--------------|
| `npm run check` | Build against the installed Smoosic, type check, then run the page, logic, dialog and visual checks |
| `npm run check:local` | The same, against the Smoosic checkout next to this one (`../Smoosic`), to test changes before they are published.  From Smoosic, `npm run test:demos` does this |
| `npm run check:pages` | Every demo page finishes without errors |
| `npm run check:logic` | The QUnit checks in `logic.html` and `fileConversionDemo.html` |
| `npm run check:dialogs` | Every major dialog of the editor opens and works (see [Dialog checks](#dialog-checks)).  `npm run check:dialogs -- --grep "Lines: slur"` checks one dialog |
| `npm run check:visual` | Each page of each reference score and scripted demo matches its approved picture |
| `npm run check:approve` | Replace the approved pictures that differ (after a drawing change you want).  `npm run check:approve -- --grep <name>` approves one score only |
| `npm run check:report` | Open the report of the last run: a failed picture shows the approved one, the new one and the difference |
| `npm run build:local`, `npm run typecheck`, `npm run typecheck:local` | The single steps |

Every run starts by saying which Smoosic it is checking (`build/smoosic-source.json`), and so does the browser console of every page.

The checks do not use the network: anything a page asks for from another site is refused.  Sound samples and the pictures in the help cards are allowed to fail, since sound is not checked.  The approved pictures (`checks/visual.spec.ts-snapshots`) are for Playwright's Chromium on Windows; another platform needs its own (`npm run check:approve` creates the missing ones).

Known issues in the published Smoosic 2.0.5, fixed in the Smoosic source and expected to fail until the next release:
* saving MusicXML fails in Chromium, which no longer has XSLT (the MusicXML round trips in `logic.html` are QUnit 'todo' tests);
* the application-mode pages (`demo.html`, `demoMenuDialog.html`, `fileConversionDemo.html`) end with an uncaught error when the sound fonts cannot be loaded.

When the fix is published these tests start to pass, and Playwright and QUnit report that, so the markings can be removed (`sampleLoadingBug` in `checks/helpers.ts`, `xsltBug` in `src/checks/logicChecks.ts`).

To add a reference score, copy it into `scores/`, add it to `scores/manifest.json` (what it covers, which pages to compare, which formats to round-trip) and run `npm run check:approve -- --grep <name>`.

### Dialog checks
`checks/dialogs.spec.ts` opens each major Smoosic dialog in the full editor (`demo.html`) the way a user does: from a menu, the ribbon, a key, or by selecting a marking in the score (Alt+Right, then Enter).  For each dialog it:
1. gets the score ready (for example enters two notes and adds a slur);
2. opens the dialog and checks its title, its controls and its OK and Cancel buttons;
3. checks a control shows the value from the score;
4. changes one setting and checks the score changed (at once, or only after OK, depending on the dialog);
5. checks Cancel puts the score back, OK keeps the change, and Remove (where offered) removes the marking.

Any error in the page or the browser console fails the check.  Each dialog is checked in a fresh page, so one broken dialog does not affect the others.  The checks read the score through `window.smoApp`, which `src/demoStatus.ts` sets to the running application for the checks only.

The dialogs are listed in `checks/dialogCatalog.ts`.  To check another dialog, add an entry there: its name and title, the steps that get the score ready and open it, the controls it shows, the setting to change with a function that reads it from the score, and when the change is applied.  The helpers are in `checks/dialogHelpers.ts`.

Marks on an entry:
* `knownIssue: 'DLG-nnn: …'`: a known problem in the dialog.  The check is expected to fail; when the problem is fixed, Playwright reports that it passed, and the mark can be removed.  The problems are listed in Smoosic's `specs/045-dialog-regression-tests/issues.md`.
* `fixedInSource: 'DLG-nnn: …'`: a problem fixed in the Smoosic source after the published 2.0.5; expected to fail only against the published package.
* `localOnly: '<reason>'`: the dialog changed after the published Smoosic, so it is not checked against a published Smoosic without the change.
* `publishedOnly: '<reason>'`: a check of the dialog before the change, run only against a published Smoosic without it; a `localOnly` check replaces it.
* `since: 'x.y.z'`: with `localOnly` or `publishedOnly`, the first published Smoosic with the change.  Leave it out until a release has the change, then add it, so that release and later ones get the new check.  The demo pages (`checks/pages.spec.ts`) and visual demos (`checks/visual.spec.ts`) take `localOnly` and `since` the same way.

The editor's Save and Open need `jszip.js` next to `smoosic.js`, as in the Smoosic application page; the server serves it from the same Smoosic at `/smoosic-release/`.
