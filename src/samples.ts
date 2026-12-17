const arithmetic = (i: number) => `#include <stdio.h>

int main() {
    int a = ${i + 1};
    int b = ${i * 2};
    int c = a + b;
    printf("%d\\n", c);
    return 0;
}
`

const loopSum = (i: number) => `#include <stdio.h>

int main() {
    int n = ${i + 5};
    int total = 0;
    for (int j = 1; j <= n; j++) {
        total = total + j;
    }
    printf("%d\\n", total);
    return 0;
}
`

const countdown = (i: number) => `#include <stdio.h>

int main() {
    int n = ${i + 3};
    for (int j = n; j >= 1; j--) {
        printf("%d", j);
        if (j > 1) printf("\\n");
    }
    printf("\\n");
    return 0;
}
`

const parity = (i: number) => `#include <stdio.h>

int main() {
    int n = ${i + 10};
    if (n % 2 == 0) {
        printf("even\\n");
    } else {
        printf("odd\\n");
    }
    return 0;
}
`

const multiplication = (i: number) => `#include <stdio.h>

int main() {
    int a = ${i + 1};
    int b = ${i + 2};
    printf("%d\\n", a * b);
    return 0;
}
`

const fibonacci = (i: number) => `#include <stdio.h>

int main() {
    int n = ${i + 1};
    int a = 0;
    int b = 1;
    for (int j = 0; j < n; j++) {
        int next = a + b;
        a = b;
        b = next;
    }
    printf("%d\\n", a);
    return 0;
}
`

const arraySum = (i: number) => `#include <stdio.h>

int main() {
    int size = ${i + 3};
    int values[13];
    int total = 0;
    for (int j = 0; j < size; j++) {
        values[j] = ${i + 1} + j;
        total = total + values[j];
    }
    printf("%d\\n", total);
    return 0;
}
`

const functionCall = (i: number) => `#include <stdio.h>

int add(int a, int b) {
    return a + b;
}

int main() {
    int n = ${i + 1};
    int result = add(n, n * 2);
    printf("%d\\n", result);
    return 0;
}
`

const digitSum = (i: number) => `#include <stdio.h>

int main() {
    int n = ${11 * (i + 1)};
    int total = 0;
    while (n > 0) {
        total = total + n % 10;
        n = n / 10;
    }
    printf("%d\\n", total);
    return 0;
}
`

const fizzBuzz = (i: number) => `#include <stdio.h>

int main() {
    int n = ${i + 10};
    for (int j = 1; j <= n; j++) {
        if (j % 15 == 0) {
            printf("FizzBuzz");
        } else if (j % 3 == 0) {
            printf("Fizz");
        } else if (j % 5 == 0) {
            printf("Buzz");
        } else {
            printf("%d", j);
        }
        if (j < n) printf("\\n");
    }
    printf("\\n");
    return 0;
}
`

const categories = [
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
] as const

const generatedEntries = categories.flatMap(([category, factory]) =>
  Array.from({ length: 10 }, (_, i) => {
    const key = `${category}-${i + 1}`
    return [key, factory(i)] as const
  }),
)

export const samples = Object.fromEntries(generatedEntries) satisfies Record<string, string>

export const sampleLabels: Record<string, string> = Object.fromEntries(
  categories.flatMap(([category, _factory], categoryIndex) =>
    Array.from({ length: 10 }, (_, i) => {
      const names = [
        '加算',
        '1からNまでの合計',
        'カウントダウン',
        '偶数・奇数',
        '掛け算',
        'フィボナッチ',
        '配列の合計',
        '関数呼び出し',
        '各桁の合計',
        'FizzBuzz',
      ]
      return [`${category}-${i + 1}`, `${names[categoryIndex]} ${i + 1}`]
    }),
  ),
)

const fib = (n: number) => {
  let a = 0
  let b = 1
  for (let i = 0; i < n; i++) [a, b] = [b, a + b]
  return a
}

const fizz = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
  .map((n) => n % 15 === 0 ? 'FizzBuzz' : n % 3 === 0 ? 'Fizz' : n % 5 === 0 ? 'Buzz' : String(n))
  .join('\n')

export const sampleTests: Record<string, string> = Object.fromEntries(
  categories.flatMap(([category], categoryIndex) =>
    Array.from({ length: 10 }, (_, i) => {
      const key = `${category}-${i + 1}`
      let expected: string
      if (category === 'arithmetic') expected = String((i + 1) + (i * 2))
      else if (category === 'loop-sum') {
        const n = i + 5
        expected = String(n * (n + 1) / 2)
      } else if (category === 'countdown') expected = Array.from({ length: i + 3 }, (_, j) => i + 3 - j).join('\n')
      else if (category === 'parity') expected = (i + 10) % 2 === 0 ? 'even' : 'odd'
      else if (category === 'multiplication') expected = String((i + 1) * (i + 2))
      else if (category === 'fibonacci') expected = String(fib(i + 1))
      else if (category === 'array-sum') {
        const size = i + 3
        const start = i + 1
        expected = String(size * (2 * start + size - 1) / 2)
      } else if (category === 'function') expected = String(3 * (i + 1))
      else if (category === 'digit-sum') expected = String(String(11 * (i + 1)).split('').reduce((sum, digit) => sum + Number(digit), 0))
      else expected = fizz(i + 10)
      void categoryIndex
      return [key, expected]
    }),
  ),
)
