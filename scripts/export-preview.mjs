import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, normalizePath } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const outputPath = resolve(process.argv[2] || resolve(root, 'dist/campus-atlas-preview.html'))
const [logoBytes, modelBytes] = await Promise.all([
  readFile(resolve(root, 'public/atlas.svg')),
  readFile(resolve(root, 'public/models/integral-university-phase-1.glb')),
])
const logo = 'data:image/svg+xml;base64,' + logoBytes.toString('base64')
const model = 'data:model/gltf-binary;base64,' + modelBytes.toString('base64')
const credits = 'https://github.com/IAbdullahSlash/IUL-3D/blob/main/SOURCES.md'
const mainModule = normalizePath(resolve(root, 'src/main.js'))
// Walk mode's animated characters are loaded on demand; the preview carries them
// all as data URLs (walk-character.js looks there first), so a lone HTML file,
// opened offline, still has the cast instead of 404s and simple figures.
const characterModule = normalizePath(resolve(root, 'src/walk-character.js'))
const characterDir = resolve(root, 'public/models/characters')
const characterNames = (await readdir(characterDir)).filter(name => name.endsWith('.glb')).sort()
const characterFiles = Object.fromEntries(await Promise.all(characterNames.map(async name =>
  [`models/characters/${name}`, 'data:model/gltf-binary;base64,' + (await readFile(resolve(characterDir, name))).toString('base64')])))
const embeddedSource = 'const embeddedFiles = {}'

const { output } = await build({
  root,
  configFile: false,
  publicDir: false,
  base: './',
  plugins: [{
    name: 'standalone-preview',
    transform(source, id) {
      if (id === characterModule) {
        if (!source.includes(embeddedSource)) throw new Error('walk-character.js no longer declares its embedded files.')
        return source.replace(embeddedSource, () => `const embeddedFiles = ${JSON.stringify(characterFiles)}`)
      }
      if (id !== mainModule) return
      return source.replaceAll('/atlas.svg', logo)
        .replaceAll('/sources.html', credits)
        .replaceAll('/models/integral-university-phase-1.glb', model)
    },
  }],
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: () => true,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})

const html = output.find(file => file.fileName === 'index.html')
const style = output.find(file => file.fileName.endsWith('.css'))
const entry = output.find(file => file.type === 'chunk' && file.isEntry)
if (!html || !style || !entry) throw new Error('The preview build requires HTML, CSS, and a JavaScript entry.')

const scriptTag = /<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/
const styleTag = /<link rel="stylesheet"[^>]*href="[^"]+"[^>]*>/
const document = String(html.source)
if (!scriptTag.test(document) || !styleTag.test(document)) {
  throw new Error('The preview entry is missing the stylesheet or script reference.')
}

const script = entry.code.replace(/<\/script/gi, '<\\/script')
const preview = document.replaceAll('/atlas.svg', logo)
  .replace(scriptTag, () => `<script type="module">\n${script}\n</script>`)
  .replace(styleTag, () => `<style>\n${style.source}\n</style>`)

await mkdir(dirname(outputPath), { recursive: true })
await writeFile(outputPath, preview)
console.log(`Standalone preview saved to ${outputPath} with ${characterNames.length} character files`)
