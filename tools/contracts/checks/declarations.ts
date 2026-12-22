import { parseScopedTarget } from '../../../src/domain/experience/parameterTarget'
import { type Profile, SAFE_MODE_CLAMP_KEYS } from '../../../src/domain/experience/schema'
import type {
  ContractIssue,
  ContractNodeDefinition,
  ContractParamMetadata,
  ContractReference,
  LoadedContracts,
  LoadedProfileContract,
} from '../probes/types'

type Lookups = Record<'video' | 'audio', Map<string, ContractNodeDefinition>>

/** "a..b" or one number, each with an optional unit and note. */
const NUMBER_HINT =
  /^(-?\d+(?:\.\d+)?)(?:\.\.(-?\d+(?:\.\d+)?))?(?: ?(?:Hz|s|dBFS|dB))?(?: \([^()]*\))?$/

function inRange(meta: ContractParamMetadata, value: number) {
  return value >= (meta.min ?? -Infinity) && value <= (meta.max ?? Infinity)
}

function valueFits(meta: ContractParamMetadata, value: unknown) {
  if (meta.type === 'number') return typeof value === 'number' && inRange(meta, value)
  if (meta.type === 'boolean') return typeof value === 'boolean'
  return typeof value === 'string' && meta.enumValues?.includes(value) === true
}

/** The composer reads numbers out of the hint text, so anything else turns into other numbers. */
function hintFits(meta: ContractParamMetadata, hint: unknown) {
  if (meta.type !== 'number') return valueFits(meta, hint)
  const match = typeof hint === 'string' ? NUMBER_HINT.exec(hint) : null
  if (!match) return false
  return match
    .slice(1)
    .filter((end) => end !== undefined)
    .every((end) => inRange(meta, Number(end)))
}

function valueIssue(ref: ContractReference, lookups: Lookups): ContractIssue | null {
  const meta = ref.param ? lookups[ref.kind].get(ref.node)?.params[ref.param] : undefined
  // Unknown nodes and params are reported as missing.
  if (!meta) return null
  const hint = ref.referenceType.startsWith('mapping_')
  if (hint ? hintFits(meta, ref.value) : valueFits(meta, ref.value)) return null
  const label = hint ? 'hint' : 'value'
  return {
    severity: 'error',
    code: hint ? 'PARAM_HINT_INVALID' : 'PARAM_VALUE_INVALID',
    message: `${ref.kind} ${label} ${JSON.stringify(ref.value)} does not fit ${ref.node}.${ref.param}`,
    kind: ref.kind,
    node: ref.node,
    param: ref.param,
    sourceFile: ref.sourceFile,
    profileId: ref.profileId,
    location: ref.location,
  }
}

function clampKeyIssues(
  clamps: Record<string, unknown>,
  where: Pick<ContractIssue, 'sourceFile' | 'location' | 'profileId'>,
): ContractIssue[] {
  return Object.keys(clamps)
    .filter((key) => !SAFE_MODE_CLAMP_KEYS.has(key))
    .map((key) => ({
      severity: 'error',
      code: 'UNKNOWN_SAFETY_CLAMP',
      message: `Unknown safety clamp "${key}"`,
      ...where,
    }))
}

function controlTargetFits(profile: Profile, target: string, lookups: Lookups) {
  // Global controls such as "intensity" have no dot.
  if (!target.includes('.')) return true
  const stacks = { video: profile.video_stack, audio: profile.audio_stack?.chain ?? [] }
  for (const kind of ['video', 'audio'] as const) {
    const parsed = parseScopedTarget(target, kind)
    if (!parsed) continue
    const named = (id: unknown) => String(id ?? '').toLowerCase() === parsed.nodeId
    const entry =
      stacks[kind].find((node) => named(node.id)) ?? stacks[kind].find((node) => named(node.node))
    const definition = entry && lookups[kind].get(entry.node.toLowerCase())
    return Boolean(definition?.params[parsed.param])
  }
  return false
}

function profileIssues(contract: LoadedProfileContract, lookups: Lookups): ContractIssue[] {
  const { profile, profileId, sourceFile } = contract
  const where = { profileId, sourceFile }
  const issues = clampKeyIssues(profile.safety.safe_mode_clamps, {
    ...where,
    location: 'safety.safe_mode_clamps',
  })
  for (const [index, control] of (profile.ui?.controls ?? []).entries()) {
    if (!control.target || controlTargetFits(profile, control.target, lookups)) continue
    issues.push({
      severity: 'error',
      code: 'CONTROL_TARGET_INVALID',
      message: `Control target "${control.target}" does not name a param in this profile's stack`,
      location: `ui.controls[${index}].target`,
      ...where,
    })
  }
  for (const [index, mapping] of (profile.reactive?.analyser_to_params ?? []).entries()) {
    if (!mapping.clamp || mapping.clamp[0] <= mapping.clamp[1]) continue
    issues.push({
      severity: 'error',
      code: 'REACTIVE_CLAMP_REVERSED',
      message: `Reactive clamp for "${mapping.target}" has its minimum above its maximum`,
      location: `reactive.analyser_to_params[${index}].clamp`,
      ...where,
    })
  }
  return issues
}

/** Checks what the content declares against the probe registry and the known names. */
export function checkDeclarations(loaded: LoadedContracts, lookups: Lookups): ContractIssue[] {
  return [
    ...loaded.references
      .filter((ref) => ref.value !== undefined)
      .map((ref) => valueIssue(ref, lookups))
      .filter((issue) => issue !== null),
    ...loaded.profiles.flatMap((profile) => profileIssues(profile, lookups)),
    ...loaded.mappingClamps.flatMap(({ clamps, ...where }) => clampKeyIssues(clamps, where)),
  ]
}
