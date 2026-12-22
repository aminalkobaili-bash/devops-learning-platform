**Этап 3 · Практикум по Kubernetes**

## Сначала теория · Secret и окружение контейнера

Объект Secret хранит именованные значения в одном пространстве имён. Когда Kubernetes запускает Pod, kubelet читает ссылки из описания контейнера. Он может передать отдельное значение как переменную окружения или подключить данные файлами. Программа внутри контейнера читает переменную или файл привычным способом. Ей не требуется обращаться к Kubernetes API.

## В проекте · Как один пароль попадает в два разных приложения

Представь, что ты открываешь Postman и вводишь логин пользователя сайта. Запрос приходит в Session. Чтобы найти этого пользователя, Session обращается к базе users_db. **В этой цепочке два разных входа.** Пользователь входит на сайт. Сама программа входит в PostgreSQL под ролью базы. Пароль сайта нельзя подставлять в POSTGRES_PASSWORD.

В предыдущем уроке мы положили в app-config адрес database и порт 5432. Этого хватает, чтобы найти сервер. Теперь выясним, какие данные Session предъявит серверу. Из каталога src выполни две команды. Первая покажет имена подстановок в коде, вторая — три уже известные настройки подключения без пароля.

```bash
grep -oE '\$\{POSTGRES_[A-Z_]+\}' services/session-service/src/main/resources/application.properties | sort -u
```

grep ищет текст. Флаг -o оставляет только совпавший фрагмент, -E позволяет описать повторяющиеся символы. Одинарные кавычки защищают знак доллара от Bash. sort -u убирает повторы.

```bash
kubectl get cm app-config -n booking -o jsonpath='{.data.POSTGRES_HOST}{" "}{.data.POSTGRES_PORT}{" "}{.data.USERS_DB}{"\n"}'
```

cm — сокращение ConfigMap. -n booking выбирает пространство имён. После -o jsonpath указаны ровно три поля, пробелы между ними и перевод строки. В примере получится `database 5432 users_db`.

### Сопоставь два результата

| Что ищет Session | Что мы передадим | Где это определено |
|---|---|---|
| POSTGRES_HOST | database | app-config → POSTGRES_HOST |
| POSTGRES_PORT | 5432 | app-config → POSTGRES_PORT |
| POSTGRES_DB | users_db | app-config → USERS_DB, под другим именем |
| POSTGRES_USER | Роль postgres | app-secret → POSTGRES_USER |
| POSTGRES_PASSWORD | Пароль этой роли | app-secret → POSTGRES_PASSWORD |

**Именно две последние строки объясняют, зачем мы сейчас изучаем Secret.** Имя app-secret выбрали мы. Имя переменной POSTGRES_PASSWORD продиктовано приложением. Восемь полей — выбор для нашего примера. Kubernetes не требует ни этого имени, ни этого числа.

### Что делает один фрагмент YAML

Прочитай этот фрагмент сейчас. Вставлять его в файл Secret не нужно. На этапах 5 и 7 он окажется в описании контейнеров двух разных Deployment.

```yaml
env:
  - name: POSTGRES_PASSWORD
    valueFrom:
      secretKeyRef:
        name: app-secret
        key: POSTGRES_PASSWORD
```

| Строка | Как прочитать её от лица kubelet |
|---|---|
| env | Подготовить окружение запускаемого процесса |
| - name | Назвать переменную внутри контейнера POSTGRES_PASSWORD |
| valueFrom | Получить её значение из указанного источника |
| secretKeyRef | Найти одно поле Secret в том же пространстве имён |
| name | Открыть объект app-secret |
| key | Взять из него поле POSTGRES_PASSWORD |

Сначала прочитай снизу вверх. По последним двум строкам ты находишь источник, по первой строке name узнаёшь, что увидит программа. Если переименовать только key в DB_PASSWORD, Kubernetes будет искать другой ключ. Если поменять только верхнее name, ключ найдётся, но Spring продолжит искать прежнюю переменную.

| Когда | Кто читает значение | Что делает |
|---|---|---|
| Сейчас, этап 3 | API Kubernetes | Сохраняет Secret. Приложение пока не запускается |
| Этап 5 | Контейнер PostgreSQL | При первой инициализации пустого хранилища задаёт пароль роли |
| Этап 7 | Контейнер Session | Подставляет пароль в настройки подключения Spring |
| Этап 11 | Ты через Postman | Проверяешь вход пользователя, который зависит от работающего соединения с БД |

Смена Secret не меняет пароль внутри уже инициализированной базы автоматически. Поэтому для этого упражнения создаём рабочую копию один раз и сохраняем её.

### Для чего оставшиеся шесть полей

RabbitMQ нужны свой пользователь и пароль. Для проверки внутренних запросов приложение использует два UUID. Для подписи и проверки JWT нужны два ключа. Дальше разберём, кто читает каждое из этих полей.

**Зачем сейчас Base64?** В задании на проверку нам понадобится сравнить полученные от API байты с исходным значением. Сначала потренируемся на слове hello, затем вернёмся к файлам проекта.

## Разбираем по шагам

Адрес базы уже известен. Теперь клиенту и серверу нужны согласованные учётные данные. Когда адрес правильный, а пароль отличается хотя бы на один байт, TCP работает, но вход завершается ошибкой.

## Что такое Secret и какую проблему он решает?

В прошлом уроке мы подготовили адрес для Session. Теперь PostgreSQL спрашивает, кто подключается. Ответ состоит из имени пользователя и пароля. Если выдать пароль всем, кто читает обычные настройки, мы потеряем контроль над доступом.

**Secret** — объект Kubernetes для передачи конфиденциальных данных. В нашем примере сервер использует пароль при создании пользователя, а клиент предъявляет его при подключении. Оба должны получить одно значение.

```mermaid
graph LR
  accTitle: Почему пароль нужен двум контейнерам
  A[Secret app-secret] --> K[POSTGRES_PASSWORD]
  K --> D[PostgreSQL при инициализации]
  K --> S[Session при подключении]
  S -->|Вход| D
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

## Где остановиться сегодня

После применения рабочей копии выполни безопасную проверку имён полей.

```bash
kubectl get secret app-secret -n booking -o go-template='{{range $key, $value := .data}}{{println $key}}{{end}}'
```

-o go-template задаёт формат ответа. range перебирает пары внутри data, println выводит только имя. Значения не попадают на экран. Сверь восемь имён с шаблоном. При NotFound проверь namespace и шаг применения. Если ключа нет, исправь источник до запуска потребителя.

**На этом этапе достаточно проверить наличие объекта и имена полей.** Не ищи сейчас Pod Session и не запускай PostgreSQL ради проверки Secret. Сначала подготовим файл, который создаст users_db.

## Перед следующим шагом

Нарисуй путь одного пароля до клиента и до сервера. Назови две причины отказа при существующем Secret.

**Вопрос для защиты.** Почему DATA 8 ещё не доказывает вход в БД?
