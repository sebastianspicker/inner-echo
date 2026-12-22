import { useCallback, useState } from 'react'

import type { EvidenceDocPath } from '../../content/evidence'
import { EvidenceLayer } from '../experience/evidence/EvidenceLayer'
import { WelcomeStep } from './WelcomeStep'

interface WelcomeEntryProps {
  onContinue: () => void
}

function EvidenceLoading() {
  return (
    <p className="welcome-step__note" role="status" aria-live="polite">
      Loading evidence…
    </p>
  )
}

export function WelcomeEntry({ onContinue }: WelcomeEntryProps) {
  const [evidenceDocPath, setEvidenceDocPath] = useState<EvidenceDocPath>(
    'docs/references/README.md',
  )
  const [evidenceOpen, setEvidenceOpen] = useState(false)
  const openEvidence = useCallback((docPath: EvidenceDocPath) => {
    setEvidenceDocPath(docPath)
    setEvidenceOpen(true)
  }, [])

  return (
    <>
      <WelcomeStep onContinue={onContinue} onOpenEvidence={openEvidence} />
      {evidenceOpen && (
        <EvidenceLayer
          loading={<EvidenceLoading />}
          docPath={evidenceDocPath}
          onNavigate={setEvidenceDocPath}
          onClose={() => setEvidenceOpen(false)}
        />
      )}
    </>
  )
}
