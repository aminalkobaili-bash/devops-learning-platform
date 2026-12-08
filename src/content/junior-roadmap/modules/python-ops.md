Мониторинг выводит красивую строку об ошибке, но CI остаётся зелёным. Проверь код завершения: CI обычно принимает решение именно по нему.

## Скрипт, который можно запустить в CI

У скрипта для эксплуатации есть понятный вход, ограничение времени, полезный вывод и код выхода. Возьми простой GET-запрос для smoke-проверки из Docker и CI/CD. Используй стандартную библиотеку: `argparse` принимает URL, `urllib.request` делает запрос. При ошибке пиши диагностическую строку в stderr. Код 0 означает успех, 1 — ошибка проверки. `argparse` сам возвращает 2 при неправильных аргументах.

~~~mermaid
graph LR
  A["URL из аргумента"] --> H["HTTP с тайм-аутом"]
  H --> O["HTTP 200: код 0"]
  H --> E["Сетевая или HTTP-ошибка: код 1"]
~~~

~~~python
import argparse
import sys
from urllib.error import URLError
from urllib.request import urlopen

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("url")
    args = parser.parse_args()
    try:
        with urlopen(args.url, timeout=3) as response:
            if response.status != 200:
                print(f"Unexpected status: {response.status}", file=sys.stderr)
                return 1
    except (URLError, TimeoutError, ValueError, OSError) as error:
        print(f"Request failed: {error}", file=sys.stderr)
        return 1
    print("HTTP 200")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
~~~

## Проверь оба пути

Сохрани код в `check.py`. В одном терминале запусти `python -m http.server 8080 --bind 127.0.0.1`. В другом вызови `python check.py http://127.0.0.1:8080/`, затем проверь несуществующий путь. В Bash после каждой команды посмотри `echo $?`. Если нужны сторонние пакеты, создай `python -m venv .venv` и устанавливай зависимости тем же интерпретатором через `python -m pip`. Для этого примера установка пакетов не требуется.

## Как объяснить на собеседовании

> «Проверка задаёт тайм-аут, пишет причину в stderr и возвращает ненулевой статус при сбое. Проверяю локально удачный запрос, 404 и ошибку соединения.»
