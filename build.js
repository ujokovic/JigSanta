// node build.js -> dist/index.html (single file, offline) + jigsanta.zip
const fs = require('fs'), cp = require('child_process'), es = require('esbuild');
const r = es.buildSync({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', loader: { '.json': 'json' }, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), f = (n, s, u) => `@font-face{font-family:"${n}";src:url(data:font/woff2;base64,${fs.readFileSync('node_modules/@fontsource/' + s).toString('base64')}) format("woff2");unicode-range:${u}}`;
const LA = 'U+0000-00FF,U+2000-206F'; const fonts = [['Rubik Wet Paint', 'rubik-wet-paint'], ['Courier Prime', 'courier-prime']].map(([n, d]) => f(n, `${d}/files/${d}-latin-400-normal.woff2`, LA)).join('');
const html = fs.readFileSync('index.src.html', 'utf8').replace('/*FONTS*/', () => fonts).replace('/*GAME*/', () => js);
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist'); fs.writeFileSync('dist/index.html', html); fs.copyFileSync('play.sh', 'dist/play.sh'); fs.chmodSync('dist/play.sh', 0o755); fs.copyFileSync('README.txt', 'dist/README.txt');
fs.rmSync('jigsanta.zip', { force: true }); cp.execSync('python3 -c "import shutil;shutil.make_archive(\'jigsanta\',\'zip\',\'dist\')"'); console.log('dist/index.html', (html.length / 1e6).toFixed(2), 'MB, zip', (fs.statSync('jigsanta.zip').size / 1e6).toFixed(2), 'MB');
