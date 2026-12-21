**Этап 3 · Практикум по Kubernetes**

Адрес базы уже известен. Теперь клиенту и серверу нужны согласованные учётные данные. Когда адрес правильный, а пароль отличается хотя бы на один байт, TCP работает, но вход завершается ошибкой.

```mermaid
graph LR
  accTitle: Как собирается подключение
  C[ConfigMap] -->|Хост и порт| P[Контейнер]
  S[Secret] -->|Логин и пароль| P
  S --> D[PostgreSQL]
  P -->|JDBC| D
```

## Base64 на безобидном примере

```bash
echo "hello" | base64
echo -n "hello" | base64
echo -n "aGVsbG8=" | base64 --decode
```

echo обычно добавляет перенос строки. Поэтому сначала получишь aGVsbG8K, а с -n получишь aGVsbG8=. Вертикальная черта передаёт байты в следующую программу. --decode или -d выполняет обратное преобразование. Сравни длину исходных строк. В пароле перенос стал бы лишним символом.

```mermaid
graph LR
  accTitle: Преобразование обратимо
  A[hello] -->|base64| B[aGVsbG8=]
  B -->|decode| C[hello]
```

В data передают уже закодированные байты. В stringData пишут текст, и API преобразует его в data. При чтении объекта через API увидишь data. Base64 не шифрует. Право get на Secret позволяет прочитать содержимое. Ограничивай доступ через RBAC, для хранения в etcd отдельно настраивают шифрование. Не публикуй вывод -o yaml, историю команд с паролями, файл Secret или токен Postman.

## Кто обращается к кому

UUID — идентификатор. В учебном приложении сервисы сверяют переданные идентификаторы Gateway и Booking со своими настройками. UUID сам по себе не доказывает личность отправителя. JWT — формат токена. В данном примере закрытый ключ подписывает токен, открытый позволяет проверить подпись. Проверяют также срок действия и разрешения.

```mermaid
sequenceDiagram
  accTitle: Вход пользователя и запрос от имени Gateway
  participant U as Клиент
  participant S as Session
  participant G as Gateway
  participant H as Hotel
  U->>S: Вход
  S->>S: Проверка данных и подпись JWT
  S-->>U: Токен
  U->>G: Запрос с Bearer
  G->>H: Внутренний запрос
  H->>H: Проверка авторизации
  H-->>G: Результат
  G-->>U: Ответ
```

```bash
grep -HoE '^(gateway-service\.uuid|booking-service\.uuid|privateKey|publicKey)' services/*/src/main/resources/application.properties
kubectl api-resources | grep -i secret
```

-H показывает имя файла, -o выводит только имя параметра, -E включает варианты. Шаблон заканчивается до знака равенства. В примере Gateway читает свой UUID, Session содержит пару ключей, в Booking есть все четыре свойства. Для другого приложения сначала проверь этот контракт.

## Шаблон и локальная копия

```bash
mkdir -p ~/.k8s-booking
chmod 700 ~/.k8s-booking
ls -ld ~/.k8s-booking
nano k8s/00-secret.example.yaml
```

~ — домашний каталог текущего пользователя Bash. mkdir -p создаёт путь при необходимости. chmod 700 оставляет доступ к каталогу только владельцу. ls -ld показывает права самого каталога. В Git допустим только следующий шаблон с заполнителями.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: app-secret
  namespace: booking
type: Opaque
stringData:
  POSTGRES_USER: "postgres"
  POSTGRES_PASSWORD: "REPLACE_POSTGRES_PASSWORD"
  RABBIT_MQ_USER: "booking_user"
  RABBIT_MQ_PASSWORD: "REPLACE_RABBIT_PASSWORD"
  GATEWAY_SERVICE_UUID: "REPLACE_GATEWAY_UUID"
  BOOKING_SERVICE_UUID: "REPLACE_BOOKING_UUID"
  privateKey: "REPLACE_PRIVATE_KEY"
  publicKey: "REPLACE_PUBLIC_KEY"
```

| Строка | Смысл и происхождение |
|---|---|
| apiVersion и kind | v1 и Secret из списка API |
| metadata.name | app-secret — имя для secretKeyRef |
| metadata.namespace | booking совпадает с пространством Pod |
| type | Opaque допускает произвольные пары. Для TLS и реестра существуют специализированные типы |
| stringData | Исходные текстовые значения, включая текст ключей, который само приложение затем декодирует |
| POSTGRES_USER | postgres выбран по OWNER в init.sql |
| POSTGRES_PASSWORD | Новый пароль учебной базы. Один источник для сервера и клиентов |
| RABBIT_MQ_USER | Отдельная учётная запись для клиентов из других Pod |
| RABBIT_MQ_PASSWORD | Второй независимый пароль |
| GATEWAY_SERVICE_UUID | Значение gateway-service.uuid из настроек приложения |
| BOOKING_SERVICE_UUID | Значение booking-service.uuid для внутренних вызовов |
| privateKey | Текст ключа подписи без символов продолжения строк |
| publicKey | Соответствующий ключ проверки подписи |

## Как заполнить рабочую копию без ручного переноса ключей

Ниже упражнение для учебных properties с записями вида имя=значение и продолжениями через обратную косую черту. Для настоящей системы выпускают новые ключи вне репозитория. Проверь, что рабочей копии ещё нет. Если она есть, сохрани её и переходи к проверкам. При повторной генерации пароли изменились бы, а уже созданные пользователи в хранилищах остались бы со старыми паролями.

```bash
python3 - <<'PY'
from pathlib import Path
import re, secrets, json

root = Path('services/booking-service/src/main/resources')
raw = (root / 'application.properties').read_text()
lines = re.sub(r'\\\r?\n[ \t]*', '', raw).splitlines()
props = dict(line.split('=', 1) for line in lines if '=' in line)
values = {
    'POSTGRES_PASSWORD': secrets.token_hex(20),
    'RABBIT_PASSWORD': secrets.token_hex(20),
    'GATEWAY_UUID': props['gateway-service.uuid'],
    'BOOKING_UUID': props['booking-service.uuid'],
    'PRIVATE_KEY': props['privateKey'],
    'PUBLIC_KEY': props['publicKey'],
}
template = Path('k8s/00-secret.example.yaml').read_text()
for key, value in values.items():
    if not value.strip() or '${' in value:
        raise ValueError(key)
    template = template.replace('"REPLACE_' + key + '"', json.dumps(value))
if 'REPLACE_' in template:
    raise ValueError('Check template')
out = Path.home() / '.k8s-booking/00-secret.yaml'
out.touch(mode=0o600, exist_ok=False)
out.write_text(template)
PY
```

python3 - читает программу из стандартного ввода. Кавычки вокруг PY запрещают Bash подставлять переменные. Последний PY должен стоять в начале строки. Path открывает файлы, re.sub убирает перенос с обратной косой чертой и отступ. split с числом 1 делит только по первому знаку равенства и сохраняет хвост Base64. token_hex создаёт две независимые случайные строки. json.dumps добавляет совместимые с YAML кавычки. touch создаёт файл с правами 600 и останавливается, если он уже есть. При KeyError сверь имена свойств. Не присылай содержимое файла.

## Проверь и примени только заполненную копию

```bash
kubectl apply --dry-run=client -f ~/.k8s-booking/00-secret.yaml
kubectl apply --dry-run=server -f ~/.k8s-booking/00-secret.yaml
kubectl apply -f ~/.k8s-booking/00-secret.yaml
kubectl get secret app-secret -n booking
kubectl describe secret app-secret -n booking
```

-f задаёт файл, client проверяет подготовку запроса, server проверяет обращение к API. Только третья строка сохраняет Secret. Ожидай Opaque и DATA 8. describe показывает названия и размеры. Подробное сравнение байтов — в этапе 9.

```mermaid
graph LR
  accTitle: Путь одного поля
  S[app-secret] --> K[POSTGRES_PASSWORD]
  K --> R[secretKeyRef]
  R --> E[Окружение контейнера]
  E --> J[Spring Boot]
```

```yaml
env:
  - name: POSTGRES_PASSWORD
    valueFrom:
      secretKeyRef:
        name: app-secret
        key: POSTGRES_PASSWORD
```

Внешнее name — имя в процессе, valueFrom включает ссылку, secretKeyRef задаёт источник, name внутри ссылки выбирает объект, key — его поле. Для UUID задай явную связь в properties при сборке, например `gateway-service.uuid=${GATEWAY_SERVICE_UUID}`. При готовом образе проверь, что версия Spring распознаёт переопределение. Создание объекта без подключения к Pod не меняет настройки.

## Перед следующим шагом

Нарисуй путь одного пароля до клиента и до сервера. Назови две причины отказа при существующем Secret.

**Вопрос для защиты.** Почему DATA 8 ещё не доказывает вход в БД?
