import { useEffect, useRef, useState } from 'react'
import {
  loadEvidenceDoc,
  renderEvidenceMarkdown,
  type EvidenceDocPath,
} from '../../../content/evidence'
import { errorName, logger } from '../../../platform/logger'
import { useAsyncEffect, type AsyncEffectContext } from '../profile/useAsyncEffect'

type EvidenceDocumentState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; fragment: DocumentFragment }

async function loadEvidenceState(
  ctx: AsyncEffectContext,
  docPath: EvidenceDocPath,
  setState: (state: EvidenceDocumentState) => void,
): Promise<void> {
  setState({ status: 'loading' })
  try {
    const markdown = await loadEvidenceDoc(docPath)
    if (ctx.cancelled) return
    if (!markdown) {
      setState({ status: 'error', message: 'This evidence topic could not be found.' })
      return
    }
    const { fragment } = renderEvidenceMarkdown(markdown)
    setState({ status: 'ready', fragment })
  } catch (error) {
    if (ctx.cancelled) return
    logger.error('Failed to load evidence document', docPath, errorName(error))
    setState({ status: 'error', message: 'This evidence topic could not be loaded.' })
  }
}

export function useEvidenceDocument(docPath: EvidenceDocPath) {
  const [state, setState] = useState<EvidenceDocumentState>({ status: 'loading' })
  const [retryToken, setRetryToken] = useState(0)
  const contentRef = useRef<HTMLElement | null>(null)

  useAsyncEffect((ctx) => loadEvidenceState(ctx, docPath, setState), [docPath, retryToken])

  useEffect(() => {
    if (state.status !== 'ready') return
    contentRef.current?.replaceChildren(state.fragment.cloneNode(true))
  }, [state])

  return {
    state,
    contentRef,
    retry: () => setRetryToken((value) => value + 1),
  }
}
