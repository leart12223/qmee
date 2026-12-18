// Bundles src/ into a single self-contained ../index.html (like the other games in this repo).
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const abilitiesPath = fs.existsSync(path.join(here, '../data/abilities.json'))
  ? path.join(here, '../data/abilities.json')
  : path.join(here, 'src/data/abilities_fallback.json');
const manifestPath = path.join(here, '../models/manifest.json');
const dev = process.argv.includes('--dev');
// --fan: embed the private fan-made character models (convergence/models_fan, git-ignored, never in
// the committed index.html). Without the flag virtual:fanmodels is an empty list.
const fanBuild = process.argv.includes('--fan');
const outIdx = process.argv.indexOf('--out');
if (fanBuild && outIdx < 0) { console.error('--fan builds are private: pass --out <file outside the repo> (refusing to write ../index.html)'); process.exit(1); }
const outPath = outIdx > 0 ? path.resolve(process.argv[outIdx + 1]) : path.join(here, '../index.html');
if (fanBuild && path.resolve(outPath).startsWith(path.resolve(here, '../..') + path.sep)) { console.error('--fan output must be outside the repository: ' + outPath); process.exit(1); }

// Optional: embed glb models listed in the model manifest as base64 so the html stays self-contained.
let models = { bodies: [], parts: [], enemies: [], presets: [], embedded: {} };
if (fs.existsSync(manifestPath) && !process.argv.includes('--no-models')) {
  const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  models = { ...m, embedded: {} };
  for (const list of [m.bodies || [], m.parts || [], m.enemies || []]) {
    for (const it of list) {
      const f = path.join(here, '../models', it.file);
      if (fs.existsSync(f)) models.embedded[it.id] = fs.readFileSync(f).toString('base64');
    }
  }
}

const result = await esbuild.build({
  entryPoints: [path.join(here, 'src/main.js')],
  bundle: true, minify: !dev, format: 'iife', write: false, target: 'es2020',
  plugins: [{ name: 'credits', setup(b) {
      const dir = path.join(here, '../credits');
      b.onResolve({ filter: /credits_data\.js$/ }, () => ({ path: 'credits', namespace: 'credits' }));
      b.onLoad({ filter: /.*/, namespace: 'credits' }, () => ({ contents: 'export default ' + JSON.stringify(Object.fromEntries(fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]) : [])), loader: 'js' }));
    } }, {
    name: 'virtual', setup(b) {
      b.onResolve({ filter: /^virtual:abilities$/ }, () => ({ path: abilitiesPath }));
      b.onResolve({ filter: /^virtual:models$/ }, () => ({ path: 'models', namespace: 'virt' }));
      b.onLoad({ filter: /.*/, namespace: 'virt' }, () => ({ contents: 'export default ' + JSON.stringify(models), loader: 'js' }));
    }
  },
  // virtual:models2 = the v2 skinned character kit (models_v2/*.glb listed in its manifest), base64-embedded
  { name: 'models2', setup(b) {
      b.onResolve({ filter: /^virtual:models2$/ }, () => ({ path: 'models2', namespace: 'models2' }));
      b.onLoad({ filter: /.*/, namespace: 'models2' }, () => {
        const dir = path.join(here, '../models_v2'), mf = path.join(dir, 'manifest.json'), out = { manifest: {}, files: {} };
        if (fs.existsSync(mf)) {
          out.manifest = JSON.parse(fs.readFileSync(mf, 'utf8'));
          for (const list of Object.values(out.manifest)) for (const it of Array.isArray(list) ? list : []) {
            const f = path.join(dir, it.file || ''); if (it.file && fs.existsSync(f)) out.files[it.id] = fs.readFileSync(f).toString('base64');
          }
        }
        return { contents: 'export default ' + JSON.stringify(out), loader: 'js' };
      });
  } },
  // virtual:fanmodels = { list: manifest.models, files: { id: base64 glb } } (only with --fan)
  { name: 'fanmodels', setup(b) {
      b.onResolve({ filter: /^virtual:fanmodels$/ }, () => ({ path: 'fanmodels', namespace: 'fanmodels' }));
      b.onLoad({ filter: /.*/, namespace: 'fanmodels' }, () => {
        const dir = path.join(here, '../models_fan'), mf = path.join(dir, 'manifest.json'), out = { list: [], files: {} };
        if (fanBuild && fs.existsSync(mf)) {
          const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
          for (const it of m.models || []) {
            const f = path.join(dir, it.file || '');
            if (it.file && fs.existsSync(f)) { out.list.push(it); out.files[it.id] = fs.readFileSync(f).toString('base64'); }
          }
        }
        return { contents: 'export default ' + JSON.stringify(out), loader: 'js' };
      });
  } },
  // virtual:audio = { clipName: base64 Ogg/Opus } from convergence/audio/src (see audio/build_audio.py)
  { name: 'audio', setup(b) {
      b.onResolve({ filter: /^virtual:audio$/ }, () => ({ path: 'audio', namespace: 'audio' }));
      b.onLoad({ filter: /.*/, namespace: 'audio' }, () => {
        const dir = path.join(here, '../audio/src'), out = {};
        if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).sort()) if (/\.(ogg|opus|mp3)$/.test(f)) out[f.replace(/\.\w+$/, '')] = fs.readFileSync(path.join(dir, f)).toString('base64');
        return { contents: 'export default ' + JSON.stringify(out), loader: 'js' };
      });
  } }],
  loader: { '.json': 'json' },
});
const js = result.outputFiles[0].text;
const css = fs.readFileSync(path.join(here, 'src/style.css'), 'utf8');
const html = fs.readFileSync(path.join(here, 'src/index.html'), 'utf8')
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => js.replace(/<\/script/g, '<\\/script'));
fs.writeFileSync(outPath, html);
console.log('built', outPath, (html.length / 1024).toFixed(0) + ' KB', 'abilities:', path.basename(abilitiesPath), 'models:', Object.keys(models.embedded).length, fanBuild ? '(fan build: PRIVATE, do not commit or share)' : '');
