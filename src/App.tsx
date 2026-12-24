import { useEffect, useRef, useState } from 'react'
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror'
import { cpp } from '@codemirror/lang-cpp'
import { StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'
import { sampleLabels, samples, sampleTests } from './samples'
import type { TraceResult } from './types'
import './App.css'

type ThemePreference = 'system' | 'light' | 'dark'

const setTraceLineEffect = StateEffect.define<number | null>()

const traceLineDecoration = Decoration.line({ class: 'cm-trace-current-line' })

const traceLineField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (decorations, transaction) => {
    decorations = decorations.map(transaction.changes)
    for (const effect of transaction.effects) {
      if (!effect.is(setTraceLineEffect)) continue
      if (effect.value === null) {
        decorations = Decoration.none
        continue
      }
      if (effect.value < 1 || effect.value > transaction.state.doc.lines) continue
      const position = transaction.state.doc.line(effect.value).from
      decorations = Decoration.set([traceLineDecoration.range(position)])
    }
    return decorations
  },
  provide: (field) => EditorView.decorations.from(field),
})

const traceLineExtension = [traceLineField]

const errorLabels: Record<'syntax' | 'runtime' | 'limit', string> = {
  syntax: '構文エラー',
  runtime: '実行エラー',
  limit: '実行停止',
}

const errorGuides: Record<'syntax' | 'runtime' | 'limit', string> = {
  syntax: 'コードのスペル、括弧、セミコロン、対応する括弧の位置を確認してください。',
  runtime: '実行時の操作や未対応機能、変数の値を確認してください。',
  limit: '繰り返し条件やステップ数の上限に達したため、処理が停止しました。',
}

const getInitialThemePreference = (): ThemePreference => {
  const saved = window.localStorage.getItem('theme')
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
}

const formatVariableValue = (value: unknown) => {
  if (typeof value === 'string') {
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
      return value.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\')
    }
    return value
  }
  return JSON.stringify(value)
}

function App() {
  const [code, setCode] = useState('')
  const [trace, setTrace] = useState<TraceResult | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [running, setRunning] = useState(false)
  const [loading, setLoading] = useState(false)
  const [speed, setSpeed] = useState(800)
  const [selectedSample, setSelectedSample] = useState('')
  const [testResult, setTestResult] = useState<'pass' | 'fail' | null>(null)
  const [themePreference, setThemePreference] = useState<ThemePreference>(getInitialThemePreference)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const workerRef = useRef<Worker | null>(null)
  const editorRef = useRef<ReactCodeMirrorRef>(null)
  const resolvedTheme = themePreference === 'system' ? (systemDark ? 'dark' : 'light') : themePreference

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = () => setSystemDark(mediaQuery.matches)
    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
    document.documentElement.style.colorScheme = resolvedTheme
  }, [resolvedTheme])

  useEffect(() => {
    window.localStorage.setItem('theme', themePreference)
  }, [themePreference])

  useEffect(() => {
    const worker = new Worker(new URL('./cWorker.ts', import.meta.url), { type: 'module' })
    workerRef.current = worker
    worker.onerror = (event) => {
      setLoading(false)
      setRunning(false)
      setTrace({
        steps: [],
        stdout: '',
        error: {
          kind: 'runtime',
          message: event.message || '実行処理で予期しないエラーが発生しました。',
        },
      })
    }
    worker.onmessageerror = () => {
      setLoading(false)
      setRunning(false)
      setTrace({
        steps: [],
        stdout: '',
        error: {
          kind: 'runtime',
          message: '実行結果を受け取れませんでした。もう一度実行してください。',
        },
      })
    }
    return () => worker.terminate()
  }, [])

  useEffect(() => {
    if (!running || !trace || stepIndex >= trace.steps.length - 1) return
    const timer = window.setTimeout(() => {
      setStepIndex((index) => {
        const next = Math.min(index + 1, (trace.steps.length ?? 1) - 1)
        if (next >= trace.steps.length - 1) setRunning(false)
        return next
      })
    }, speed)
    return () => window.clearTimeout(timer)
  }, [running, stepIndex, trace, speed])

  const current = trace?.steps[stepIndex]

  useEffect(() => {
    const view = editorRef.current?.view
    const line = current?.line
    if (!view) return

    if (line === undefined || line < 1 || line > view.state.doc.lines) {
      view.dispatch({ effects: setTraceLineEffect.of(null) })
      return
    }

    const position = view.state.doc.line(line).from
    view.dispatch({
      effects: [
        setTraceLineEffect.of(line),
        EditorView.scrollIntoView(position, { y: 'center' }),
      ],
    })
  }, [current?.line, code])

  const execute = (test = false) => {
    if (!workerRef.current) return
    setLoading(true)
    setRunning(false)
    setTrace(null)
    setStepIndex(0)
    setTestResult(null)
    workerRef.current.onmessage = (event: MessageEvent) => {
      setLoading(false)
      if (event.data.ok) {
        setTrace(event.data.result)
        if (test) {
          const expected = selectedSample ? sampleTests[selectedSample] : undefined
          const actual = event.data.result.stdout?.trim()
          setTestResult(expected !== undefined && actual === expected.trim() ? 'pass' : 'fail')
        }
      } else {
        setTrace({
          steps: [],
          stdout: '',
          error: { kind: 'runtime', message: event.data.error },
        })
      }
    }
    workerRef.current.postMessage({ code })
  }

  const lineCount = code.split('\n').length
  const lineOverLimit = lineCount > 100

  return (
    <main>
      <header>
        <h1>プログラム実行ビジュアル</h1>
        <label>
          テーマ
          <select
            value={themePreference}
            onChange={(event) => setThemePreference(event.target.value as ThemePreference)}
          >
            <option value="system">システム</option>
            <option value="light">ライト</option>
            <option value="dark">ダーク</option>
          </select>
        </label>
        <label>
          サンプル
          <select
            value={selectedSample}
            onChange={(event) => {
              const key = event.target.value
              if (key in samples) {
                setSelectedSample(key)
                setCode(String(samples[key]))
              }
            }}
          >
            <option value="" disabled>選択してください</option>
            {Object.entries(sampleLabels).map(([key, label]) => (
              <option value={key} key={key}>{label}</option>
            ))}
          </select>
        </label>
        <button onClick={() => execute(false)} disabled={loading || lineOverLimit}>
          {loading ? '実行中...' : '実行してトレース'}
        </button>
        <button
          onClick={() => execute(true)}
          disabled={loading || lineOverLimit || !selectedSample}
        >
          サンプルをテスト
        </button>
      </header>

      {lineOverLimit && <p className="warning">コードは100行以内にしてください（現在 {lineCount} 行）。</p>}
      {testResult && (
        <p className={testResult === 'pass' ? 'test-pass' : 'test-fail'}>
          {testResult === 'pass' ? 'テスト成功：期待した出力です。' : 'テスト失敗：期待した出力と一致しません。'}
        </p>
      )}

      <section className="workspace">
        <div className="editor-panel">
          <h2>コード</h2>
          <CodeMirror
            ref={editorRef}
            value={code}
            height="420px"
            extensions={[cpp(), traceLineExtension]}
            onChange={setCode}
            theme={resolvedTheme}
          />
        </div>

        <div className="right-panels">
          <section className="panel variables">
            <h2>変数ビュー</h2>
            {current ? (
              Object.entries(current.vars).map(([name, value]) => (
                <div className={current.changed.includes(name) ? 'box changed' : 'box'} key={name}>
                  <span className="variable-name">{name}</span>
                  <strong>{formatVariableValue(value)}</strong>
                  {current.changed.includes(name) && <small>値が変化</small>}
                </div>
              ))
            ) : (
              <p className="empty">実行すると変数が表示されます。</p>
            )}
          </section>
          <section className="panel output">
            <h2>出力ビュー</h2>
            <pre>{current?.stdout ?? trace?.stdout ?? ''}</pre>
          </section>
        </div>
      </section>

      <section className="explanation">
        <h2>解説</h2>
        {trace?.error && (
          <div className={`error-card error-${trace.error.kind}`} role="alert">
            <div className="error-heading">
              <strong>{errorLabels[trace.error.kind]}</strong>
              {trace.error.line !== undefined && <span>{trace.error.line} 行目付近</span>}
            </div>
            {trace.error.kind === 'syntax' && trace.error.summary && (
              <div className="syntax-guide">
                <h3>わかりやすい説明</h3>
                <p>{trace.error.summary}</p>
                {trace.error.suggestions && (
                  <ul>
                    {trace.error.suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}
                  </ul>
                )}
                {trace.error.example && (
                  <>
                    <h3>修正例</h3>
                    <pre>{trace.error.example}</pre>
                  </>
                )}
              </div>
            )}
            <section className="technical-error">
              <h3>実際のエラー内容</h3>
              <pre aria-label="実際のエラー内容">{trace.error.message}</pre>
            </section>
            <p>{errorGuides[trace.error.kind]}</p>
          </div>
        )}
        {!trace?.error && (
          <>
            <p>{current?.explanation ?? (trace ? '実行が終了しました。' : '「実行してトレース」を押してください。')}</p>
            {current && <span className="line-label">{current.line} 行目を実行中</span>}
          </>
        )}
      </section>

      <section className="controls">
        <button onClick={() => { setRunning(false); setStepIndex(0) }} disabled={!trace}>最初へ</button>
        <button onClick={() => { setRunning(false); setStepIndex((i) => Math.max(0, i - 1)) }} disabled={!trace || stepIndex === 0}>前へ</button>
        <button onClick={() => { setRunning(false); setStepIndex((i) => Math.min((trace?.steps.length ?? 1) - 1, i + 1)) }} disabled={!trace || !trace.steps.length || stepIndex >= trace.steps.length - 1}>次へ</button>
        <button onClick={() => setRunning((value) => !value)} disabled={!trace?.steps.length || stepIndex >= trace.steps.length - 1}>
          {running ? '停止' : '再生'}
        </button>
        <label>
          速度
          <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            <option value={1500}>おそい</option>
            <option value={800}>ふつう</option>
            <option value={300}>はやい</option>
          </select>
        </label>
        <input
          aria-label="ステップ"
          type="range"
          min={0}
          max={Math.max(0, (trace?.steps.length ?? 1) - 1)}
          value={stepIndex}
          onChange={(event) => { setRunning(false); setStepIndex(Number(event.target.value)) }}
          disabled={!trace}
        />
        <span>{trace?.steps.length ? `${stepIndex + 1}/${trace.steps.length}` : '0/0'}</span>
      </section>
    </main>
  )
}

export default App

