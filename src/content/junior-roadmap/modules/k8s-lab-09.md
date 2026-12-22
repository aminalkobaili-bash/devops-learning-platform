**Этап 9 · Практикум по Kubernetes**

## Сначала теория · Что расскажут события и журналы

События Kubernetes описывают действия компонентов кластера. Логи содержат вывод процесса внутри контейнера. Если процесс не был запущен, его журнал не объяснит, почему kubelet не нашёл обязательный ключ.

## В проекте · Различи три ошибки одного и того же пароля

Представь, что Session не может открыть users_db. Не меняй пароль наугад. Сначала выясни, на каком участке прервалась передача.

```bash
kubectl get pods -n booking -l app=session-service
kubectl describe secret app-secret -n booking
```

-l выбирает только Session. Посмотри STATUS и RESTARTS. В describe проверь наличие ключа POSTGRES_PASSWORD. Сопоставь наблюдения со следующими случаями.

| Наблюдение | Какой вывод допустим | Что дальше |
|---|---|---|
| CreateContainerConfigError и ключ не найден | Процесс не получил настройки | Сверь key и имя Secret в Deployment |
| Java стартовала, но PostgreSQL отклонил пароль | Сервер ответил, учётные данные не приняты | Сравни локальную копию и Secret, выясни, с каким паролем создавалась база |
| После смены Secret старый Pod продолжает ошибаться | Переменные процесса могли остаться прежними | Проверь, когда создан Pod и как передавались значения |

В последнем случае также помни, что новый пароль из Secret автоматически не меняет роль PostgreSQL. Проверка Base64 ниже отвечает только на вопрос о совпадении копий.

## Разбираем по шагам

Если приложение отказалось стартовать, прочитай первое сообщение о причине. При перезапуске последние строки текущего процесса могут скрыть предыдущую ошибку.

## Где искать причину, когда процесс уже завершился?

Вспомни запуск Session. Сначала Kubernetes должен получить образ и настройки. Затем Java стартует и подключается к базе. Ошибка на каждом шаге оставляет след в своём месте.

```mermaid
graph LR
  accTitle: Две точки наблюдения
  K[kubelet] --> M{Процесс запустился?}
  M -->|Нет| E[Events в describe]
  M -->|Да| L[stdout и stderr]
  L --> C[logs]
  L --> P[logs --previous]
  style K fill:#2563eb,stroke:#2563eb,color:#fff
  style M fill:#6d28d9,stroke:#6d28d9,color:#fff
  style E fill:#0e7490,stroke:#0e7490,color:#fff
  style L fill:#047857,stroke:#047857,color:#fff
  style C fill:#b45309,stroke:#b45309,color:#fff
  style P fill:#047857,stroke:#047857,color:#fff
```

| Пример сообщения | Что оно говорит | Следующая проверка |
|---|---|---|
| secret not found | Не получается собрать окружение | Имя и namespace |
| UnknownHostException | Программа не разрешила имя | POSTGRES_HOST и DNS Service |
| Connection refused | По выбранному адресу порт отверг соединение | Слушатель, цели и порт |
| password authentication failed | Сервер ответил отказом | Роль и пароль в инициализированной базе |
| database does not exist | Сервер не видит требуемой базы | Список баз и POSTGRES_DB |

Первая строка со словом ERROR иногда обобщает проблему. Прочитай цепочку Caused by до ошибки конкретного клиента. Не публикуй полный журнал без просмотра.

```mermaid
graph LR
  accTitle: Разделяй причины
  P[Pod не готов] --> E[Events]
  E --> C[Образ или конфигурация]
  P --> L[Логи]
  L --> B[БД или брокер]
  L --> X[Предыдущий запуск]
  style P fill:#2563eb,stroke:#2563eb,color:#fff
  style E fill:#6d28d9,stroke:#6d28d9,color:#fff
  style C fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style L fill:#047857,stroke:#047857,color:#fff
  style B fill:#b45309,stroke:#b45309,color:#fff
  style X fill:#047857,stroke:#047857,color:#fff
```

Сначала выполни `kubectl get pods -n booking`. Скопируй имя одного Pod.
### Шаг 1. Запомнить имя Pod

Как не переписывать длинное имя трижды?

```bash
read -rp 'Имя Pod из get pods: ' POD
```

read ожидает ввод. -r сохраняет обратные косые черты, -p показывает приглашение. После Enter имя доступно в переменной POD текущей оболочки.

### Шаг 2. Проверить выбранный Pod

Не успел ли он смениться?

```bash
kubectl get pod "$POD" -n booking
```

Двойные кавычки сохраняют значение одним аргументом. При NotFound снова получи список и выбери актуальное имя.

### Шаг 3. Отделить запуск от ошибки приложения

Запускалась ли Java вообще?

```bash
kubectl describe pod "$POD" -n booking
```

В describe найди State, Last State и Events. Если kubelet не нашёл Secret, приложение не успело ничего написать в лог.

### Шаг 4. Прочитать последние строки

Какая ошибка возникла первой?

```bash
kubectl logs "$POD" -n booking --tail=80
```

--tail=80 берёт последние 80 строк вывода процесса. Для длинной трассировки увеличь число. Ищи Caused by и имя зависимости. Если процесс уже заменён, используй --previous.

read записывает введённое имя в переменную POD, -r сохраняет обратные косые черты, -p показывает приглашение. "$POD" подставляет введённое имя. logs читает вывод процесса, --tail=80 ограничивает его последними 80 строками. Для нескольких контейнеров добавь -c и имя контейнера. При перезапуске добавь --previous для предыдущего экземпляра. Для публикации закрой токены и персональные данные.

| Симптом | Где сначала искать |
|---|---|
| Pending | Events в describe pod, ресурсы, подключение тома |
| ImagePullBackOff | Имя образа, тег, image ls и imagePullPolicy |
| CreateContainerConfigError | Имя ConfigMap или Secret, ключ и namespace |
| CrashLoopBackOff | logs с --previous, параметры подключения |
| Running, но запрос не проходит | READY, EndpointSlice, targetPort, логи приложения |

## Как увидеть предыдущий запуск

```bash
kubectl logs "$POD" -n booking --previous --tail=80
```

| Часть | Роль |
|---|---|
| logs | Прочитать вывод контейнера |
| "$POD" | Имя текущего Pod из переменной Bash |
| --previous | Выбрать предыдущий экземпляр контейнера внутри того же Pod |
| --tail=80 | Оставить последние 80 строк |

Если предыдущего запуска нет, Kubernetes сообщит об этом. После удаления всего Pod этот флаг не восстанавливает историю удалённого объекта.

## Проверка значения Secret в Bash для однострочного пароля

Проверяем поле POSTGRES_PASSWORD. Для случайных паролей удобнее автоматическая сверка ниже.

```bash
read -rsp 'Ожидаемый пароль: ' EXPECTED
echo
if (set -o pipefail && kubectl get secret app-secret -n booking -o jsonpath='{.data.POSTGRES_PASSWORD}' --allow-missing-template-keys=false | base64 --decode | cmp -s - <(printf '%s' "$EXPECTED")); then
  echo 'Значение совпало'
else
  echo 'Проверь команду, имя ключа и значение'
fi
unset EXPECTED
```

- -s у read скрывает ввод. echo переводит строку. В скобках pipefail учитывает ошибку любой команды конвейера. && продолжает только при успехе.
- -o jsonpath выбирает одно поле. --allow-missing-template-keys=false требует ошибку при отсутствии ключа. base64 --decode восстанавливает исходные байты. Base64 обратим, поэтому закодированное значение тоже нельзя показывать.
- cmp сравнивает байты. -s включает тихий режим, дефис обозначает стандартный ввод. Конструкция <(...) передаёт второй поток как файл. printf с %s выводит введённый текст без дополнительного переноса. if выбирает сообщение по результату проверки, unset убирает переменную.
- Повтори для логина. Для многострочного ключа замени <(printf …) на путь к локальному эталонному файлу вне Git. Учитывай завершающий перенос строки. В отчёт помести результат сравнения без значений.

## Как проверить остальные ключи без печати

Если создавал локальный файл из этапа 3, можно сравнить все восемь полей одной проверкой. Формат рассчитан на плоский stringData с двойными кавычками.

```bash
python3 - <<'PY'
from pathlib import Path
import base64, json, subprocess
path = Path.home() / '.k8s-booking/00-secret.yaml'
lines = path.read_text().split('stringData:', 1)[1].splitlines()
local = {}
for line in lines:
    if line.strip() and not line.lstrip().startswith('#'):
        key, value = line.strip().split(':', 1)
        local[key] = json.loads(value)
cmd = ['kubectl','get','secret','app-secret','-n','booking','-o','json']
remote = json.loads(subprocess.check_output(cmd))['data']
assert len(local) == 8 and local.keys() == remote.keys(), 'Check keys'
for key, value in local.items():
    same = base64.b64decode(remote[key]) == value.encode()
    print(key, 'OK' if same else 'DIFF')
PY
```

Код читает только секцию stringData, делит строки по первому двоеточию и разбирает кавычки. check_output получает JSON в память. Проверка сравнивает набор ключей, затем b64decode восстанавливает байты каждого поля. На экране останутся только имена и статусы. Любой DIFF требует выяснить, какой источник устарел. Не присылай исходный Secret.

```mermaid
graph LR
  accTitle: Сверка без раскрытия
  A[Локальный текст] --> B[Байты]
  R[API data] --> D[Декодирование]
  B --> C[Сравнение]
  D --> C
  C --> S[OK или DIFF]
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style B fill:#6d28d9,stroke:#6d28d9,color:#fff
  style R fill:#0e7490,stroke:#0e7490,color:#fff
  style D fill:#047857,stroke:#047857,color:#fff
  style C fill:#b45309,stroke:#b45309,color:#fff
  style S fill:#047857,stroke:#047857,color:#fff
```

## Сформулируй вывод по наблюдениям

```bash
kubectl logs -n booking deployment/session-service --tail=40
```

--tail=40 ограничивает выборку последними строками. Если видишь запуск Spring без ошибок, зафиксируй это отдельно от сравнения восьми полей. Успех запуска и совпадение данных ещё не доказывают вход пользователя. Следующие два этапа дадут возможность сделать внешний запрос.

## Перед следующим шагом

Отличи сбой до запуска от исключения Spring. Выбери команду для каждого случая.

**Вопрос для защиты.** Как получить ошибку уже завершившегося контейнера в том же Pod?
