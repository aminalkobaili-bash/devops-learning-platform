**Связь с Bash.** Ты уже фильтровал журнал конвейером команд. Теперь вынеси подсчёт в функцию, которую можно проверить на небольшом списке строк. Используй Python 3 в Linux или WSL.

## 1. Запиши вход и ожидаемый ответ

Пусть access.log содержит строки в формате «статус путь». Для 200 / и 503 /api ожидается одна ошибка. Начни с функций split, int и простого условия.

~~~python
def count_errors(lines):
    total = 0
    for line in lines:
        fields = line.split()
        if not fields:
            continue
        status = int(fields[0])
        if 500 <= status < 600:
            total += 1
    return total
~~~

## 2. Прочитай файл и обработай ошибки

with закрывает файл после выхода из блока. Ошибки входных данных направляй в stderr, а итоговые данные оставляй в stdout. Добавь этот фрагмент после функции в report.py.

~~~python
import sys

try:
    with open("access.log", encoding="utf-8") as report:
        errors = count_errors(report)
except (OSError, ValueError) as error:
    print(error, file=sys.stderr)
    raise SystemExit(2)

print(errors)
raise SystemExit(1 if errors else 0)
~~~

## 3. Проверь три случая

Для журнала без 5xx ожидается вывод 0 и код 0. Для журнала с ошибками вывод — их число, а код — 1. Если файл отсутствует или статус не число, код — 2. Проверь статус через echo "$?" сразу после python3 report.py.
