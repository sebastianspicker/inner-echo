import './demo.css'

type DemoPhase = 'welcome' | 'setup' | 'active'

type Profile = {
  id: string
  name: string
}

type DemoState = {
  audioEnabled: boolean
  evidenceOpen: boolean
  feedback: string
  hyperarousal: number
  hypervigilance: number
  intensity: number
  micEnabled: boolean
  phase: DemoPhase
  profile: string
  reducedMotion: boolean
  safeMode: boolean
}

// Profile copy lives in demo/index.html; `npm run conditions:validate` checks it against the catalog.
const profiles: Profile[] = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-profile]'),
  (row) => ({ id: row.dataset.profileId ?? '', name: row.dataset.profile ?? '' }),
)

const initialState = (): DemoState => ({
  audioEnabled: false,
  evidenceOpen: false,
  feedback: '',
  hyperarousal: 65,
  hypervigilance: 35,
  intensity: 50,
  micEnabled: false,
  phase: 'welcome',
  profile: profiles[1].name,
  reducedMotion: false,
  safeMode: true,
})

let state = initialState()

function selectedProfile() {
  return profiles.find((profile) => profile.name === state.profile) ?? profiles[0]
}

function getRequiredElement<T extends Element>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector)
  if (!element) throw new Error(`Demo element is missing: ${selector}`)
  return element
}

function setVisible(selector: string, visible: boolean) {
  getRequiredElement<HTMLElement>(selector).hidden = !visible
}

function updateStatus(selector: string, value: string, active: boolean) {
  const item = getRequiredElement<HTMLElement>(selector)
  getRequiredElement<HTMLElement>('.status-value', item).textContent = value
  getRequiredElement<HTMLElement>('.status-value', item).classList.toggle('is-on', active)
}

function formatWeight(value: number) {
  return (value / 100).toFixed(2)
}

function setReadout(selector: string, value: string) {
  const readout = getRequiredElement<HTMLElement>(selector)
  const text = readout.lastChild
  if (!text) throw new Error(`Demo readout is missing text: ${selector}`)
  text.textContent = value
}

function renderVisibility(active: boolean) {
  const anySimulation = active || state.audioEnabled || state.micEnabled
  setVisible('[data-demo-welcome]', state.phase === 'welcome')
  setVisible('[data-demo-shell]', state.phase !== 'welcome')
  setVisible('[data-action="stop"]', anySimulation)
  setVisible('[data-action="reset"]', state.phase !== 'welcome')
  setVisible('[data-evidence-note]', state.evidenceOpen)
  setVisible('[data-action="start"]', !active)
  setVisible('[data-action="save"]', active)
}

/** A session shows the photograph and, right of the seam, the still of the selected profile. */
function renderPicture(active: boolean, profile: Profile): boolean {
  let isAltered = false
  for (const picture of document.querySelectorAll<HTMLImageElement>('[data-picture]')) {
    const id = picture.dataset.picture
    picture.hidden = !active || (id !== '' && id !== profile.id)
    if (id !== '' && !picture.hidden) isAltered = true
  }
  setVisible('[data-stage-idle]', !active)
  setVisible('[data-seam-line]', isAltered)
  setVisible('[data-seam-control]', isAltered)
  return isAltered
}

/** Says which side of the seam is plain, so the profile name never captions the plain side. */
function renderStageNote(isAltered: boolean) {
  const plain = Number(getRequiredElement<HTMLInputElement>('#demo-seam').value)
  const note = 'A metaphor, not a measurement. An interpretation, not a reproduction.'
  const side =
    plain >= 100
      ? 'Showing only the plain photograph. '
      : 'Left of the line, the plain photograph. '
  getRequiredElement<HTMLElement>('[data-stage-note]').textContent =
    isAltered && plain > 0 ? side + note : note
}

/** The seam and the slider fills are styles set from script; the CSP refuses style attributes. */
function renderSeam(input: HTMLInputElement) {
  const target = document.querySelector<HTMLElement>(`[data-seam-target="${input.id}"]`)
  target?.style.setProperty('--seam', `${input.value}%`)
  input.setAttribute(
    'aria-valuetext',
    `${input.value}% plain, ${100 - Number(input.value)}% with effects`,
  )
}

function feedReadout(active: boolean, isAltered: boolean): string {
  if (!active) return 'Demo preview, no device access'
  return isAltered
    ? 'Simulated feed: a still from the live app at 100% intensity, Safe Mode on'
    : 'Simulated feed: a plain photograph, no effects'
}

function renderStage(active: boolean, profile: Profile) {
  const isAltered = renderPicture(active, profile)
  renderStageNote(isAltered)
  setReadout('[data-feed-readout]', feedReadout(active, isAltered))
  getRequiredElement<HTMLElement>('[data-stage-profile]').textContent = active
    ? profile.name
    : 'Ready to simulate'
  setReadout('[data-stage-truth]', active ? 'Simulation active' : 'Simulated input only')
}

function renderStatuses(active: boolean) {
  updateStatus('[data-status="feed"]', active ? 'Simulated' : 'Idle', active)
  updateStatus(
    '[data-status="audio"]',
    state.audioEnabled ? 'Simulated on' : 'Off',
    state.audioEnabled,
  )
  updateStatus('[data-status="mic"]', state.micEnabled ? 'Simulated on' : 'Off', state.micEnabled)
  updateStatus('[data-status="effects"]', active ? 'Demo active' : 'Standby', active)
}

function renderSimulationButtons() {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-simulation]')) {
    const enabled =
      state[button.dataset.simulation as keyof Pick<DemoState, 'audioEnabled' | 'micEnabled'>]
    // The label names the action, so a pressed state on top would contradict it.
    button.textContent = enabled ? 'Disable' : 'Simulate'
  }

  // As in the app, the microphone needs sound first.
  getRequiredElement<HTMLButtonElement>('[data-simulation="micEnabled"]').disabled =
    !state.audioEnabled
}

function renderControls(profile: Profile, active: boolean) {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-profile]')) {
    button.setAttribute('aria-pressed', String(button.dataset.profile === profile.name))
  }

  for (const input of document.querySelectorAll<HTMLInputElement>('[data-range]')) {
    const value =
      state[
        input.dataset.range as keyof Pick<
          DemoState,
          'hyperarousal' | 'hypervigilance' | 'intensity'
        >
      ]
    input.value = String(value)
    input.style.setProperty('--fill', `${value}%`)
    getRequiredElement<HTMLOutputElement>(`[data-output="${input.dataset.range}"]`).value =
      input.dataset.range === 'intensity' ? `${value}%` : formatWeight(value)
  }

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-switch]')) {
    const checked =
      state[button.dataset.switch as keyof Pick<DemoState, 'safeMode' | 'reducedMotion'>]
    button.setAttribute('aria-checked', String(checked))
  }

  renderSimulationButtons()
  for (const button of document.querySelectorAll('[data-action="evidence"]'))
    button.textContent = state.evidenceOpen ? 'Hide evidence' : 'Evidence'
  getRequiredElement<HTMLElement>('[data-footer-note]').textContent = active
    ? 'Everything shown remains simulated. No device access occurs.'
    : 'Starting the demo changes local interface state only.'

  const feedback = getRequiredElement<HTMLElement>('[data-feedback]')
  // Stays rendered (a live region hidden when its text arrives is not announced) and is written
  // only on change, so unrelated re-renders do not re-announce the last message.
  if (feedback.textContent !== state.feedback) feedback.textContent = state.feedback
}

function render() {
  const active = state.phase === 'active'
  const profile = selectedProfile()
  renderVisibility(active)
  renderStage(active, profile)
  renderStatuses(active)
  renderControls(profile, active)
}

function updateState(next: Partial<DemoState>) {
  state = { ...state, ...next }
  render()
}

function resetDemo(message: string) {
  state = { ...initialState(), phase: 'setup', feedback: message }
  render()
}

const FOCUS_AFTER_ACTION: Record<string, string> = {
  continue: 'start',
  start: 'stop',
  stop: 'start',
  'close-evidence': 'evidence',
}

document.addEventListener('click', (event) => {
  const target = (event.target as Element).closest<HTMLElement>(
    '[data-action], [data-profile], [data-switch], [data-simulation]',
  )
  if (!target) return

  if (target.dataset.profile) {
    const profile = profiles.find((item) => item.name === target.dataset.profile)
    if (profile)
      updateState({
        feedback: `${profile.name} selected for the simulated feed.`,
        profile: profile.name,
      })
    return
  }

  if (target.dataset.switch) {
    const key = target.dataset.switch as keyof Pick<DemoState, 'safeMode' | 'reducedMotion'>
    updateState({ [key]: !state[key] })
    return
  }

  if (target.dataset.simulation) {
    if (target.dataset.simulation === 'micEnabled') updateState({ micEnabled: !state.micEnabled })
    else updateState({ audioEnabled: !state.audioEnabled, micEnabled: false })
    return
  }

  switch (target.dataset.action) {
    case 'continue':
      updateState({ phase: 'setup' })
      break
    case 'start':
      updateState({
        feedback: 'Demo started. The feed and all status readouts are simulated.',
        phase: 'active',
      })
      break
    case 'stop':
      updateState({
        audioEnabled: false,
        feedback: 'Demo stopped. No device was active or accessed.',
        micEnabled: false,
        phase: 'setup',
      })
      break
    case 'reset':
      resetDemo('Demo reset. No device was active or accessed.')
      break
    case 'evidence':
      updateState({ evidenceOpen: !state.evidenceOpen })
      break
    case 'close-evidence':
      updateState({ evidenceOpen: false })
      break
    case 'share':
      updateState({
        feedback: 'The live app copies a link to your setup here. Nothing was copied or sent.',
      })
      break
    case 'save':
      updateState({ feedback: `Mock setup saved: ${selectedProfile().name}. No data was stored.` })
      break
  }
  // These buttons hide themselves; hand keyboard focus to the one that replaces or reopens them.
  const replacement = FOCUS_AFTER_ACTION[target.dataset.action ?? '']
  if (replacement) getRequiredElement<HTMLElement>(`[data-action="${replacement}"]`).focus()
})

document.addEventListener('input', (event) => {
  const input = event.target as HTMLInputElement
  if (input.matches('[data-seam]')) {
    renderSeam(input)
    render()
  }
  if (!input.matches('[data-range]')) return

  const key = input.dataset.range as keyof Pick<
    DemoState,
    'hyperarousal' | 'hypervigilance' | 'intensity'
  >
  updateState({ [key]: Number(input.value) })
})

for (const input of document.querySelectorAll<HTMLInputElement>('[data-seam]')) renderSeam(input)
render()
