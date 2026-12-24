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

const beginnerSyntaxGuide = (code: string, message: string) => {
  const lineMatch = message.match(/line\s+(\d+)/i)
  const line = lineMatch ? Number(lineMatch[1]) : undefined
  const sourceLine = line ? code.split(/\r?\n/)[line - 1]?.trim() ?? '' : ''
  const lowerMessage = message.toLowerCase()

  if (lowerMessage.includes('expected ";"') || lowerMessage.includes('expected \';\'')) {
    return {
      line,
      summary: 'C++では、代入や関数呼び出しなどの文の終わりに「;（セミコロン）」が必要です。',
      suggestions: ['対象の行の最後に ; があるか確認してください。', 'for文のヘッダーは ; の数や位置が特別なので確認してください。'],
      example: sourceLine ? `例: ${sourceLine.replace(/;$/, '')};` : '例: int x = 10;',
    }
  }
  if (lowerMessage.includes('expected "}"') || lowerMessage.includes('expected \'}\'')) {
    return {
      line,
      summary: '「}」が不足しているか、対応する「{」と「}」の位置が合っていない可能性があります。',
      suggestions: ['括弧を上から順にペアにして確認してください。', 'if文、関数、ループの内側が正しく閉じられているか確認してください。'],
      example: '例:\nint main() {\n  printf("OK");\n  return 0;\n}',
    }
  }
  if (lowerMessage.includes('expected ")"') || lowerMessage.includes('expected \')\'')) {
    return {
      line,
      summary: '関数やif文などの「(」に対応する「)」が不足しているか、位置が違う可能性があります。',
      suggestions: ['( と ) がペアになっているか確認してください。', 'カンマや演算子の書き忘れもないか確認してください。'],
      example: '例: printf("値: %d", x);',
    }
  }
  if (lowerMessage.includes('expected identifier') || lowerMessage.includes('expected "main"')) {
    return {
      line,
      summary: '変数名・関数名などの名前の書き方、または型の指定を確認してください。',
      suggestions: ['名前に使える文字やスペルを確認してください。', '型名と変数名の順番が合っているか確認してください。'],
      example: '例: int number = 10;',
    }
  }

  return {
    line,
    summary: 'コードの構文がC++として読めない箸所があります。記号、スペル、括弧、文の区切りを確認してください。',
    suggestions: ['エラー行の前後も確認してください。', '括弧「( )」「{ }」とセミコロン「;」の書き忘れを探してください。'],
  }
}

const protectJapaneseLiterals = (code: string) => {
  const replacements = new Map<string, string>()
  let output = ''

  for (let index = 0; index < code.length;) {
    const quote = code[index]
    if (quote !== '"' && quote !== "'") {
      output += code[index++]
      continue
    }

    index++
    let literal = quote
    while (index < code.length) {
      const character = code[index++]
      literal += character
      if (character === '\\' && index < code.length) {
        literal += code[index++]
        continue
      }
      if (character === quote) break
    }

    if (quote === '"' && /[^\x00-\x7F]/.test(literal)) {
      let protectedLiteral = '"'
      const content = literal.slice(1, -1)
      for (let contentIndex = 0; contentIndex < content.length;) {
        const character = content[contentIndex++]
        if (character === '\\' && contentIndex < content.length) {
          protectedLiteral += character + content[contentIndex++]
          continue
        }
        if (/[^\x00-\x7F]/.test(character)) {
          const token = `__CVJP${character.codePointAt(0)?.toString(16)}__`
          replacements.set(token, character)
          protectedLiteral += token
        } else {
          protectedLiteral += character
        }
      }
      output += `${protectedLiteral}"`
    } else if (quote === "'" && /[^\x00-\x7F]/.test(literal)) {
      const character = [...literal.slice(1, -1)][0]
      const sentinel = `\\x${(0x80 + (character.codePointAt(0) ?? 0) % 32).toString(16).padStart(2, '0')}`
      replacements.set(String.fromCharCode(0x80 + (character.codePointAt(0) ?? 0) % 32), character)
      output += `'${sentinel}'`
    } else {
      output += literal
    }
  }

  return { code: output, replacements }
}

self.onmessage = (event: MessageEvent<{ code: string }>) => {
  let stdout = ''
  try {
    if (/\b(?:typedef\s+)?struct\b/.test(event.data.code) || /\benum\b/.test(event.data.code)) {
      throw new Error('JSCPP_SUBSET_UNSUPPORTED: structとenumはこのブラウザ版では未対応です。')
    }
    if (/\bmalloc\s*\(|\bcalloc\s*\(|\brealloc\s*\(/.test(event.data.code)) {
      throw new Error('JSCPP_SUBSET_UNSUPPORTED: 動的メモリ確保(malloc等)はこのブラウザ版では未対応です。')
    }
    if (/\bscanf\s*\(/.test(event.data.code)) {
      throw new Error('JSCPP_INPUT_UNIMPLEMENTED: scanfの標準入力機能はこのブラウザ版では未実装です。printfで値を確認してください。')
    }
    const protectedSource = protectJapaneseLiterals(event.data.code.replace(/\(\s*void\s*\)/g, '()'))
    const compatibleCode = protectedSource.code
    const restoreOutput = (value: string) => {
      let restored = value
      protectedSource.replacements.forEach((character, token) => {
        restored = restored.split(token).join(character)
      })
      return restored
    }
    const restoreValue = (value: unknown): unknown => {
      if (typeof value === 'string') return restoreOutput(value)
      if (Array.isArray(value)) return value.map(restoreValue)
      if (value && typeof value === 'object') {
        return Object.fromEntries(
          Object.entries(value).map(([key, nestedValue]) => [key, restoreValue(nestedValue)]),
        )
      }
      return value
    }
    const debuggerInstance = JSCPP.run(compatibleCode, '', {
      debug: true,
      stdio: {
        write(value: string) {
          stdout += value
        },
      },
    }) as JscppDebugger

    const sourceLines = event.data.code.replace(/\(\s*void\s*\)/g, '()').split(/\r?\n/)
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
            variables[variable.name] = restoreValue(variable.value)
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
        stdout: restoreOutput(stdout),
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
          stdout: restoreOutput(stdout),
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
      result: { steps, stdout: restoreOutput(stdout), error: null } satisfies TraceResult,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.includes('JSCPP_SUBSET_UNSUPPORTED:') || message.includes('JSCPP_INPUT_UNIMPLEMENTED:')) {
      self.postMessage({
        ok: true,
        result: {
          steps: [],
          stdout,
          error: {
            kind: 'runtime',
            message: message
              .replace(/^Error:\s*/, '')
              .replace(/^(?:JSCPP_SUBSET_UNSUPPORTED|JSCPP_INPUT_UNIMPLEMENTED):\s*/, ''),
          },
        } satisfies TraceResult,
      })
      return
    }
    const kind = /parsing|syntax|preprocessing/i.test(message) ? 'syntax' : 'runtime'
    if (kind === 'syntax') {
      const guide = beginnerSyntaxGuide(event.data.code, message)
      self.postMessage({
        ok: true,
        result: {
          steps: [],
          stdout,
          error: {
            kind,
            message,
            line: guide.line,
            summary: guide.summary,
            suggestions: guide.suggestions,
            example: guide.example,
          },
        } satisfies TraceResult,
      })
      return
    }
    self.postMessage({
      ok: true,
      result: {
        steps: [],
        stdout,
        error: { kind, message },
      } satisfies TraceResult,
    })
  }
}
