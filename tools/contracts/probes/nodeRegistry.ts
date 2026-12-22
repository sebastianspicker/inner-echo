import type { ContractNodeDefinition, ContractParamMetadata, ProbeHarness } from './types'

interface NumberParamConfig {
  defaultValue: number
  min?: number
  max?: number
  safeModeClampKey?: string
  probeLow?: number
  probeHigh?: number
  epsilon?: number
}

export function numberParam(readPath: string, config: NumberParamConfig): ContractParamMetadata {
  return {
    type: 'number',
    ...config,
    readEffective(harness: ProbeHarness): unknown {
      return (harness as ProbeHarness & { readPath(path: string): unknown }).readPath(readPath)
    },
  }
}

export function buildNodeLookup(
  definitions: readonly ContractNodeDefinition[],
): Map<string, ContractNodeDefinition> {
  const lookup = new Map<string, ContractNodeDefinition>()
  for (const definition of definitions) {
    lookup.set(definition.node, definition)
  }
  return lookup
}
