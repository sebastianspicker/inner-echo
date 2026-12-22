import { lazy, Suspense, useState, type ComponentProps, type ReactNode } from 'react'
import { ErrorBoundary } from '../../ErrorBoundary'

const EvidenceDrawer = lazy(() =>
  import('./EvidenceDrawer').then((module) => ({ default: module.EvidenceDrawer })),
)

type EvidenceLayerProps = ComponentProps<typeof EvidenceDrawer> & { loading: ReactNode }

/** Loads the drawer on demand; a failed download costs the drawer, not the running session. */
export function EvidenceLayer({ loading, ...drawer }: EvidenceLayerProps) {
  const [opener] = useState(() => document.activeElement)
  const close = () => {
    if (opener instanceof HTMLElement) opener.focus()
    drawer.onClose()
  }
  const unavailable = (
    <div className="ie-callout ie-callout--error ie-callout--floating" role="alert">
      <div className="ie-calloutTitle">Evidence unavailable</div>
      <div className="ie-calloutBody">
        The evidence notes could not be loaded. Check the connection and reload the page.{' '}
        <button type="button" className="ie-inlineAction" onClick={close}>
          Close
        </button>
      </div>
    </div>
  )
  return (
    <ErrorBoundary fallback={unavailable}>
      <Suspense fallback={loading}>
        <EvidenceDrawer {...drawer} />
      </Suspense>
    </ErrorBoundary>
  )
}
