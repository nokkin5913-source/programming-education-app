export type TraceEvent =
  | 'line'
  | 'assign'
  | 'call'
  | 'return'
  | 'output'
  | 'error'

export interface TraceStep {
  line: number
  event: TraceEvent
  vars: Record<string, unknown>
  changed: string[]
  stdout: string
  explanation: string
}

export interface TraceResult {
  steps: TraceStep[]
  stdout: string
  error: {
    kind: 'syntax' | 'runtime' | 'limit'
    message: string
    line?: number
    summary?: string
    suggestions?: string[]
    example?: string
  } | null
}

