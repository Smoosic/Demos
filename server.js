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
// Smoosic's stylesheets load their fonts from '../styles/fonts/', which from /smoosic-styles/ is /styles/fonts/.
app.use('/styles/fonts', express.static(path.join(stylesRoot, 'fonts')));
app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'jquery', 'dist')));
app.use(express.static(fileRoot));

app.listen(port, () => {
  console.log(`Smoosic demos listening on port ${port}`);
  console.log(`Smoosic styles from ${stylesRoot}`);
});
