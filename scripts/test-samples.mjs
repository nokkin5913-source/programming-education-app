import JSCPPModule from 'JSCPP'
import { samples, sampleTests } from '../src/samples.ts'

const JSCPP = JSCPPModule.default ?? JSCPPModule
const failures = []

for (const [key, code] of Object.entries(samples)) {
  let stdout = ''
  try {
    JSCPP.run(code, '', {
      stdio: {
        write(value) {
          stdout += value
        },
      },
    })
  } catch (error) {
    failures.push({
      key,
      kind: 'error',
      message: error instanceof Error ? error.message : String(error),
    })
    continue
  }

  const actual = stdout.trim()
  const expected = sampleTests[key]?.trim()
  if (actual !== expected) {
    failures.push({ key, kind: 'output', expected, actual })
  }
}

if (failures.length) {
  console.error(JSON.stringify(failures, null, 2))
  process.exitCode = 1
} else {
  console.log(`${Object.keys(samples).length}件のサンプルをJSCPPで実行し、すべて期待出力と一致しました`)
}
