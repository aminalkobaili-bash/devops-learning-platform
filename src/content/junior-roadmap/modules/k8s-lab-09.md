**Этап 9 · Практикум по Kubernetes**

Если приложение отказалось стартовать, прочитай первое сообщение о причине. При перезапуске последние строки текущего процесса могут скрыть предыдущую ошибку.

```mermaid
graph LR
  accTitle: Разделяй причины
  P[Pod не готов] --> E[Events]
  E --> C[Образ или конфигурация]
  P --> L[Логи]
  L --> B[БД или брокер]
  L --> X[Предыдущий запуск]
```

Сначала выполни `kubectl get pods -n booking`. Скопируй имя одного Pod.
```bash
read -rp 'Имя Pod из get pods: ' POD
kubectl get pod "$POD" -n booking
kubectl describe pod "$POD" -n booking
kubectl logs "$POD" -n booking --tail=80
```

read записывает введённое имя в переменную POD, -r сохраняет обратные косые черты, -p показывает приглашение. "$POD" подставляет введённое имя. logs читает вывод процесса, --tail=80 ограничивает его последними 80 строками. Для нескольких контейнеров добавь -c и имя контейнера. При перезапуске добавь --previous для предыдущего экземпляра. Для публикации закрой токены и персональные данные.

| Симптом | Где сначала искать |
|---|---|
| Pending | Events в describe pod, ресурсы, подключение тома |
| ImagePullBackOff | Имя образа, тег, image ls и imagePullPolicy |
| CreateContainerConfigError | Имя ConfigMap или Secret, ключ и namespace |
| CrashLoopBackOff | logs с --previous, параметры подключения |
| Running, но запрос не проходит | READY, EndpointSlice, targetPort, логи приложения |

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
```

## Перед следующим шагом

Отличи сбой до запуска от исключения Spring. Выбери команду для каждого случая.

**Вопрос для защиты.** Как получить ошибку уже завершившегося контейнера в том же Pod?
