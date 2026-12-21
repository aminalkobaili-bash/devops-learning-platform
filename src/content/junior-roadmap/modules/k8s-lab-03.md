**Этап 3 · Практикум по Kubernetes**

Адрес базы уже известен. Теперь клиенту и серверу нужны согласованные учётные данные. Когда адрес правильный, а пароль отличается хотя бы на один байт, TCP работает, но вход завершается ошибкой.

## Что такое Secret и какую проблему он решает?

В прошлом уроке Session узнал, куда отправить запрос. Теперь PostgreSQL спрашивает, кто подключается. Ответ состоит из имени пользователя и пароля. Если выдать пароль всем, кто читает обычные настройки, мы потеряем контроль над доступом.

**Secret** — объект Kubernetes для передачи конфиденциальных данных. В нашем примере сервер использует пароль при создании пользователя, а клиент предъявляет его при подключении. Оба должны получить одно значение.

```mermaid
graph LR
  accTitle: Почему пароль нужен двум контейнерам
  A[Secret app-secret] --> K[POSTGRES_PASSWORD]
  K --> D[PostgreSQL при инициализации]
  K --> S[Session при подключении]
  S -->|Вход| D
  %% booking-flat
  style A fill:#b91c1c,stroke:#b91c1c,color:#fff
  style K fill:#6d28d9,stroke:#6d28d9,color:#fff
  style D fill:#b45309,stroke:#b45309,color:#fff
  style S fill:#047857,stroke:#047857,color:#fff
```

| Что сравнить | ConfigMap | Secret |
|---|---|---|
| Назначение | Адреса, порты, имена очередей | Учётные данные и ключи |
| data в YAML | Строковые значения | Байты в представлении Base64 |
| stringData | Нет | Можно передать исходный текст |
| Одна переменная в контейнере | configMapKeyRef | secretKeyRef |
| Все ключи через envFrom | configMapRef | secretRef |
| Подключение как файлы | Да | Да |

### Почему не выдать каждому контейнеру сразу все ключи?

Представь утечку из процесса RabbitMQ. Если ему передали весь app-secret, вместе с его паролем могли раскрыться ключ подписи и пароль PostgreSQL. Поэтому на практике выделяют секреты по потребителям. В нашем учебном примере один объект, но для каждого контейнера выбираем отдельные поля.

### UUID, логин и JWT отвечают на разные вопросы

Когда клиент входит в систему, Session проверяет данные пользователя. Когда сервис обращается к соседнему сервису, учебный код дополнительно сверяет UUID отправителя. Подпись JWT позволяет обнаружить изменение подписанной части токена. Она не скрывает содержимое токена.

```mermaid
graph LR
  accTitle: Как сервис принимает решение
  G[Gateway] -->|Запрос с UUID| H[Hotel]
  H --> M{UUID совпадает?}
  M -->|Да| A[Дальнейшая проверка]
  M -->|Нет| X[Отказ в доступе]
  %% booking-flat
  style G fill:#2563eb,stroke:#2563eb,color:#fff
  style H fill:#6d28d9,stroke:#6d28d9,color:#fff
  style M fill:#0e7490,stroke:#0e7490,color:#fff
  style A fill:#047857,stroke:#047857,color:#fff
  style X fill:#b91c1c,stroke:#b91c1c,color:#fff
```

```mermaid
graph LR
  accTitle: Кто подписывает и кто проверяет
  P[Данные пользователя] --> T[Подпись JWT]
  K[Приватный ключ] --> T
  T --> J[Токен]
  J --> V[Проверка подписи]
  U[Публичный ключ] --> V
  V --> D{Подпись верна?}
  D -->|Да| E[Проверка срока и прав]
  D -->|Нет| X[Отклонить токен]
  %% booking-flat
  style P fill:#2563eb,stroke:#2563eb,color:#fff
  style T fill:#6d28d9,stroke:#6d28d9,color:#fff
  style K fill:#b91c1c,stroke:#b91c1c,color:#fff
  style J fill:#047857,stroke:#047857,color:#fff
  style V fill:#b45309,stroke:#b45309,color:#fff
  style U fill:#2563eb,stroke:#2563eb,color:#fff
  style D fill:#6d28d9,stroke:#6d28d9,color:#fff
  style E fill:#0e7490,stroke:#0e7490,color:#fff
  style X fill:#b91c1c,stroke:#b91c1c,color:#fff
```

```mermaid
graph LR
  accTitle: Как собирается подключение
  C[ConfigMap] -->|Хост и порт| P[Контейнер]
  S[Secret] -->|Логин и пароль| P
  S --> D[PostgreSQL]
  P -->|JDBC| D
  %% booking-flat
  style C fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style P fill:#6d28d9,stroke:#6d28d9,color:#fff
  style S fill:#b91c1c,stroke:#b91c1c,color:#fff
  style D fill:#b45309,stroke:#b45309,color:#fff
```

## Base64 на безобидном примере

### Шаг 1. Закодировать строку с переносом

Почему у правильного на вид пароля может оказаться лишний байт?

```bash
echo "hello" | base64
```

echo выводит текст и перевод строки. Через вертикальную черту эти байты получает base64. Ожидай aGVsbG8K. Последняя буква появилась из-за отличия исходных данных.

### Шаг 2. Убрать лишний байт

Что изменится, если напечатать только пять букв?

```bash
echo -n "hello" | base64
```

-n отключает перенос в echo. Результат aGVsbG8= отличается от первой строки. Знак равенства в конце относится к представлению Base64. Не обрезай его вручную.

### Шаг 3. Восстановить исходный текст

Можно ли считать такую запись защищённой?

```bash
echo -n "aGVsbG8=" | base64 --decode
```

--decode или -d декодирует вход. Получишь hello без пароля для расшифровки. Значит, данные Secret нельзя публиковать даже после кодирования.

echo обычно добавляет перенос строки. Поэтому сначала получишь aGVsbG8K, а с -n получишь aGVsbG8=. Вертикальная черта передаёт байты в следующую программу. --decode или -d выполняет обратное преобразование. Сравни длину исходных строк. В пароле перенос стал бы лишним символом.

```mermaid
graph LR
  accTitle: Преобразование обратимо
  A[hello] -->|base64| B[aGVsbG8=]
  B -->|decode| C[hello]
  %% booking-flat
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style B fill:#6d28d9,stroke:#6d28d9,color:#fff
  style C fill:#047857,stroke:#047857,color:#fff
```

В data передают уже закодированные байты. В stringData пишут текст, и API преобразует его в data. При чтении объекта через API увидишь data. Base64 не шифрует. Право get на Secret позволяет прочитать содержимое. Ограничивай доступ через RBAC, для хранения в etcd отдельно настраивают шифрование. Не публикуй вывод -o yaml, историю команд с паролями, файл Secret или токен Postman.

## Два способа записи одного и того же секрета

Это два примера для чтения. Для приложения создадим отдельный объект ниже.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: example-secret
type: Opaque
data:
  PASSWORD: aGVsbG8=
```

Когда мы выбираем data, ответственность за кодирование лежит на нас. Если записать сюда hello, сервер не получит корректную строку Base64.

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: example-secret
type: Opaque
stringData:
  PASSWORD: "hello"
```

Теперь API получает обычный текст. После сохранения оба варианта дадут одинаковые байты. Если передать значение aGVsbG8= в stringData, приложению придут буквальные символы aGVsbG8=. Пароль станет другим.

```mermaid
graph LR
  accTitle: Когда происходит кодирование
  A[hello] -->|Кодируем сами| B[data]
  A -->|Передаём строку| C[stringData]
  C --> K[API Kubernetes]
  B --> K
  K --> S[Одинаковые байты Secret]
  %% booking-flat
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style B fill:#6d28d9,stroke:#6d28d9,color:#fff
  style C fill:#0e7490,stroke:#0e7490,color:#fff
  style K fill:#047857,stroke:#047857,color:#fff
  style S fill:#b91c1c,stroke:#b91c1c,color:#fff
```

### Почему type называется Opaque?

Тип определяет ожидаемое содержимое объекта. Opaque — общий вариант для произвольного набора ключей.

| Тип | Когда он пригодится |
|---|---|
| Opaque | Учётные данные разных приложений, идентификаторы |
| kubernetes.io/tls | Сертификат и закрытый ключ TLS |
| kubernetes.io/dockerconfigjson | Доступ к закрытому реестру образов |
| kubernetes.io/basic-auth | Пара username и password |
| kubernetes.io/ssh-auth | Ключ SSH |
| kubernetes.io/service-account-token | Специальный тип токена сервисной учётной записи |

В нашем случае нет одной стандартной пары полей. Приложение ожидает восемь разных значений.

```mermaid
graph LR
  accTitle: Как распределяются восемь ключей
  S[app-secret] --> D[PostgreSQL]
  S --> M[RabbitMQ]
  S --> A[Межсервисные запросы]
  S --> J[JWT]
  D --> U[POSTGRES_USER]
  D --> P[POSTGRES_PASSWORD]
  M --> R[RABBIT_MQ_USER]
  M --> W[RABBIT_MQ_PASSWORD]
  A --> G[GATEWAY_SERVICE_UUID]
  A --> B[BOOKING_SERVICE_UUID]
  J --> K[privateKey]
  J --> V[publicKey]
  %% booking-flat
  style S fill:#b91c1c,stroke:#b91c1c,color:#fff
  style D fill:#b45309,stroke:#b45309,color:#fff
  style M fill:#b45309,stroke:#b45309,color:#fff
  style A fill:#047857,stroke:#047857,color:#fff
  style J fill:#b45309,stroke:#b45309,color:#fff
  style U fill:#2563eb,stroke:#2563eb,color:#fff
  style P fill:#6d28d9,stroke:#6d28d9,color:#fff
  style R fill:#b45309,stroke:#b45309,color:#fff
  style W fill:#b45309,stroke:#b45309,color:#fff
  style G fill:#b45309,stroke:#b45309,color:#fff
  style B fill:#2563eb,stroke:#2563eb,color:#fff
  style K fill:#6d28d9,stroke:#6d28d9,color:#fff
  style V fill:#047857,stroke:#047857,color:#fff
```

| Модуль в примере | Gateway UUID | Booking UUID | Пара JWT в properties |
|---|---|---|---|
| Session | Нет | Нет | Да |
| Hotel | Да | Да | Да |
| Booking | Да | Да | Да |
| Payment | Да | Да | Да |
| Loyalty | Да | Да | Да |
| Report | Да | Да | Да |
| Gateway | Да | Нет | Нет |

Наличие ключа в файле ещё не доказывает, что процессу нужен доступ к нему. Проверь его использование в Java. В рабочей системе закрытый ключ подписи должен получать только компонент, которому действительно нужно подписывать токены.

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

### Шаг 4. Найти ключи без раскрытия

Почему поиск переменных через доллар не показал UUID?

```bash
grep -HoE '^(gateway-service\.uuid|booking-service\.uuid|privateKey|publicKey)' services/*/src/main/resources/application.properties
```

-H сохраняет имя файла, -o ограничивает вывод совпадением, -E включает альтернативы в скобках. Сопоставляются имена до знака равенства. Ищи оба uuid в Booking и пару ключей в Session.

### Шаг 5. Проверить версию Secret

Какие первые строки нужны в YAML?

```bash
kubectl api-resources | grep -i secret
```

api-resources показывает зарегистрированные виды. grep -i ищет без учёта регистра. В строке secrets ищи v1, true и Secret. Это объект конкретного пространства имён.

-H показывает имя файла, -o выводит только имя параметра, -E включает варианты. Шаблон заканчивается до знака равенства. В примере Gateway читает свой UUID, Session содержит пару ключей, в Booking есть все четыре свойства. Для другого приложения сначала проверь этот контракт.

## Шаблон и локальная копия

### Шаг 6. Отделить шаблон от рабочей копии

Почему недостаточно поставить точку перед именем файла?

```bash
mkdir -p ~/.k8s-booking
```

mkdir -p создаёт недостающие каталоги. Тильда обозначает домашнюю папку пользователя WSL. Точка лишь скрывает имя в обычном ls. Файл остаётся вне каталога с Git.

### Шаг 7. Настроить права каталога

Кому можно открывать рабочую копию?

```bash
chmod 700 ~/.k8s-booking
```

chmod меняет режим доступа. Первая цифра 7 даёт владельцу чтение, запись и проход. Два нуля отбирают доступ у группы и остальных обычных пользователей.

### Шаг 8. Проверить, что права применились

Что означает первая буква d?

```bash
ls -ld ~/.k8s-booking
```

-l показывает права, -d запрашивает сам каталог. Ищи drwx------. Владелец должен совпадать с результатом whoami.

| Обозначение | Чьи права | Как читать |
|---|---|---|
| d | Тип объекта | Каталог |
| rwx | Владелец | 4 за чтение, 2 за запись, 1 за проход |
| --- | Группа | 0 |
| --- | Остальные | 0 |

Вместе получаем 700. Для обычного файла достаточно 600, потому что его не нужно запускать как программу.

### Шаг 9. Написать только шаблон

Как сохранить манифест для повторного использования?

```bash
nano k8s/00-secret.example.yaml
```

nano открывает файл в k8s. Здесь оставь REPLACE_… в точности как показано. Ctrl+O, Enter и Ctrl+X. Не применяй этот файл даже ради пробы подключения.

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

### Как проверить права, не показывая пароль

```bash
ls -l ~/.k8s-booking/00-secret.yaml
```

В начале строки ожидай -rw-------. Это обычный файл, владельцу разрешены чтение и запись. Если рабочая копия создавалась вручную и права шире, выполни следующую команду.

```bash
chmod 600 ~/.k8s-booking/00-secret.yaml
```

Шестёрка означает 4 за чтение и 2 за запись. Два нуля закрывают доступ для группы и остальных пользователей. Изменение прав не удаляет копии, ранее попавшие в Git или журналы.

## Проверь и примени только заполненную копию

### Шаг 10. Проверить подготовленный запрос

Как убедиться, что Bash выбрал именно рабочую копию?

```bash
kubectl apply --dry-run=client -f ~/.k8s-booking/00-secret.yaml
```

В пути после -f должна стоять домашняя папка ~/.k8s-booking. --dry-run=client подготавливает объект без записи. Успех не доказывает правильность содержимого ключей.

### Шаг 11. Проверить разрешения

Можно ли отправить Secret на этот API?

```bash
kubectl apply --dry-run=server -f ~/.k8s-booking/00-secret.yaml
```

--dry-run=server передаёт содержимое серверу даже без сохранения. Сначала убедись, что текущий контекст относится к твоему учебному кластеру.

### Шаг 12. Сохранить Secret

Куда попадут восемь значений?

```bash
kubectl apply -f ~/.k8s-booking/00-secret.yaml
```

apply читает заполненный файл. namespace уже задан в metadata. Ожидай secret/app-secret created при первом запуске. Если приложение уже работает, его окружение от этого не обновится.

### Шаг 13. Проверить тип и количество

Что можно показать на скриншоте?

```bash
kubectl get secret app-secret -n booking
```

get выводит имя, тип, DATA и AGE. Должны быть app-secret, Opaque и 8. Не добавляй -o yaml.

### Шаг 14. Проверить имена и размеры

Можно ли обнаружить пустое значение без его вывода?

```bash
kubectl describe secret app-secret -n booking
```

describe показывает имена ключей и размер в байтах. Нулевой размер требует проверки. Совпадение размеров ещё не означает равенство содержимого.

**Что мы пока не проверили?** Наличие восьми записей не доказывает совпадение их значений с локальным файлом. Подробное сравнение байтов — в этапе 9.

```mermaid
graph LR
  accTitle: Путь одного поля
  S[app-secret] --> K[POSTGRES_PASSWORD]
  K --> R[secretKeyRef]
  R --> E[Окружение контейнера]
  E --> J[Spring Boot]
  %% booking-flat
  style S fill:#b91c1c,stroke:#b91c1c,color:#fff
  style K fill:#6d28d9,stroke:#6d28d9,color:#fff
  style R fill:#b91c1c,stroke:#b91c1c,color:#fff
  style E fill:#047857,stroke:#047857,color:#fff
  style J fill:#047857,stroke:#047857,color:#fff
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
