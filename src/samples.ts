export const samples = {
  addition: `#include <stdio.h>

int main() {
    int x = 5;
    int y = x + 2;
    printf("%d\\n", y);
    return 0;
}
`,
  sum: `#include <stdio.h>

int main() {
    int total = 0;
    for (int i = 1; i <= 10; i++) {
        total = total + i;
    }
    printf("%d\\n", total);
    return 0;
}
`,
  even: `#include <stdio.h>

int main() {
    int number = 8;
    if (number % 2 == 0) {
        printf("偶数です\\n");
    } else {
        printf("奇数です\\n");
    }
    return 0;
}
`,
  function: `#include <stdio.h>

int doubleNumber(int n) {
    int answer = n * 2;
    return answer;
}

int main() {
    int result = doubleNumber(4);
    printf("%d\\n", result);
    return 0;
}
`,
  list: `#include <stdio.h>

int main() {
    int numbers[] = {3, 1, 4};
    int total = 0;
    for (int i = 0; i < 3; i++) {
        total = total + numbers[i];
    }
    printf("%d\\n", total);
    return 0;
}
`,
} satisfies Record<string, string>
