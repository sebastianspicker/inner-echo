import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, relative, resolve, sep } from 'node:path'
import { parseSync, Visitor } from 'vite'
import { demoAllowedLayers } from './layers.mjs'

const root = process.cwd()
const sourceRoot = resolve(root, 'src')
const sourceExtensions = ['.ts', '.tsx']

function collectFiles(directory, extensions) {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name)
    if (entry.isDirectory()) files.push(...collectFiles(path, extensions))
    else if (extensions.includes(extname(entry.name))) files.push(path)
  }
  return files
}

function literalText(node) {
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked
  }
  return typeof node?.value === 'string' ? node.value : null
}

function isGlobCall({ callee }) {
  return callee.object?.type === 'MetaProperty' && callee.property.name === 'glob'
}

// The directory above the first wildcard stands for everything the glob can reach.
function globDirectory(pattern) {
  const segments = pattern.split('/')
  const wildcard = segments.findIndex((segment) => /[*?{[(]/.test(segment))
  return segments.slice(0, wildcard === -1 ? -1 : wildcard).join('/') || '.'
}

function globDirectories({ arguments: [first] }) {
  const patterns = first?.type === 'ArrayExpression' ? first.elements : [first]
  return patterns
    .map(literalText)
    .filter((pattern) => pattern && !pattern.startsWith('!'))
    .map(globDirectory)
}

function moduleSpecifiers(file, source) {
  const { program, errors } = parseSync(file, source)
  if (errors.length > 0) throw new Error(`cannot parse ${file}: ${errors[0].message}`)
  const specifiers = []
  const addSource = (node) => specifiers.push(literalText(node.source))
  const addGlob = (node) => {
    if (isGlobCall(node)) specifiers.push(...globDirectories(node))
  }
  new Visitor({
    ImportDeclaration: addSource,
    ExportNamedDeclaration: addSource,
    ExportAllDeclaration: addSource,
    ImportExpression: addSource,
    TSImportType: addSource,
    CallExpression: addGlob,
  }).visit(program)
  return specifiers.filter(Boolean)
}

function styleSpecifiers(source) {
  const rules = source.replace(/\/\*[\s\S]*?\*\//g, '')
  return Array.from(rules.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/g), ([, target]) =>
    target.startsWith('.') ? target : `./${target}`,
  )
}

function resolveSourceImport(importer, specifier) {
  if (!/^[./]/.test(specifier)) return null
  const path = specifier.replace(/\?.*$/, '')
  // Vite reads a leading slash as the project root.
  const candidate = path.startsWith('/')
    ? resolve(root, `.${path}`)
    : resolve(dirname(importer), path)
  // TypeScript source may be imported under the name of its compiled output.
  const stem = candidate.replace(/\.js$/, '')
  const attempts = [
    candidate,
    ...sourceExtensions.map((extension) => `${stem}${extension}`),
    ...sourceExtensions.map((extension) => resolve(candidate, `index${extension}`)),
  ]
  const isFile = (path) => existsSync(path) && statSync(path).isFile()
  // A glob points at a directory, which counts when it holds no index module.
  return attempts.find(isFile) ?? (existsSync(candidate) ? candidate : null)
}

function sourcePath(path) {
  return relative(root, path).split(sep).join('/')
}

function layer(path) {
  const [, first] = sourcePath(path).split('/')
  if (first === 'demo') return 'demo'
  if (['app', 'content', 'domain', 'runtime', 'platform', 'shared'].includes(first)) return first
  return 'entry'
}

const allowedDependencies = {
  app: new Set(['app', 'content', 'domain', 'runtime', 'platform', 'shared']),
  content: new Set(['content', 'domain', 'platform', 'shared']),
  domain: new Set(['domain', 'shared']),
  runtime: new Set(['runtime', 'domain', 'platform', 'shared']),
  platform: new Set(['platform', 'shared']),
  shared: new Set(['shared']),
  demo: demoAllowedLayers,
  entry: new Set(['app', 'platform', 'shared', 'entry']),
}

// The app reaches runtime code only through these entry points: the media session facade and
// the constructor-free node capability metadata (ADR-0004).
const appRuntimeEntries = new Set(['src/runtime/session/index.ts', 'src/runtime/capabilities.ts'])

function violatesRuntimeFacade(fromLayer, toLayer, imported) {
  return (
    fromLayer === 'app' && toLayer === 'runtime' && !appRuntimeEntries.has(sourcePath(imported))
  )
}

const files = collectFiles(sourceRoot, sourceExtensions)
const styles = collectFiles(sourceRoot, ['.css'])
const graph = new Map(files.map((file) => [file, []]))
const violations = []

function checkEdge(file, imported) {
  const fromLayer = layer(file)
  const toLayer = layer(imported)
  if (!allowedDependencies[fromLayer].has(toLayer)) {
    violations.push(`${sourcePath(file)} (${fromLayer}) -> ${sourcePath(imported)} (${toLayer})`)
  } else if (violatesRuntimeFacade(fromLayer, toLayer, imported)) {
    violations.push(`${sourcePath(file)} (app) -> ${sourcePath(imported)} (runtime facade bypass)`)
  }
}

for (const file of [...files, ...styles]) {
  const source = readFileSync(file, 'utf8')
  const isStyle = extname(file) === '.css'
  const specifiers = isStyle ? styleSpecifiers(source) : moduleSpecifiers(file, source)
  for (const specifier of specifiers) {
    const imported = resolveSourceImport(file, specifier)
    if (!imported?.startsWith(`${sourceRoot}${sep}`)) continue
    // Only modules take part in the cycle check.
    if (graph.has(imported)) graph.get(file)?.push(imported)
    checkEdge(file, imported)
  }
}

let nextIndex = 0
const stack = []
const onStack = new Set()
const indices = new Map()
const lowLinks = new Map()
const cycles = []

function updateLowLink(file, index) {
  lowLinks.set(file, Math.min(lowLinks.get(file), index))
}

function visitDependency(file, dependency) {
  if (!indices.has(dependency)) {
    visit(dependency)
    updateLowLink(file, lowLinks.get(dependency))
    return
  }
  if (onStack.has(dependency)) updateLowLink(file, indices.get(dependency))
}

function componentFor(file) {
  const component = []
  while (stack.length > 0) {
    const member = stack.pop()
    onStack.delete(member)
    component.push(member)
    if (member === file) break
  }
  return component
}

function isCycle(component) {
  if (component.length > 1) return true
  return (graph.get(component[0]) ?? []).includes(component[0])
}

function visit(file) {
  indices.set(file, nextIndex)
  lowLinks.set(file, nextIndex)
  nextIndex += 1
  stack.push(file)
  onStack.add(file)

  for (const dependency of graph.get(file) ?? []) {
    visitDependency(file, dependency)
  }

  if (lowLinks.get(file) !== indices.get(file)) return
  const component = componentFor(file)
  if (isCycle(component)) cycles.push(component.map(sourcePath).sort())
}

for (const file of files) if (!indices.has(file)) visit(file)

if (violations.length > 0 || cycles.length > 0) {
  if (violations.length > 0) {
    console.error('[architecture] Forbidden dependency directions:')
    for (const violation of violations.sort()) console.error(`- ${violation}`)
  }
  if (cycles.length > 0) {
    console.error('[architecture] Import cycles:')
    for (const cycle of cycles) console.error(`- ${cycle.join(' -> ')}`)
  }
  process.exitCode = 1
} else {
  console.log(`[architecture] OK (${files.length} modules, no forbidden edges or cycles)`)
}
