import { clampIntensity } from '../../../src/domain/experience/safety'
import type { Profile } from '../../../src/domain/experience/schema'
import { IMPLEMENTED_VIDEO_NODES, VIDEO_NODE_IDS } from '../../../src/runtime/capabilities'
import { buildVideoNodes } from '../../../src/runtime/visual/graph'
import type {
  ContractIssue,
  ContractNodeDefinition,
  LoadedProfileContract,
  PolicyCheckResult,
} from '../probes/types'
import { asNumber, outOfRangeHigh } from './range'

// Written out on purpose: a list taken from the runtime policy would agree with its mistakes.
const MOTION_NODE_TYPES = [
  'temporal_smear',
  'feedback_loop',
  'pulse',
  'focus_jitter',
  'somatic_pulse',
  'intrusion_burst',
  'salience_competition',
  'glass_veil',
]

/** Without a disable list of its own, so no profile list can cover for the runtime policy. */
const EVERY_VIDEO_NODE: LoadedProfileContract = {
  profileId: 'every-video-node',
  sourceFile: 'tools/contracts/checks/policy.ts',
  profile: {
    safety: {},
    video_stack: VIDEO_NODE_IDS.map((node) => ({ node })),
  } as unknown as Profile,
}

function hasControl(profile: LoadedProfileContract['profile'], names: readonly string[]) {
  return (profile.ui?.controls ?? []).some((control) => {
    const id = String(control.id ?? '').toLowerCase()
    const target = String(control.target ?? '').toLowerCase()
    return names.includes(id) || names.includes(target)
  })
}

function appendControlChecks(
  profileContract: LoadedProfileContract,
  issues: ContractIssue[],
  checks: PolicyCheckResult[],
) {
  const { profile, profileId, sourceFile } = profileContract
  if (!hasControl(profile, ['safe_mode', 'safemode'])) {
    issues.push({
      severity: 'error',
      code: 'SAFE_MODE_CONTROL_MISSING',
      message: `Profile "${profileId}" does not expose a Safe Mode control`,
      profileId,
      sourceFile,
    })
    checks.push({
      profileId,
      policy: 'safe_mode',
      status: 'error',
      message: 'Safe Mode control missing in UI controls',
    })
  }
  if (!hasControl(profile, ['reduced_motion', 'reducedmotion'])) {
    issues.push({
      severity: 'warning',
      code: 'REDUCED_MOTION_CONTROL_MISSING',
      message: `Profile "${profileId}" does not expose a Reduced Motion control`,
      profileId,
      sourceFile,
    })
    checks.push({
      profileId,
      policy: 'reduced_motion',
      status: 'warning',
      message: 'Reduced Motion control missing in UI controls',
    })
  }
}

function appendIntensityCheck(
  profileContract: LoadedProfileContract,
  issues: ContractIssue[],
  checks: PolicyCheckResult[],
) {
  const { profile, profileId, sourceFile } = profileContract
  const safeIntensity = clampIntensity(profile, 1, true)
  const normalIntensity = clampIntensity(profile, 1, false)
  const maxIntensityClamp = asNumber(profile.safety.safe_mode_clamps.max_intensity)
  const ok =
    maxIntensityClamp != null &&
    maxIntensityClamp >= 0 &&
    maxIntensityClamp <= 1 &&
    safeIntensity <= normalIntensity + 1e-6 &&
    safeIntensity <= maxIntensityClamp + 1e-6
  checks.push({
    profileId,
    policy: 'safe_mode',
    status: ok ? 'ok' : 'error',
    message: ok
      ? 'Safe Mode intensity ceiling is enforced'
      : 'safe_mode_clamps.max_intensity must be a number in 0..1 that Safe Mode applies',
    param: 'max_intensity',
  })
  if (!ok)
    issues.push({
      severity: 'error',
      code: 'SAFE_MODE_INTENSITY_MISMATCH',
      message: `Safe mode intensity clamp mismatch in profile "${profileId}"`,
      profileId,
      sourceFile,
    })
}

function appendReducedMotionCheck(
  profileContract: LoadedProfileContract,
  issues: ContractIssue[],
  checks: PolicyCheckResult[],
) {
  const { profile, profileId, sourceFile } = profileContract
  const disabled = profile.safety.reduced_motion_policy?.disable_nodes ?? []
  const forbidden = new Set([...MOTION_NODE_TYPES, ...disabled.map((node) => node.toLowerCase())])
  const moving = buildVideoNodes(profile, {
    reducedMotion: true,
    supportedNodeIds: IMPLEMENTED_VIDEO_NODES,
  })
    .map((node) => ({ name: node.nodeName ?? 'unnamed', node }))
    .filter(({ name, node }) => forbidden.has(name) || node.needsPreviousFrame === true)
    .map(({ name }) => name)
  const ok = moving.length === 0
  checks.push({
    profileId,
    policy: 'reduced_motion',
    status: ok ? 'ok' : 'error',
    message: ok
      ? 'Reduced Motion disables expected nodes'
      : `Reduced Motion still builds: ${moving.join(', ')}`,
  })
  if (!ok)
    issues.push({
      severity: 'error',
      code: 'REDUCED_MOTION_DISABLE_MISMATCH',
      message: `Reduced Motion did not disable nodes as expected in profile "${profileId}"`,
      profileId,
      sourceFile,
    })
}

function appendVideoClampCheck(
  profileContract: LoadedProfileContract,
  nodeDef: ContractNodeDefinition,
  param: string,
  issues: ContractIssue[],
  checks: PolicyCheckResult[],
) {
  const meta = nodeDef.params[param]
  if (!meta?.safeModeClampKey) return
  const clampKey = meta.safeModeClampKey
  const clampValue = asNumber(profileContract.profile.safety.safe_mode_clamps[clampKey])
  if (clampValue == null) return
  const harness = nodeDef.createHarness()
  let observed: number | null = null
  try {
    harness.applyParam(param, outOfRangeHigh(clampValue), {
      intensity: 1,
      safeMode: true,
      safetyContext: {
        global: { [clampKey]: outOfRangeHigh(clampValue) },
        safeMode: { [clampKey]: clampValue },
      },
    })
    observed = asNumber(meta.readEffective(harness))
  } finally {
    harness.dispose()
  }
  if (observed == null) return
  const ok = observed <= clampValue + (meta.epsilon ?? 1e-6)
  checks.push({
    profileId: profileContract.profileId,
    policy: 'safe_mode',
    status: ok ? 'ok' : 'error',
    node: nodeDef.node,
    param,
    message: ok
      ? `Safe Mode clamp "${clampKey}" is enforced`
      : `Safe Mode clamp "${clampKey}" not enforced (observed ${observed}, clamp ${clampValue})`,
  })
  if (!ok)
    issues.push({
      severity: 'error',
      code: 'SAFE_MODE_PARAM_CLAMP_MISMATCH',
      message: `Safe mode clamp mismatch for ${nodeDef.node}.${param} in "${profileContract.profileId}"`,
      profileId: profileContract.profileId,
      sourceFile: profileContract.sourceFile,
      kind: 'video',
      node: nodeDef.node,
      param,
      details: { clampKey, clampValue, observed },
    })
}

function appendVideoClampChecks(
  profileContract: LoadedProfileContract,
  videoLookup: Map<string, ContractNodeDefinition>,
  issues: ContractIssue[],
  checks: PolicyCheckResult[],
) {
  for (const definition of profileContract.profile.video_stack) {
    const nodeDef = videoLookup.get(String(definition.node).toLowerCase())
    if (!nodeDef) continue
    for (const param of Object.keys(definition.params ?? {}))
      appendVideoClampCheck(profileContract, nodeDef, param, issues, checks)
  }
}

function appendAudioClampCheck(
  profileContract: LoadedProfileContract,
  nodeDef: ContractNodeDefinition,
  param: string,
  value: unknown,
  issues: ContractIssue[],
  checks: PolicyCheckResult[],
) {
  const meta = nodeDef.params[param]
  if (!meta?.safeModeClampKey) return
  const values = audioClampValues(profileContract, meta.safeModeClampKey, value)
  if (!values) return
  const { clampValue, numericValue } = values
  const ok = numericValue <= clampValue + (meta.epsilon ?? 1e-6)
  checks.push({
    profileId: profileContract.profileId,
    policy: 'safe_mode',
    status: ok ? 'ok' : 'error',
    node: nodeDef.node,
    param,
    message: ok
      ? `Audio param respects safe clamp "${meta.safeModeClampKey}"`
      : `Audio param exceeds safe clamp "${meta.safeModeClampKey}" (${numericValue} > ${clampValue})`,
  })
  if (!ok)
    issues.push({
      severity: 'error',
      code: 'SAFE_MODE_AUDIO_CLAMP_MISMATCH',
      message: `Audio safe clamp mismatch for ${nodeDef.node}.${param} in "${profileContract.profileId}"`,
      profileId: profileContract.profileId,
      sourceFile: profileContract.sourceFile,
      kind: 'audio',
      node: nodeDef.node,
      param,
      details: { clampKey: meta.safeModeClampKey, clampValue, value: numericValue },
    })
}

function audioClampValues(
  profileContract: LoadedProfileContract,
  clampKey: string,
  value: unknown,
) {
  const clampValue = asNumber(profileContract.profile.safety.safe_mode_clamps[clampKey])
  const numericValue = asNumber(value)
  return clampValue == null || numericValue == null ? null : { clampValue, numericValue }
}

function appendAudioClampChecks(
  profileContract: LoadedProfileContract,
  audioLookup: Map<string, ContractNodeDefinition>,
  issues: ContractIssue[],
  checks: PolicyCheckResult[],
) {
  for (const definition of profileContract.profile.audio_stack?.chain ?? []) {
    const nodeDef = audioLookup.get(String(definition.node).toLowerCase())
    if (!nodeDef) continue
    for (const [param, value] of Object.entries(definition.params ?? {}))
      appendAudioClampCheck(profileContract, nodeDef, param, value, issues, checks)
  }
}

export function evaluatePolicyChecks(
  profiles: LoadedProfileContract[],
  videoLookup: Map<string, ContractNodeDefinition>,
  audioLookup: Map<string, ContractNodeDefinition>,
  issues: ContractIssue[],
) {
  const checks: PolicyCheckResult[] = []
  appendReducedMotionCheck(EVERY_VIDEO_NODE, issues, checks)
  for (const profileContract of profiles) {
    appendControlChecks(profileContract, issues, checks)
    appendIntensityCheck(profileContract, issues, checks)
    appendReducedMotionCheck(profileContract, issues, checks)
    appendVideoClampChecks(profileContract, videoLookup, issues, checks)
    appendAudioClampChecks(profileContract, audioLookup, issues, checks)
  }
  return checks
}
