const express = require('express');
const path = require('path');
const fileRoot = path.join(__dirname);
const app = express();
const port = Number(process.env.PORT) || 3001;
// The Smoosic stylesheets and fonts come from the same Smoosic the demos are built with: the published
// package in node_modules, or the Smoosic checkout next to this one (SMOOSIC_SOURCE=local).
const local = process.env.SMOOSIC_SOURCE === 'local';
const stylesRoot = local
  ? path.join(__dirname, '..', 'Smoosic', 'src', 'styles')
  : path.join(__dirname, 'node_modules', 'smoosic', 'src', 'styles');
app.use('/smoosic-styles', express.static(stylesRoot));
// VexFlow 5 draws music with fonts that Smoosic's build copies to build/styles/fonts/vexflow, and
// Smoosic loads them from '../styles/fonts/vexflow/' (Smoosic/Smoosic#91).
const buildStylesRoot = local
  ? path.join(__dirname, '..', 'Smoosic', 'build', 'styles')
  : path.join(__dirname, 'node_modules', 'smoosic', 'build', 'styles');
app.use('/styles/fonts/vexflow', express.static(path.join(buildStylesRoot, 'fonts', 'vexflow')));
// Smoosic's stylesheets load their fonts from '../styles/fonts/', which from /smoosic-styles/ is /styles/fonts/.
app.use('/styles/fonts', express.static(path.join(stylesRoot, 'fonts')));
// Scripts that the Smoosic application page loads beside smoosic.js (jszip.js, used to save and open
// .mxl and archive files), from the same Smoosic.
const releaseRoot = local
  ? path.join(__dirname, '..', 'Smoosic', 'release')
  : path.join(__dirname, 'node_modules', 'smoosic', 'release');
app.use('/smoosic-release', express.static(releaseRoot));
app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'jquery', 'dist')));
// The SmoScores checkout next to this one, for the library check (checks/library.spec.ts), local only
if (local) {
  app.use('/smoscores', express.static(path.join(__dirname, '..', 'SmoScores')));
}
app.use(express.static(fileRoot));

app.listen(port, () => {
  console.log(`Smoosic demos listening on port ${port}`);
  console.log(`Smoosic styles from ${stylesRoot}`);
});
