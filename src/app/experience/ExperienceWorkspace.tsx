import { ExperienceWorkspaceView } from './workspace/ExperienceWorkspaceView'
import { useExperienceWorkspace } from './workspace/useExperienceWorkspace'

export function ExperienceWorkspace({ takeFocus }: { takeFocus?: boolean }) {
  const model = useExperienceWorkspace()

  return <ExperienceWorkspaceView model={model} takeFocus={takeFocus} />
}
