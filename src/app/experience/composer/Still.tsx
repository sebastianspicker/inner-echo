import { MOTION_ONLY, stillUrl } from './stills'

/** The picture of an effect, or a plain statement where a picture would mislead. */
export function Still({ id }: { id: string }) {
  const url = stillUrl(id)
  if (url) {
    return (
      <span className="composer__still">
        <img src={url} width={480} height={300} loading="lazy" alt="" />
      </span>
    )
  }
  if (!MOTION_ONLY.has(id)) return null
  return (
    <span className="composer__still composer__still--motion">
      <span>Changes over time. A still cannot show it.</span>
    </span>
  )
}
