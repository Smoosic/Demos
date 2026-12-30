const path = require('path');
const fs = require('fs');
const CopyPlugin = require("copy-webpack-plugin");
const BUILD_DIR = __dirname;
const BASE_DIR = path.join(BUILD_DIR, '..');
const args = process.argv.slice(2);
var command = args[0] ?? 'monolith';
console.log(`command is ${command}`);
const webpack = require('webpack');
const webpackConfig = {
  mode: 'development',
  entry: path.join(BASE_DIR, 'index.ts'),
  output: {
    path: BUILD_DIR,
    filename: 'demo.js',
    library: 'demo',
    libraryTarget: 'umd',
    libraryExport: 'default',
    globalObject: 'this'
  },
  resolve: {
    extensions: ['.ts', '.js', '.json']
  },
  devtool: 'source-map',  
  stats: {
    assets: true,
    modules: true,
    loggingDebug: true,
    colors: true,
    reasons: true,
    usedExports: true
  },
  module: {      
      rules: [ {
      test: /(\.ts?$|\.js?$)/,
      include: { or: [
        path.resolve(BASE_DIR, 'src')
      ]},
      exclude: [/node_modules/],
      use: [
        {
        loader: 'ts-loader',
        options: {
          configFile: "tsconfig.json"
        }
      }
       ]
    }, {
      // Smoosic's build/smoosic.js comes with a source map, smoosic.js.map.  Read it, so that
      // demo.js.map leads to Smoosic's TypeScript and not to smoosic.js.
      test: /smoosic\.js$/,
      enforce: 'pre',
      use: ['source-map-loader']
    }]
  },
  // Smoosic 2.0.5 and earlier have no smoosic.js.map: each module's map is inside smoosic.js.
  // source-map-loader finds one of those, cannot use it as the map of the whole file, says so,
  // and leaves smoosic.js as it is.
  ignoreWarnings: [/Failed to parse source map/]
};
if (command === 'types') {
  console.log('using types file');
  webpackConfig.module.rules[0].use[0].options = {
    configFile: 'tsconfig-types.json'
  };
}
// 'local' builds against the Smoosic checkout next to this one (its build/smoosic.js and its
// declarations) instead of the published package, so a change can be tried before it is released.
const smoosicPath = command === 'local'
  ? path.resolve(BASE_DIR, '..', 'Smoosic')
  : path.resolve(BASE_DIR, 'node_modules', 'smoosic');
if (command === 'local') {
  console.log(`using local Smoosic at ${smoosicPath}`);
  webpackConfig.resolve.alias = { smoosic: smoosicPath };
  webpackConfig.module.rules[0].use[0].options = {
    configFile: 'tsconfig-local.json'
  };
}
const compiler = webpack(webpackConfig);
compiler.run((err, stats) => {
  if (err) {
    console.warn(err);
    process.exitCode = 1;
    return;
  }
  console.log(stats.toString({
    colors: true
  }));
  console.log(new Date().toUTCString());
  if (stats.hasErrors()) {
    process.exitCode = 1;
    return;
  }
  // Record which Smoosic this build used, so pages and check reports can say so.
  const smoosicPackage = JSON.parse(fs.readFileSync(path.join(smoosicPath, 'package.json'), 'utf8'));
  const sourceRecord = {
    source: command === 'local' ? 'local' : 'published',
    version: smoosicPackage.version,
    path: smoosicPath,
    builtAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(BUILD_DIR, 'smoosic-source.json'), JSON.stringify(sourceRecord, null, 2));
  console.log(`Smoosic source: ${sourceRecord.source} ${sourceRecord.version} (${sourceRecord.path})`);
});
/* require('child_process').exec('node ./node_modules/webpack-cli/bin/cli.js', (error, stdout, stderr) => {
  console.log(`${stdout}`);
  console.log(new Date().toUTCString());
});  */
