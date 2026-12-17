import JSCPPModule from 'JSCPP'

const JSCPP = JSCPPModule.default ?? JSCPPModule

const arithmetic = (i) => `#include <stdio.h>
int main(){int a=${i + 1};int b=${i * 2};printf("%d\\n",a+b);return 0;}`

const loopSum = (i) => `#include <stdio.h>
int main(){int n=${i % 100 + 1};int s=0;for(int j=1;j<=n;j++){s=s+j;}printf("%d\\n",s);return 0;}`

const countdown = (i) => `#include <stdio.h>
int main(){int n=${i % 20 + 1};for(int j=n;j>0;j--)printf("%d\\n",j);return 0;}`

const parity = (i) => `#include <stdio.h>
int main(){int n=${i + 10};if(n%2==0)printf("even\\n");else printf("odd\\n");return 0;}`

const multiplication = (i) => `#include <stdio.h>
int main(){int a=${i % 50 + 1};int b=${i % 30 + 1};printf("%d\\n",a*b);return 0;}`

const fibonacci = (i) => `#include <stdio.h>
int main(){int n=${i % 15 + 1};int a=0;int b=1;for(int j=0;j<n;j++){int next=a+b;a=b;b=next;}printf("%d\\n",a);return 0;}`

const arraySum = (i) => `#include <stdio.h>
int main(){int n=${i % 20 + 1};int v[20];int s=0;for(int j=0;j<n;j++){v[j]=j+${i % 50};s=s+v[j];}printf("%d\\n",s);return 0;}`

const functionCall = (i) => `#include <stdio.h>
int triple(int n){return n*3;}int main(){printf("%d\\n",triple(${i % 1000 + 1}));return 0;}`

const digitSum = (i) => `#include <stdio.h>
int main(){int n=${i % 10000};int s=0;while(n>0){s=s+n%10;n=n/10;}printf("%d\\n",s);return 0;}`

const fizzBuzz = (i) => `#include <stdio.h>
int main(){int n=${i % 30 + 1};for(int j=1;j<=n;j++){if(j%15==0)printf("F");else if(j%3==0)printf("f");else if(j%5==0)printf("b");else printf("%d",j);if(j<n)printf(",");}printf("\\n");return 0;}`

const methods = [
  ['arithmetic', arithmetic],
  ['loop-sum', loopSum],
  ['countdown', countdown],
  ['parity', parity],
  ['multiplication', multiplication],
  ['fibonacci', fibonacci],
  ['array-sum', arraySum],
  ['function', functionCall],
  ['digit-sum', digitSum],
  ['fizz-buzz', fizzBuzz],
]

const fib = (n) => {
  let a = 0
  let b = 1
  for (let i = 0; i < n; i++) [a, b] = [b, a + b]
  return a
}

const fizz = (n) => Array.from({ length: n }, (_, i) => i + 1)
  .map((value) => value % 15 === 0 ? 'F' : value % 3 === 0 ? 'f' : value % 5 === 0 ? 'b' : String(value))
  .join(',')

const expectedFor = (method, i) => {
  if (method === 'arithmetic') return String((i + 1) + i * 2)
  if (method === 'loop-sum') {
    const n = i % 100 + 1
    return String(n * (n + 1) / 2)
  }
  if (method === 'countdown') {
    const n = i % 20 + 1
    return Array.from({ length: n }, (_, j) => n - j).join('\n')
  }
  if (method === 'parity') return (i + 10) % 2 === 0 ? 'even' : 'odd'
  if (method === 'multiplication') return String((i % 50 + 1) * (i % 30 + 1))
  if (method === 'fibonacci') return String(fib(i % 15 + 1))
  if (method === 'array-sum') {
    const n = i % 20 + 1
    const start = i % 50
    return String(n * (2 * start + n - 1) / 2)
  }
  if (method === 'function') return String((i % 1000 + 1) * 3)
  if (method === 'digit-sum') {
    const n = i % 10000
    return String(String(n).split('').reduce((sum, digit) => sum + Number(digit), 0))
  }
  return fizz(i % 30 + 1)
}

const failures = []
const started = performance.now()
let executed = 0

for (const [method, factory] of methods) {
  for (let i = 0; i < 1000; i++) {
    let stdout = ''
    try {
      JSCPP.run(factory(i), '', {
        stdio: {
          write(value) {
            stdout += value
          },
        },
      })
    } catch (error) {
      failures.push({
        method,
        i,
        kind: 'error',
        message: error instanceof Error ? error.message : String(error),
      })
      continue
    }
    executed++
    const actual = stdout.trim()
    const expected = expectedFor(method, i)
    if (actual !== expected) {
      failures.push({ method, i, kind: 'output', expected, actual })
      if (failures.length >= 20) break
    }
  }
  if (failures.length >= 20) break
}

const elapsed = ((performance.now() - started) / 1000).toFixed(2)
if (failures.length) {
  console.error(`${executed}件実行。失敗/不一致: ${failures.length}`)
  console.error(JSON.stringify(failures, null, 2))
  process.exitCode = 1
} else {
  console.log(`10,000件すべて実行成功（実行完了: ${executed}件、所要時間: ${elapsed}秒、方法: 10）`)
}
