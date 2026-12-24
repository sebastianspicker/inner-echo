import { useState } from 'react'
import { logger } from '../../platform/logger'
import type { EvidenceDocPath } from '../../content/evidence'
import lockupUrl from '../../../assets/brand/inner-echo-lockup.svg'
import alteredPictureUrl from '../../../assets/screens/picture-dpdr.webp'
import plainPictureUrl from '../../../assets/screens/picture-plain.webp'
import { cssVariable, SeamSlider } from '../experience/ui/SeamSlider'
import './WelcomeStep.css'

export const WELCOME_ACKNOWLEDGEMENT_KEY = 'inner-echo-welcome-acknowledged-v2'
export const LEGACY_WELCOME_ACKNOWLEDGEMENT_KEY = 'inner-echo-onboarding-accepted'

export function getWelcomeAcknowledged(): boolean {
  try {
    return localStorage.getItem(WELCOME_ACKNOWLEDGEMENT_KEY) === 'true'
  } catch {
    return false
  }
}

export function setWelcomeAcknowledged(): void {
  try {
    localStorage.setItem(WELCOME_ACKNOWLEDGEMENT_KEY, 'true')
    localStorage.removeItem(LEGACY_WELCOME_ACKNOWLEDGEMENT_KEY)
  } catch (err) {
    logger.warn('setWelcomeAcknowledged failed', err)
  }
}

interface WelcomeStepProps {
  onContinue: () => void
  onOpenEvidence: (docPath: EvidenceDocPath) => void
}

/** A real render from the app, split by the seam: what the live view does, on a photograph. */
function WelcomePicture() {
  const [seam, setSeam] = useState(0.5)
  return (
    <div className="ie-surround">
      <figure className="ie-plate">
        <div className="ie-picture" style={cssVariable('--seam', seam)}>
          <img
            src={plainPictureUrl}
            width={1280}
            height={800}
            alt="A narrow stone alley opening onto the sea."
          />
          <img
            className="ie-altered"
            src={alteredPictureUrl}
            width={1280}
            height={800}
            alt="The same alley with the effects: a pale veil, drained colour, and walls that bend slightly."
          />
          <span className="ie-seamLine" />
        </div>
        <SeamSlider
          id="welcome-seam"
          label="Compare with the plain photograph"
          value={seam}
          onChange={setSeam}
        />
        <figcaption className="ie-caption">
          <p className="ie-gloss">Depersonalization / derealization experiences</p>
          <p className="ie-caption__note">
            Left of the line, a photograph. Right of it, the same photograph with this collection at
            100% intensity, Safe Mode on. An interpretation, not a reproduction.
          </p>
        </figcaption>
      </figure>
    </div>
  )
}

function WelcomeCommitments() {
  return (
    <section className="ie-commitments" aria-labelledby="welcome-commitments">
      <h2 id="welcome-commitments" className="ie-sectionHead">
        Before you continue
      </h2>
      <ol className="ie-notes">
        <li>
          <h3>Media stays here</h3>
          <p>
            Camera and microphone are processed in this browser only. Nothing is recorded, uploaded,
            or sent anywhere.
          </p>
        </li>
        <li>
          <h3>You stay in control</h3>
          <p>
            Continuing does not request camera, microphone, or audio access. Each starts only when
            you ask, and Stop Everything releases all active media at once.
          </p>
        </li>
        <li>
          <h3>Interpretations, not reproductions</h3>
          <p>
            Sources describe experiences. The images and sounds are artistic interpretations of
            them, not validated reproductions.
          </p>
        </li>
      </ol>
    </section>
  )
}

export function WelcomeStep({ onContinue, onOpenEvidence }: WelcomeStepProps) {
  const handleContinue = (): void => {
    setWelcomeAcknowledged()
    onContinue()
  }

  return (
    <main aria-labelledby="welcome-title">
      <header className="ie-masthead">
        <img className="ie-lockup" src={lockupUrl} alt="Inner Echo" />
      </header>

      <div className="ie-view">
        <WelcomePicture />
        <div className="ie-words">
          <h1 id="welcome-title" className="ie-display">
            A camera mirror for talking about inner experience
          </h1>
          <p className="ie-titlePage__lede">
            A gentle audiovisual metaphor over your own camera, in this browser. A way to talk, not
            a diagnosis.
          </p>
          <div className="ie-titlePage__actions">
            <button type="button" className="ie-btn ie-btn--primary" onClick={handleContinue}>
              Continue to setup
            </button>
            <button
              type="button"
              className="ie-btn"
              onClick={() => onOpenEvidence('docs/references/README.md')}
              aria-label="Read the evidence notes (Method and Evidence)"
            >
              Read the evidence notes
            </button>
          </div>
        </div>
      </div>

      <WelcomeCommitments />
    </main>
  )
}
