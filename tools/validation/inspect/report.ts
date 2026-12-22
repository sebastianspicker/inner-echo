import type { InspectHarnessReport, InspectIssue, ProfileInspectResult } from './types'

/** A profile has two video scenarios, told apart by Reduced Motion, and one audio scenario. */
function scenarioKey(issue: InspectIssue): string | null {
  // A profile that did not load has no scenarios.
  if (!issue.profileId) return null
  const part = issue.code.startsWith('AUDIO_') ? 'audio' : String(issue.details?.reducedMotion)
  return `${issue.profileId}:${part}`
}

function buildSummary(
  profiles: ProfileInspectResult[],
  warnings: InspectIssue[],
  errors: InspectIssue[],
): InspectHarnessReport['summary'] {
  const scenarios = profiles.length * 3
  const failedScenarios = new Set(errors.map(scenarioKey).filter((key) => key !== null)).size
  return {
    profiles: profiles.length,
    scenarios,
    ok: Math.max(0, scenarios - failedScenarios),
    warnings: warnings.length,
    errors: errors.length,
  }
}

export function buildInspectReport(
  profiles: ProfileInspectResult[],
  issues: InspectIssue[],
): InspectHarnessReport {
  const warnings = issues.filter((issue) => issue.severity === 'warning')
  const errors = issues.filter((issue) => issue.severity === 'error')
  return {
    generatedAt: new Date().toISOString(),
    environment: { node: process.version, platform: process.platform, arch: process.arch },
    summary: buildSummary(profiles, warnings, errors),
    profiles,
    warnings,
    errors,
  }
}
