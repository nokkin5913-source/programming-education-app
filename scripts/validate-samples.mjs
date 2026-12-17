import { readFile } from 'node:fs/promises'

const [samplesSource, testsSource] = await Promise.all([
  readFile(new URL('../src/samples.ts', import.meta.url), 'utf8'),
  readFile(new URL('../samples-test.json', import.meta.url), 'utf8'),
])

const samplesBlock = samplesSource.match(/export const samples = \{([\s\S]*?)\n\} satisfies/)?.[1]
if (!samplesBlock) throw new Error('src/samples.ts の samples 定義を読み取れませんでした')

const sampleKeys = [...samplesBlock.matchAll(/^  ([A-Za-z0-9_]+): `/gm)].map((match) => match[1])
const tests = JSON.parse(testsSource)

if (!sampleKeys.length) throw new Error('サンプルキーが見つかりませんでした')

const missing = sampleKeys.filter((key) => !(key in tests))
const unknown = Object.keys(tests).filter((key) => !sampleKeys.includes(key))

if (missing.length || unknown.length) {
  const messages = []
  if (missing.length) messages.push(`期待出力がないサンプル: ${missing.join(', ')}`)
  if (unknown.length) messages.push(`サンプルに存在しないテストキー: ${unknown.join(', ')}`)
  throw new Error(messages.join('\n'))
}

console.log(`${sampleKeys.length}件のサンプルと期待出力の対応を確認しました`)
