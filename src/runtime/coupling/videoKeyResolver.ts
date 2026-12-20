export function resolveVideoKeysFromIndex(
  videoIndex: Map<string, number[]>,
  target: string,
): string[] {
  const [scope, nodeId, ...paramParts] = target.trim().toLowerCase().split('.')
  if (scope !== 'video' || !nodeId || !paramParts.length) return []
  const param = paramParts.join('.')
  return [...new Set(videoIndex.get(nodeId))].map((index) => `${index}.${param}`)
}
