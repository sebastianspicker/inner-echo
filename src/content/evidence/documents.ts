export type EvidenceDocPath = `docs/${string}.md`

// Bundle the maintained evidence documents for same-origin, offline navigation.
const EVIDENCE_DOC_MODULES = import.meta.glob<string>(
  ['../../../docs/references/**/*.md', '../../../docs/SAFETY.md'],
  { query: '?raw', import: 'default' },
)

function toKey(docPath: EvidenceDocPath): string {
  return `../../../${docPath}`
}

/** Resolves to null for a document that is not bundled and rejects when its download fails. */
export async function loadEvidenceDoc(docPath: EvidenceDocPath): Promise<string | null> {
  const key = toKey(docPath)
  const loader = (EVIDENCE_DOC_MODULES as Record<string, (() => Promise<string>) | undefined>)[key]
  return loader ? loader() : null
}

export function listEvidenceDocPaths(): EvidenceDocPath[] {
  const out: EvidenceDocPath[] = []
  for (const k of Object.keys(EVIDENCE_DOC_MODULES)) {
    const idx = k.indexOf('../../../docs/')
    if (idx < 0) continue
    const p = k.slice('../../../'.length) as EvidenceDocPath
    out.push(p)
  }
  out.sort((a, b) => a.localeCompare(b))
  return out
}
