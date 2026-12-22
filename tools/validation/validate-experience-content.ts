/**
 * Conditions validation script (canonical repo paths).
 *
 * Verifies:
 * - `src/content/experience/catalog.json` validates against runtime Zod schemas
 * - every `src/content/experience/profiles/*.json` validates and is present in catalog
 * - referenced docs exist under `docs/references/**`
 * - video graph can be built (unknown nodes treated as failures here)
 * - reactive mappings resolve (video + audio targets), unknown targets are failures
 * - the device-free demo's profile rows use the catalog's labels and descriptions
 * - the dimension list and the dimension-to-signal mapping validate against their schemas and
 *   name the same dimensions
 *
 * Run: npm run conditions:validate
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import {
  catalogSchema,
  dimensionToSignalMappingFileSchema,
  experienceDimensionsFileSchema,
  profileSchema,
  type Profile,
} from '../../src/domain/experience/schema'
import { IMPLEMENTED_VIDEO_NODES } from '../../src/runtime/capabilities'
import { buildVideoNodes } from '../../src/runtime/visual/graph'
import { resolveAnalyserTarget } from '../../src/runtime/coupling'
import { dimensionKeyMismatches } from './support/composition'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../..')
const CONDITIONS_DIR = join(ROOT, 'src', 'content', 'experience')
const CATALOG_PATH = join(CONDITIONS_DIR, 'catalog.json')
const PROFILES_DIR = join(CONDITIONS_DIR, 'profiles')

function loadJson(path: string) {
  try {
    return JSON.parse(readFileSync(path, 'utf-8'))
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    throw new Error(`Failed to parse JSON at ${path}: ${msg}`)
  }
}

function requireDoc(pathFromRepoRoot: string, failures: { count: number }) {
  const diskPath = join(ROOT, pathFromRepoRoot)
  if (!existsSync(diskPath)) {
    console.error(`[conditions-validate] missing referenced doc: ${pathFromRepoRoot}`)
    failures.count++
  }
}

function validateProfile(file: string, ids: Set<string>, failures: { count: number }) {
  const profilePath = join(PROFILES_DIR, file)
  const parsed = profileSchema.safeParse(loadJson(profilePath))
  if (!parsed.success) {
    console.error(`[conditions-validate] profile schema failed: ${file}`, parsed.error.flatten())
    failures.count++
    return
  }

  const profile: Profile = parsed.data
  validateProfileCatalog(profile, ids, failures)
  for (const docPath of profile.references?.dimensions ?? []) requireDoc(docPath, failures)
  validateProfileGraph(profile, failures)
  validateReactiveMappings(profile, failures)
}

// The runtime loads `profiles/<catalog id>.json`, so every catalog id needs exactly that file and
// every file must declare the id it is named after.
function validateProfileFiles(files: string[], ids: Set<string>, failures: { count: number }) {
  if (files.length === 0) {
    console.error('[conditions-validate] no profile files found')
    failures.count++
  }
  for (const file of files) {
    const id = (loadJson(join(PROFILES_DIR, file)) as { id?: unknown }).id
    if (`${String(id)}.json` !== file) {
      console.error(`[conditions-validate] profile id ${String(id)} does not match file ${file}`)
      failures.count++
    }
  }
  for (const id of ids) {
    if (!files.includes(`${id}.json`)) {
      console.error(`[conditions-validate] catalog id has no profile file: ${id}`)
      failures.count++
    }
  }
}

function validateProfileCatalog(profile: Profile, ids: Set<string>, failures: { count: number }) {
  if (!ids.has(profile.id)) {
    console.error(`[conditions-validate] profile not in catalog: ${profile.id}`)
    failures.count++
  }
}

function validateProfileGraph(profile: Profile, failures: { count: number }) {
  const nodes = buildVideoNodes(profile, {
    reducedMotion: false,
    supportedNodeIds: IMPLEMENTED_VIDEO_NODES,
  })
  if (nodes.length !== profile.video_stack.length) {
    console.error(
      `[conditions-validate] video graph mismatch for ${profile.id}: built ${nodes.length} of ${profile.video_stack.length}. (Unknown node?)`,
    )
    failures.count++
  }
}

function validateReactiveMappings(profile: Profile, failures: { count: number }) {
  for (const mapping of profile.reactive?.analyser_to_params ?? []) {
    if (!resolveAnalyserTarget(mapping.target, profile, { reducedMotion: false })) {
      console.error(
        `[conditions-validate] reactive target did not resolve for ${profile.id}: ${mapping.target}`,
      )
      failures.count++
    }
  }
}

const DEMO_PROFILE_ROW =
  /<button class="profile-row"[^>]*data-profile="([^"]*)" data-profile-id="([^"]*)"[^>]*><span class="profile-name">([^<]*)<\/span><small>([^<]*)<\/small><\/button>/g

function decodeHtml(text: string): string {
  return text
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
}

function validateDemoProfiles(
  conditions: Array<{ id: string; label: string; description?: string }>,
  failures: { count: number },
) {
  const html = readFileSync(join(ROOT, 'demo', 'index.html'), 'utf-8')
  const rows = [...html.matchAll(DEMO_PROFILE_ROW)].map((match) => match.slice(1).map(decodeHtml))
  if (rows.length === 0 || rows.length !== html.split('class="profile-row"').length - 1) {
    console.error('[conditions-validate] demo/index.html profile rows have an unexpected shape')
    failures.count++
  }
  for (const [attribute, id, name, description] of rows) {
    const condition = conditions.find((entry) => entry.id === id)
    const label = condition?.label
    if (attribute !== label || name !== label || description !== condition?.description) {
      console.error(
        `[conditions-validate] demo/index.html profile "${attribute}" does not match catalog entry "${id}"`,
      )
      failures.count++
    }
  }
}

function validateDimensionKeys(failures: { count: number }) {
  const mapping = loadJson(join(CONDITIONS_DIR, 'dimension-to-signal-mapping.json'))
  const file = loadJson(join(CONDITIONS_DIR, 'experience-dimensions.json'))
  const ids = (file.dimensions as Array<{ id: string }>).map((dimension) => dimension.id)
  for (const mismatch of dimensionKeyMismatches(Object.keys(mapping.mapping), ids)) {
    console.error(`[conditions-validate] ${mismatch}`)
    failures.count++
  }
}

// The app rejects either file as a whole when it fails its schema, and every dimension then
// composes to nothing with only a development-only warning.
function validateDimensionFiles(failures: { count: number }) {
  const checks = [
    ['experience-dimensions.json', experienceDimensionsFileSchema],
    ['dimension-to-signal-mapping.json', dimensionToSignalMappingFileSchema],
  ] as const
  for (const [file, schema] of checks) {
    const parsed = schema.safeParse(loadJson(join(CONDITIONS_DIR, file)))
    if (parsed.success) continue
    console.error(`[conditions-validate] schema failed: ${file}`, parsed.error.flatten())
    failures.count++
  }
}

function main() {
  const catalogRaw = loadJson(CATALOG_PATH)
  const catalogParsed = catalogSchema.safeParse(catalogRaw)
  if (!catalogParsed.success) {
    console.error('[conditions-validate] catalog validation failed:', catalogParsed.error.flatten())
    process.exit(1)
  }

  const failures = { count: 0 }
  // catalog-level doc references
  const refs = catalogParsed.data.references
  if (refs?.dimensions_index) requireDoc(refs.dimensions_index, failures)
  if (refs?.evidence_matrix) requireDoc(refs.evidence_matrix, failures)

  const files = readdirSync(PROFILES_DIR).filter((f) => f.endsWith('.json'))
  const ids = new Set(catalogParsed.data.conditions.map((c) => c.id))

  for (const file of files) validateProfile(file, ids, failures)
  validateProfileFiles(files, ids, failures)
  validateDemoProfiles(catalogParsed.data.conditions, failures)
  validateDimensionFiles(failures)
  validateDimensionKeys(failures)

  if (failures.count > 0) {
    console.error(`[conditions-validate] FAIL (${failures.count} issue(s))`)
    process.exit(1)
  }
  console.log(`[conditions-validate] OK (${files.length} profiles)`)
}

main()
