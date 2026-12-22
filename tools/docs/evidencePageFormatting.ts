import type { MotifClaim, MotifClaimLabel } from '../contracts/motifs/claims'

export type EvidenceStrength = 'high' | 'medium' | 'low' | 'hypothesis' | string

export type ExperienceDimensionDef = {
  id: string
  label: string
  description: string
  safety?: string[]
  evidence_strength?: EvidenceStrength
  rationale_doc?: string
  motif_summary?: { video_nodes?: string[]; audio_nodes?: string[] }
}

export type EvidenceMatrixRow = {
  dimensionId: string
  corpusLink?: string
}

export type ScientificSource = {
  /** Full citation line as present in the corpus (usually includes a doi.org link). */
  citation: string
  doi: string
  doiUrl: string
  /** Which corpus file it came from. */
  corpusPath: string
  /** Dimension section that contributed this source. */
  dimensionId: string
}

export function strengthLabel(s?: string) {
  const labels: Record<string, string> = {
    high: 'High',
    medium: 'Medium',
    low: 'Low',
    hypothesis: 'Hypothesis (evidence gap)',
  }
  const fallback = String(s || 'Unrated')
  return labels[fallback.toLowerCase()] || fallback
}

export function nodeTechnicalSummary(node: string) {
  const n = node.toLowerCase()
  // Keep this strictly technical (what it does), not psychological claims.
  const map: Record<string, string> = {
    grain: 'Adds fine midtone-weighted grain that re-seeds at a bounded rate (clamped).',
    gaze_tunnel:
      'Keeps the centre clear and crisp while the periphery softens, dims and loses colour (static).',
    somatic_pulse:
      'Slow breath-like wave plus sparse rise-crest-release surges: bounded brightening, pull-in and peripheral narrowing.',
    salience_competition:
      'An attention spot stays sharp and lifted while the rest softens; the spot holds, then moves with eased transitions.',
    glass_veil:
      'Pale, low-contrast veil with slow large-scale ripple, a small colour fringe and a short persistence ghost (bounded).',
    vignette: 'Darkens edges to narrow the frame (static or gently modulated).',
    edge_sharpen: 'Unsharp-mask detail gain up to 2.2x (non-flickering).',
    chroma_aberration: 'Minor RGB channel offset near edges (very low).',
    temporal_smear:
      'Faint afterimage with a bounded, frame-rate-independent persistence time (feedback clamped).',
    color_grade: 'Adjusts saturation/contrast/tonal balance (clamped).',
    haze: 'Pale fog veil whose density drifts very slowly at large scale (clamped).',
    soft_blur: '13-tap disc blur up to about 1.4% of the frame height (clamped).',
    pulse: 'Slow, bounded envelope modulation (no strobe).',
    interference:
      'Slowly drifting soft bands and faint line static with sparse eased micro-bursts (clamped; no strobe).',
    focus_jitter: 'Small, smoothed focal instability (bounded).',
    feedback_loop:
      'Short afterimage whose persistence lengthens on a slow cycle so the image resurfaces (bounded; reduced-motion disables).',
    grid_hint: 'Subtle grid overlay hint (very low contrast).',

    compressor_limiter: 'Reduces peaks and smooths dynamics (safety-first).',
    lowpass:
      'Attenuates high frequencies above cutoff, with an optional slow bounded sweep (clamped).',
    highpass: 'Attenuates low frequencies below cutoff (clamped).',
    tremolo: 'Slow amplitude modulation (rate/depth clamped).',
    delay: 'Short echo with low feedback/mix (clamped).',
    flutter: 'Low-depth pitch/phase wobble (clamped).',
    reverb: 'Adds gentle space/decay (clamped).',
    noise_bed: 'Adds quiet broadband noise floor (clamped).',
    pulse_tone: 'Adds a soft tone pulse (level clamped).',
  }
  return map[n] ?? 'Implementation node (see runtime source).'
}

function claimLabelTitle(label: MotifClaimLabel) {
  if (label === 'supported') return 'Supported'
  if (label === 'mixed') return 'Mixed'
  if (label === 'artistic') return 'Artistic'
  return 'Hypothesis'
}

export function motifIndexPage(motifs: string[]) {
  const items = motifs
    .slice()
    .sort((a, b) => a.localeCompare(b))
    .map((m) => `- [\`${m}\`](./${m}.md): ${nodeTechnicalSummary(m)}`)
    .join('\n')

  return `# Motif / node index

This index lists audiovisual motifs (video and audio nodes) with links to their evidence pages.

It is generated from the motifs referenced by the dimensions in
\`src/content/experience/experience-dimensions.json\` and by the collections in
\`src/content/experience/profiles/\`. Existing motif pages are kept. Read the source data and the
in-repository evidence corpus; don't treat this index as an independent research document.

> A specific node is an artistic, engineering implementation of a metaphor. The evidence in this
> project mostly supports experience dimensions and reported phenomena, so read node-level claims
> cautiously.

## Motifs

${items}
`
}

function motifDimensionCorpusPart(
  dimensionId: string,
  matrixByDim: Map<string, EvidenceMatrixRow>,
) {
  const corpus = matrixByDim.get(dimensionId)?.corpusLink
  return corpus ? `: corpus: \`${corpus}\`` : ''
}

function motifClaimSourcesPart(claim: MotifClaim | undefined) {
  const sources = claim?.sources ?? []
  return sources.length
    ? `: claim sources: ${sources.map((source) => `\`${source}\``).join(', ')}`
    : ''
}

function motifDimensionLine(
  motif: string,
  dimension: { id: string; label: string; strength: string; doc: string },
  matrixByDim: Map<string, EvidenceMatrixRow>,
  claimsByKey: Map<string, MotifClaim>,
) {
  const claim = claimsByKey.get(`${dimension.id}|${motif}`)
  // Same override as dimClaimLabel: a hypothesis-strength dimension cannot carry a stronger claim.
  const hypothesis = dimension.strength === strengthLabel('hypothesis')
  const claimTitle = claimLabelTitle(hypothesis ? 'hypothesis' : (claim?.label ?? 'artistic'))
  const corpusPart = motifDimensionCorpusPart(dimension.id, matrixByDim)
  const claimSourcesPart = motifClaimSourcesPart(claim)
  return `- ${dimension.label} (\`${dimension.id}\`): Evidence (dimension): ${dimension.strength}: Claim: ${claimTitle}: \`${dimension.doc}\`${corpusPart}${claimSourcesPart}`
}

function motifDimensionList(
  motif: string,
  dimensions: Array<{ id: string; label: string; strength: string; doc: string }>,
  matrixByDim: Map<string, EvidenceMatrixRow>,
  claimsByKey: Map<string, MotifClaim>,
) {
  return dimensions
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((dimension) => motifDimensionLine(motif, dimension, matrixByDim, claimsByKey))
    .join('\n')
}

function motifConditionList(conditions: Array<{ id: string; label: string; doc: string }>) {
  return conditions
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((condition) => `- ${condition.label} (\`${condition.id}\`): \`${condition.doc}\``)
    .join('\n')
}

function motifScientificSources(
  dimensions: Array<{ id: string }>,
  sourcesByDim: Map<string, ScientificSource[]>,
) {
  const sources: ScientificSource[] = []
  const seen = new Set<string>()
  for (const dimension of dimensions) {
    for (const source of sourcesByDim.get(dimension.id) ?? []) {
      if (seen.has(source.doi)) continue
      seen.add(source.doi)
      sources.push(source)
    }
  }
  return sources.sort((a, b) => a.doi.localeCompare(b.doi))
}

function motifScientificSourcesMarkdown(sources: ScientificSource[]) {
  if (sources.length === 0) {
    return 'No DOI sources were extracted for the dimensions currently using this motif.'
  }
  return sources
    .map(
      (source) =>
        `- ${source.citation}\n  DOI: ${source.doiUrl} (\`${source.doi}\`): from \`${source.corpusPath}\``,
    )
    .join('\n')
}

function motifPageIntroduction(motif: string) {
  return `# \`${motif}\`: motif evidence

> Generated reference: this page summarizes the current composer mapping and the in-repository
> corpus. It is not an independent research document.

> Non-diagnostic framing: this page documents how an audiovisual motif is used as a design metaphor.
> It does not diagnose anything and does not claim clinical equivalence.

## Technical summary

${nodeTechnicalSummary(motif)}

## Evidence and implementation

- In this project, "evidence-backed" means reported phenomena in the evidence corpus. See the dimension pages and the matrix.
- This node is an artistic and engineering implementation that represents those phenomena metaphorically.
- The default claim level is Artistic. Phenomenon evidence does not validate this effect or its numerical settings.

## Where this motif is used

### Used by dimensions

`
}

function motifPageConclusion(condList: string, sourcesMd: string) {
  return `

### Used by condition presets

${condList || 'Not currently referenced by any condition preset.'}

## Scientific sources (peer-reviewed, from the in-repo corpus)

These sources come from evidence-corpus sections for the dimensions that currently use this motif.

> These papers support the phenomena the dimensions describe. They do not claim that this specific
> node is a biomarker or uniquely correct.

${sourcesMd}

## Safety notes (implementation constraints)

- Keep outputs bounded: no strobe, no harsh audio spikes, no runaway feedback.
- Respect Safe Mode and Reduced Motion (disable or reduce temporal nodes).
- Keep “Stop Everything” available and the motif user-controlled.

## Sources (in-repo)

- \`docs/references/EVIDENCE_MATRIX.md\`
- \`docs/references/MAPPING_SUMMARY.md\`
- \`docs/references/research/initial-dimensions.md\`
- \`docs/references/research/remaining-dimensions.md\`
`
}

export function motifPage(
  motif: string,
  usedByDims: Array<{ id: string; label: string; strength: string; doc: string }>,
  usedByConditions: Array<{ id: string; label: string; doc: string }>,
  matrixByDim: Map<string, EvidenceMatrixRow>,
  claimsByKey: Map<string, MotifClaim>,
  sourcesByDim: Map<string, ScientificSource[]>,
) {
  const dimsList = motifDimensionList(motif, usedByDims, matrixByDim, claimsByKey)
  const condList = motifConditionList(usedByConditions)
  const sourcesMd = motifScientificSourcesMarkdown(motifScientificSources(usedByDims, sourcesByDim))

  return `${motifPageIntroduction(motif)}${dimsList || 'Not currently referenced by any dimension.'}${motifPageConclusion(condList, sourcesMd)}`
}

function dimensionNodes(nodes: string[]) {
  return nodes.length ? nodes.map((node) => `\`${node}\``).join(', ') : 'none'
}

function dimMotifRow(
  dim: ExperienceDimensionDef,
  motif: { node: string },
  rationale: string,
  claimsByKey: Map<string, MotifClaim>,
) {
  const curated = claimsByKey.get(`${dim.id}|${motif.node}`)
  return `| \`${motif.node}\` | ${nodeTechnicalSummary(motif.node)} | ${claimLabelTitle(dimClaimLabel(dim, curated))} | ${strengthLabel(dim.evidence_strength)} | ${dimMotifSources(rationale, motif.node, curated)} |`
}

function dimClaimLabel(dim: ExperienceDimensionDef, claim: MotifClaim | undefined) {
  const evidenceStrength = dim.evidence_strength ?? ''
  if (evidenceStrength.toLowerCase() === 'hypothesis') return 'hypothesis'
  return claim?.label ?? 'artistic'
}

function dimMotifSources(rationale: string, motif: string, claim: MotifClaim | undefined) {
  const sources = [
    `\`${rationale}\``,
    '`docs/references/EVIDENCE_MATRIX.md`',
    `\`docs/references/motifs/${motif}.md\``,
  ]
  const claimSources = claim?.sources?.map((source) => `\`${source}\``).join(', ')
  if (claimSources) sources.push(claimSources)
  return sources.join(', ')
}

function dimMotifRows(
  dim: ExperienceDimensionDef,
  motifs: Array<{ node: string }>,
  rationale: string,
  claimsByKey: Map<string, MotifClaim>,
) {
  if (motifs.length === 0) return '| none | n/a | n/a | n/a | n/a |'
  return motifs.map((motif) => dimMotifRow(dim, motif, rationale, claimsByKey)).join('\n')
}

function dimPageIntroduction(
  dim: ExperienceDimensionDef,
  strength: string,
  video: string[],
  audio: string[],
) {
  return `# ${dim.label}

> Generated reference: this page summarizes the current dimension definition, mapping, and
> in-repository corpus. It is not an independent research document.

> Non-diagnostic framing: this page supports design rationale for audiovisual metaphors. It does not
> diagnose or simulate a disorder.

## Summary

- Dimension: \`${dim.id}\`
- Repository definition: ${dim.description}
- Evidence strength: ${strength}

## What the product maps (default motifs)

These are the conservative default-enabled motifs the composer uses when this dimension is selected:

- Video nodes: ${dimensionNodes(video)}
- Audio nodes: ${dimensionNodes(audio)}

## Motif-by-motif traceability

Each row gives a short technical summary of the implementation, a claim label (Supported, Mixed,
Hypothesis, or Artistic), and in-repository sources you can check.

| Motif (node) | What the implementation does | Mapping claim | Experience evidence | Sources |
|---|---|---|---|---|
`
}

function dimPageConclusion(safety: string[], rationale: string) {
  const safetyNotes = safety.length
    ? safety.map((note) => `- ${note}`).join('\n')
    : '- Keep modulation smooth, bounded, and user-controlled.'
  return `

## Evidence links (in-repo)

- [Interpretation boundaries and reviewed sources](../research/experience-interpretation.md)
- Matrix row: \`docs/references/EVIDENCE_MATRIX.md\`
- Current mapping: \`docs/references/MAPPING_SUMMARY.md\`
- Long-form corpus:
  - \`docs/references/research/initial-dimensions.md\`
  - \`docs/references/research/remaining-dimensions.md\`

> This page deliberately adds no new external citations beyond the in-repo corpus. Bibliographies live in the research notes above.

## Safety notes (must stay true in the product)

${safetyNotes}

## Claim labeling

- Artistic: the effect and its parameters are design choices, not clinically validated representations.
- Experience evidence: describes the reported phenomenon only; it does not rate the likelihood that a person sees or hears this effect.
- Supported or Mixed mapping labels require evidence about the mapping itself; phenomenon evidence alone is insufficient.
- Hypothesis: evidence gap; keep conservative and off by default.

## Rationale doc path (self-reference)

- \`${rationale}\`
`
}

export function dimPage(dim: ExperienceDimensionDef, claimsByKey: Map<string, MotifClaim>) {
  const values = dimPageValues(dim)
  return `${dimPageIntroduction(dim, values.strength, values.video, values.audio)}${dimMotifRows(dim, values.motifs, values.rationale, claimsByKey)}${dimPageConclusion(values.safety, values.rationale)}`
}

function dimPageValues(dim: ExperienceDimensionDef) {
  const video = dim.motif_summary?.video_nodes ?? []
  const audio = dim.motif_summary?.audio_nodes ?? []
  const motifs = dimMotifs(video, audio)
  return { ...dimPageBasics(dim), audio, motifs, video }
}

function dimPageBasics(dim: ExperienceDimensionDef) {
  const strength = strengthLabel(dim.evidence_strength)
  const safety = dim.safety ?? []
  const rationale = dim.rationale_doc ?? `docs/references/dimensions/${dim.id}.md`
  return { rationale, safety, strength }
}

function dimMotifs(video: string[], audio: string[]) {
  return [
    ...video.map((v) => ({ kind: 'video', node: v })),
    ...audio.map((a) => ({ kind: 'audio', node: a })),
  ]
}
