/// <reference lib="webworker" />

import JSCPP from 'JSCPP'
import type { TraceResult } from './types'

interface JscppVariable {
  name: string
  type?: string
  value?: unknown
}

interface JscppDebugger {
  done: boolean
  next(): unknown
  nextNode(): { sLine: number } | null
  variable(name?: string): JscppVariable[] | JscppVariable
}

const explain = (sourceLine: string) => {
  const text = sourceLine.trim()
  if (!text) return '次の処理へ進みます。'
  if (text.startsWith('#')) return 'プリプロセッサの指定を読み込みます。'
  if (text.startsWith('printf') || text.includes('printf(')) return '画面に文字や値を出力します。'
  if (/^(for|while|if|switch)\b/.test(text)) return '条件や繰り返しの進み方を確認します。'
  if (/^(int|char|float|double|void)\s+\w+\s*\(/.test(text)) return '関数の定義を読み込みます。'
  if (text.includes('=')) return 'この行で値を計算して、変数へ代入します。'
  return 'この行の処理を実行します。'
}

self.onmessage = (event: MessageEvent<{ code: string }>) => {
  let stdout = ''
  try {
    const compatibleCode = event.data.code.replace(/\(\s*void\s*\)/g, '()')
    const debuggerInstance = JSCPP.run(compatibleCode, '', {
      debug: true,
      stdio: {
        write(value: string) {
          stdout += value
        },
      },
    }) as JscppDebugger

    const sourceLines = compatibleCode.split(/\r?\n/)
    const steps: TraceResult['steps'] = []
    let previous: Record<string, unknown> = {}
    let count = 0

    while (!debuggerInstance.done && count < 1000) {
      debuggerInstance.next()
      const node = debuggerInstance.nextNode()
      if (!node || node.sLine < 0) continue

      const rawVariables = debuggerInstance.variable()
      const variables: Record<string, unknown> = {}
      if (Array.isArray(rawVariables)) {
        rawVariables.forEach((variable) => {
          if (variable.value !== undefined) {
            variables[variable.name] = variable.value
          }
        })
      }

      const changed = Object.keys(variables).filter((name) => previous[name] !== variables[name])
      const removed = Object.keys(previous).filter((name) => !(name in variables))
      const line = node.sLine
      steps.push({
        line,
        event: sourceLines[line - 1]?.includes('=') ? 'assign' : 'line',
        vars: variables,
        changed: [...changed, ...removed],
        stdout,
        explanation: explain(sourceLines[line - 1] ?? ''),
      })
      previous = variables
      count++
    }

    if (!debuggerInstance.done) {
      self.postMessage({
        ok: true,
        result: {
          steps,
          stdout,
          error: {
            kind: 'limit',
            message: '1,000ステップを超えたため停止しました。繰り返しの条件を確認してください。',
          },
        } satisfies TraceResult,
      })
      return
    }

    self.postMessage({
      ok: true,
      result: { steps, stdout, error: null } satisfies TraceResult,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    self.postMessage({
      ok: true,
      result: {
        steps: [],
        stdout,
        error: { kind: /parsing|syntax/i.test(message) ? 'syntax' : 'runtime', message },
      } satisfies TraceResult,
    })
  }
}
