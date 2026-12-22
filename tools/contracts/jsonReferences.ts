import { parseScopedTarget } from '../../src/domain/experience/parameterTarget'
import { loadRepoJson } from '../docs/repoJson'
import type {
  ContractIssue,
  ContractReference,
  LoadedContracts,
  LoadedProfileContract,
} from './probes/types'
import { loadProfileContracts } from './profiles'

type ReferenceKind = ContractReference['kind']
type StackReferenceType = Extract<
  ContractReference['referenceType'],
  | 'profile_video_stack_node'
  | 'profile_video_stack_param'
  | 'profile_audio_stack_node'
  | 'profile_audio_stack_param'
>
type MotifReferenceType = Extract<
  ContractReference['referenceType'],
  | 'mapping_video_motif_node'
  | 'mapping_video_motif_param'
  | 'mapping_audio_motif_node'
  | 'mapping_audio_motif_param'
>
type NodeListOptions = Pick<
  ContractReference,
  'kind' | 'sourceFile' | 'profileId' | 'referenceType'
> & { locationPrefix: string }

interface NodeWithParams {
  node?: unknown
  params?: Record<string, unknown>
}

interface MappingMotif {
  node?: string
  params_hint?: Record<string, unknown>
}

interface MappingEntry {
  safety?: {
    clamps?: Record<string, unknown>
    reduced_motion?: { disable_nodes?: string[] }
  }
  video_motifs?: MappingMotif[]
  audio_motifs?: MappingMotif[]
}

interface MappingDocument {
  mapping?: Record<string, MappingEntry>
}

interface DimensionEntry {
  id?: string
  motif_summary?: {
    video_nodes?: string[]
    audio_nodes?: string[]
  }
}

interface DimensionsDocument {
  dimensions?: DimensionEntry[]
}

interface NodeReferenceOptions {
  kind: ReferenceKind
  sourceFile: string
  locationPrefix: string
  nodeReferenceType: StackReferenceType | MotifReferenceType
  paramReferenceType: StackReferenceType | MotifReferenceType
  profileId?: string
}

function parseReactiveTarget(
  target: string,
): { kind: ReferenceKind; node: string; param: string } | null {
  for (const kind of ['video', 'audio'] as const) {
    const parsed = parseScopedTarget(String(target ?? ''), kind)
    if (parsed) return { kind, node: parsed.nodeId, param: parsed.param }
  }
  return null
}

function addNodeAndParamReferences(
  references: ContractReference[],
  def: NodeWithParams,
  options: NodeReferenceOptions,
) {
  const { kind, sourceFile, locationPrefix, nodeReferenceType, paramReferenceType, profileId } =
    options
  const node = String(def.node ?? '').toLowerCase()
  references.push({
    kind,
    node,
    sourceFile,
    profileId,
    location: `${locationPrefix}.node`,
    referenceType: nodeReferenceType,
  })
  for (const [param, value] of Object.entries(def.params ?? {})) {
    references.push({
      kind,
      node,
      param,
      value,
      sourceFile,
      profileId,
      location: `${locationPrefix}.params.${param}`,
      referenceType: paramReferenceType,
    })
  }
}

function collectNodeList(
  references: ContractReference[],
  nodes: string[] | undefined,
  options: NodeListOptions,
) {
  const { locationPrefix, ...shared } = options
  for (let i = 0; i < (nodes ?? []).length; i++) {
    const node = String(nodes?.[i] ?? '').toLowerCase()
    if (!node) continue
    references.push({ ...shared, node, location: `${locationPrefix}[${i}]` })
  }
}

function collectStackReferences(
  references: ContractReference[],
  stack: NodeWithParams[],
  kind: ReferenceKind,
  sourceFile: string,
  profileId: string,
  locationPrefix: string,
  nodeReferenceType: StackReferenceType,
  paramReferenceType: StackReferenceType,
) {
  for (let i = 0; i < stack.length; i++) {
    addNodeAndParamReferences(references, stack[i], {
      kind,
      sourceFile,
      locationPrefix: `${locationPrefix}[${i}]`,
      nodeReferenceType,
      paramReferenceType,
      profileId,
    })
  }
}

function collectReactiveReferences(
  references: ContractReference[],
  profile: LoadedProfileContract,
) {
  const reactive = profile.profile.reactive?.analyser_to_params ?? []
  for (let i = 0; i < reactive.length; i++) {
    const entry = reactive[i]
    const resolved = parseReactiveTarget(entry.target)
    const location = `reactive.analyser_to_params[${i}].target`
    // verify.ts reports an unresolvable target as REACTIVE_TARGET_UNRESOLVED.
    if (!resolved) continue
    references.push({
      kind: resolved.kind,
      node: resolved.node,
      param: resolved.param,
      sourceFile: profile.sourceFile,
      profileId: profile.profileId,
      location,
      referenceType: 'profile_reactive_target',
    })
  }
}

function collectProfileReferences(
  profiles: LoadedProfileContract[],
  references: ContractReference[],
) {
  for (const profile of profiles) {
    const { profile: data, profileId, sourceFile } = profile
    collectStackReferences(
      references,
      data.video_stack,
      'video',
      sourceFile,
      profileId,
      'video_stack',
      'profile_video_stack_node',
      'profile_video_stack_param',
    )
    collectStackReferences(
      references,
      data.audio_stack?.chain ?? [],
      'audio',
      sourceFile,
      profileId,
      'audio_stack.chain',
      'profile_audio_stack_node',
      'profile_audio_stack_param',
    )
    collectReactiveReferences(references, profile)
    collectNodeList(references, data.safety.reduced_motion_policy?.disable_nodes, {
      kind: 'video',
      sourceFile,
      profileId,
      locationPrefix: 'safety.reduced_motion_policy.disable_nodes',
      referenceType: 'profile_disabled_node',
    })
  }
}

function collectMappingMotifs(
  references: ContractReference[],
  motifs: MappingMotif[] | undefined,
  kind: ReferenceKind,
  sourceFile: string,
  locationPrefix: string,
  nodeReferenceType: MotifReferenceType,
  paramReferenceType: MotifReferenceType,
) {
  for (let i = 0; i < (motifs ?? []).length; i++) {
    const motif = motifs?.[i]
    const node = String(motif?.node ?? '').toLowerCase()
    if (!node) continue
    addNodeAndParamReferences(
      references,
      { node, params: motif?.params_hint },
      {
        kind,
        sourceFile,
        locationPrefix: `${locationPrefix}[${i}]`,
        nodeReferenceType,
        paramReferenceType,
      },
    )
  }
}

function collectMappingReferences(
  references: ContractReference[],
  mapping: MappingDocument,
  sourceFile: string,
) {
  for (const [dimensionId, entry] of Object.entries(mapping.mapping ?? {})) {
    const prefix = `mapping.${dimensionId}`
    collectNodeList(references, entry.safety?.reduced_motion?.disable_nodes, {
      kind: 'video',
      sourceFile,
      locationPrefix: `${prefix}.safety.reduced_motion.disable_nodes`,
      referenceType: 'mapping_disabled_node',
    })
    collectMappingMotifs(
      references,
      entry.video_motifs,
      'video',
      sourceFile,
      `${prefix}.video_motifs`,
      'mapping_video_motif_node',
      'mapping_video_motif_param',
    )
    collectMappingMotifs(
      references,
      entry.audio_motifs,
      'audio',
      sourceFile,
      `${prefix}.audio_motifs`,
      'mapping_audio_motif_node',
      'mapping_audio_motif_param',
    )
  }
}

function addParseError(
  parseErrors: ContractIssue[],
  code: 'MAPPING_PARSE_ERROR' | 'DIMENSIONS_PARSE_ERROR',
  error: unknown,
  sourceFile: string,
) {
  parseErrors.push({
    severity: 'error',
    code,
    message: error instanceof Error ? error.message : `Failed to parse ${sourceFile}`,
    sourceFile,
  })
}

function mappingClampBlocks(
  mapping: MappingDocument,
  sourceFile: string,
): LoadedContracts['mappingClamps'] {
  return Object.entries(mapping.mapping ?? {}).map(([dimensionId, entry]) => ({
    clamps: entry.safety?.clamps ?? {},
    location: `mapping.${dimensionId}.safety.clamps`,
    sourceFile,
  }))
}

function collectMappingJsonReferences(
  rootDir: string,
  references: ContractReference[],
  parseErrors: ContractIssue[],
): LoadedContracts['mappingClamps'] {
  const sourceFile = 'src/content/experience/dimension-to-signal-mapping.json'
  try {
    const mapping = loadRepoJson<MappingDocument>(rootDir, sourceFile)
    collectMappingReferences(references, mapping, sourceFile)
    return mappingClampBlocks(mapping, sourceFile)
  } catch (error) {
    addParseError(parseErrors, 'MAPPING_PARSE_ERROR', error, sourceFile)
    return []
  }
}

function collectDimensionsReferences(
  references: ContractReference[],
  dimensions: DimensionsDocument,
  sourceFile: string,
) {
  for (let i = 0; i < (dimensions.dimensions ?? []).length; i++) {
    const dim = dimensions.dimensions?.[i]
    const id = String(dim?.id ?? `dim_${i}`)
    const prefix = `dimensions[${i}].motif_summary`
    collectNodeList(references, dim?.motif_summary?.video_nodes, {
      kind: 'video',
      sourceFile,
      locationPrefix: `${prefix}.video_nodes (${id})`,
      referenceType: 'dimensions_video_node',
    })
    collectNodeList(references, dim?.motif_summary?.audio_nodes, {
      kind: 'audio',
      sourceFile,
      locationPrefix: `${prefix}.audio_nodes (${id})`,
      referenceType: 'dimensions_audio_node',
    })
  }
}

function collectDimensionsJsonReferences(
  rootDir: string,
  references: ContractReference[],
  parseErrors: ContractIssue[],
) {
  const sourceFile = 'src/content/experience/experience-dimensions.json'
  try {
    const dimensions = loadRepoJson<DimensionsDocument>(rootDir, sourceFile)
    collectDimensionsReferences(references, dimensions, sourceFile)
  } catch (error) {
    addParseError(parseErrors, 'DIMENSIONS_PARSE_ERROR', error, sourceFile)
  }
}

export function loadContractJsonReferences(rootDir: string): LoadedContracts {
  const { profiles, issues: parseErrors } = loadProfileContracts(rootDir)
  const references: ContractReference[] = []
  collectProfileReferences(profiles, references)
  const mappingClamps = collectMappingJsonReferences(rootDir, references, parseErrors)
  collectDimensionsJsonReferences(rootDir, references, parseErrors)
  return { profiles, references, parseErrors, mappingClamps }
}
