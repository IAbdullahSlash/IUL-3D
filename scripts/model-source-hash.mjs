import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

// Everything the exported model is built from: the campus geometry, the
// students and vehicles, the building signs and the exporter itself.
const entries = ['src/campus-model.js', 'src/actors.js', 'src/campus-signs.js', 'src/export-model.js']

const textFile = /\.(?:js|mjs|json|geojson|css)$/
// Static imports, re-exports, side-effect imports and `new URL('…', import.meta.url)` assets.
const references = /(?:\bfrom\s*|\bimport\s*\(?\s*|new URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g

/** Relative paths (POSIX) of every local file reachable from the model entry points. */
export function modelSourceFiles() {
  const seen = new Set()
  const visit = (file) => {
    if (seen.has(file)) return
    seen.add(file)
    if (!file.endsWith('.js')) return
    const source = readFileSync(file, 'utf8')
    for (const [, specifier] of source.matchAll(references)) visit(resolve(dirname(file), specifier))
  }
  for (const entry of entries) visit(resolve(root, entry))
  return [...seen].map((file) => relative(root, file).replaceAll('\\', '/')).sort()
}

/** A fingerprint of those files that ignores Windows and Unix line endings. */
export function modelSourceHash() {
  const hash = createHash('sha256')
  for (const file of modelSourceFiles()) {
    const bytes = readFileSync(resolve(root, file))
    hash.update(file).update('\0')
    hash.update(textFile.test(file) ? bytes.toString('utf8').replaceAll('\r\n', '\n') : bytes)
    hash.update('\0')
  }
  return hash.digest('hex').slice(0, 16)
}
