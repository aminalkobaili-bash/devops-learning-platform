**Этап 2 · Практикум по Kubernetes**

Как перенести приложение в другое окружение без сборки нового образа? Отдели адреса и порты от исполняемого кода. Проследим одно значение от файла Spring до контейнера.

## Что такое ConfigMap и зачем он нужен?

Представь, что разработчик записал в приложение фиксированный адрес.

```properties
spring.datasource.url=jdbc:postgresql://192.168.1.15:5432/users_db
```

Сегодня всё работает. Завтра базу перенесли на другую машину. Если строка встроена в JAR и её нельзя переопределить, ради одного адреса придётся заново собрать приложение, собрать образ и доставить его на узел.

**ConfigMap** — объект Kubernetes, который хранит несекретные настройки в виде пар «ключ — значение». Программа получает настройки при запуске. Один образ можно запускать в разных окружениях.

| Параметр | Учебное окружение | Тестовое окружение |
|---|---|---|
| POSTGRES_HOST | database | database-test |
| POSTGRES_PORT | 5432 | 5432 |
| POSTGRES_DB | users_db | users_test |

```mermaid
graph LR
  accTitle: Разные настройки одного образа
  I[Образ Session] --> A[Учебный Pod]
  I --> B[Тестовый Pod]
  C[ConfigMap учебный] --> A
  D[ConfigMap тестовый] --> B
  A --> E[users_db]
  B --> F[users_test]
  %% booking-flat
  style I fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style A fill:#6d28d9,stroke:#6d28d9,color:#fff
  style B fill:#0e7490,stroke:#0e7490,color:#fff
  style C fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style D fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style E fill:#2563eb,stroke:#2563eb,color:#fff
  style F fill:#047857,stroke:#047857,color:#fff
```

### Откуда инженер узнаёт, что записать?

В properties ищем **имена, которые ожидает код**. В SQL ищем имена баз. В конфигурации предыдущего запуска ищем договорённость между приложениями. Имена будущих Service выбираем сами с учётом этих зависимостей. Если придумать красивое имя переменной, которое никто не читает, приложение её проигнорирует.

```mermaid
graph LR
  accTitle: Разделение ответственности
  P[application.properties] --> A[Список параметров]
  D[Compose и SQL] --> A
  A --> C[ConfigMap]
  A --> S[Secret]
  C --> H[Хосты и порты]
  S --> K[Пароли и ключи]
  %% booking-flat
  style P fill:#2563eb,stroke:#2563eb,color:#fff
  style A fill:#6d28d9,stroke:#6d28d9,color:#fff
  style D fill:#0e7490,stroke:#0e7490,color:#fff
  style C fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style S fill:#b91c1c,stroke:#b91c1c,color:#fff
  style H fill:#2563eb,stroke:#2563eb,color:#fff
  style K fill:#047857,stroke:#047857,color:#fff
```

## Откуда берутся значения
### Шаг 1. Разобрать один реальный адрес

Почему первое знакомство с ConfigMap начинаем с Session?

```bash
grep -E 'server\.port|spring\.datasource\.url' services/session-service/src/main/resources/application.properties
```

Приложение уже определило имена параметров. grep -E ищет любой из двух вариантов в одном файле. Раздели server.port и URL базы. Первый порт принимает входящие HTTP-запросы, второй нужен для исходящего соединения.

### Шаг 2. Расширить поиск на семь приложений

Все ли сервисы слушают 8081?

```bash
grep -H '^server\.port=' services/*/src/main/resources/application.properties
```

-H показывает путь каждого совпадения. Звёздочка подставляет каталоги сервисов. Проверь диапазон 8081–8087 и сохрани соответствие с именами.

### Шаг 3. Отделить переменные запуска от переменных сборки

Почему здесь нет MAVEN_PROJECTBASEDIR?

```bash
grep -hoE '\$\{[A-Z_]+\}' services/*/src/main/resources/application.properties | sort -u
```

-h скрывает путь, -o оставляет только подстановку, -E включает шаблон. Поскольку поиск ограничен application.properties, скрипты Maven не попадают в список. sort -u оставляет уникальные имена.

### Шаг 4. Найти значения для POSTGRES_DB

Почему это имя одно, а баз шесть?

```bash
grep '^CREATE DATABASE' services/database/init.sql
```

В SQL найди все CREATE DATABASE. Клиент Session получит users_db, клиент Hotel — hotels_db. Ключ переменной внутри двух контейнеров может называться одинаково.

### Где проверить, что очередь действительно нужна обоим сервисам?

```bash
grep 'RABBIT_MQ' services/booking-service/src/main/resources/application.properties
```

Первая команда выбирает параметры отправителя. Обрати внимание на queue.name и fanout.exchange.

```bash
grep 'RABBIT_MQ' services/report-service/src/main/resources/application.properties
```

Теперь читаем настройки получателя. grep с одним шаблоном не требует -E. В обоих случаях ищи подстановки RABBIT_MQ_QUEUE_NAME и RABBIT_MQ_EXCHANGE. Если в файле хранятся значения паролей, не публикуй этот вывод.

| Где хранить | Какие параметры |
|---|---|
| ConfigMap | HOST, PORT, QUEUE_NAME и EXCHANGE |
| Secret | USER и PASSWORD |

### Шаг 5. Восстановить договорённость клиентов RabbitMQ

Что именно записывать в QUEUE_NAME и EXCHANGE?

```bash
grep -E 'RABBIT_MQ_QUEUE_NAME|RABBIT_MQ_EXCHANGE' docker-compose.yml
```

Если Compose лежит в другом проекте, подставь его путь перед запуском. Проверь обе секции, Booking и Report. Ожидаются одинаковые booking_queue и booking_exchange. При отсутствии Compose задай согласованные имена обоим клиентам.

**Попробуй объяснить без терминала.** Если в properties записано только имя переменной, откуда приложение в итоге узнает конкретный адрес базы? Следующий пример связывает эту строку с переменными из Pod.

```properties
spring.datasource.url=jdbc:postgresql://${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}
```

jdbc обозначает интерфейс подключения Java, postgresql выбирает драйвер. Двоеточие отделяет порт, косая черта — базу. Для Session получится jdbc:postgresql://database:5432/users_db.

```mermaid
graph LR
  accTitle: Как Spring получает адрес базы
  C[ConfigMap] --> E[Переменные контейнера]
  E --> J[Spring Boot]
  J --> D[database на 5432]
  D --> U[users_db]
  %% booking-flat
  style C fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style E fill:#6d28d9,stroke:#6d28d9,color:#fff
  style J fill:#0e7490,stroke:#0e7490,color:#fff
  style D fill:#047857,stroke:#047857,color:#fff
  style U fill:#047857,stroke:#047857,color:#fff
```

## Почему database

Имя согласовано с командой запуска образа. Внутри своего Pod localhost указывает на него самого. IP Pod может поменяться. Стабильное имя даёт Service. В booking достаточно database. Полное имя при стандартном домене кластера — database.booking.svc.cluster.local. Здесь svc обозначает сервисы.

```mermaid
graph LR
  accTitle: Сначала DNS, затем соединение
  A[Session] -->|Запрос имени| B[CoreDNS]
  B -->|ClusterIP| A
  A -->|TCP 5432| C[Service database]
  C --> D[Pod PostgreSQL]
  %% booking-flat
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style B fill:#6d28d9,stroke:#6d28d9,color:#fff
  style C fill:#0e7490,stroke:#0e7490,color:#fff
  style D fill:#b45309,stroke:#b45309,color:#fff
```

## Напиши k8s/00-configmap.yaml

### Шаг 6. Узнать тип и версию объекта

Почему пишем именно v1?

```bash
kubectl api-resources | grep -i configmap
```

api-resources запрашивает список типов у API. grep -i игнорирует регистр. В строке configmaps прочитай по порядку короткое имя cm, версию v1, принадлежность пространству true и вид ConfigMap.

### Шаг 7. Начать манифест

Зачем нужен отдельный файл?

```bash
nano k8s/00-configmap.yaml
```

nano открывает путь для редактирования. Вставляй блок ниже с пробелами. Ctrl+O записывает файл, Enter подтверждает имя, Ctrl+X закрывает редактор.

**Как сохранить файл.** Имя 00-configmap.yaml помогает сортировать документы. Номер не задаёт порядок запуска. После ввода YAML нажми Ctrl+O, Enter и Ctrl+X.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
  namespace: booking
data:
  # PostgreSQL
  POSTGRES_HOST: "database"
  POSTGRES_PORT: "5432"
  USERS_DB: "users_db"
  HOTELS_DB: "hotels_db"
  RESERVATIONS_DB: "reservations_db"
  PAYMENTS_DB: "payments_db"
  BALANCES_DB: "balances_db"
  STATISTICS_DB: "statistics_db"
  # RabbitMQ
  RABBIT_MQ_HOST: "rabbitmq"
  RABBIT_MQ_PORT: "5672"
  RABBIT_MQ_QUEUE_NAME: "booking_queue"
  RABBIT_MQ_EXCHANGE: "booking_exchange"
  SESSION_SERVICE_HOST: "session-service"
  SESSION_SERVICE_PORT: "8081"
  HOTEL_SERVICE_HOST: "hotel-service"
  HOTEL_SERVICE_PORT: "8082"
  BOOKING_SERVICE_HOST: "booking-service"
  BOOKING_SERVICE_PORT: "8083"
  PAYMENT_SERVICE_HOST: "payment-service"
  PAYMENT_SERVICE_PORT: "8084"
  LOYALTY_SERVICE_HOST: "loyalty-service"
  LOYALTY_SERVICE_PORT: "8085"
  REPORT_SERVICE_HOST: "report-service"
  REPORT_SERVICE_PORT: "8086"
```

| Поле | Почему здесь это значение |
|---|---|
| apiVersion и kind | Версия схемы и вид объекта из api-resources |
| metadata | Начало вложенного блока описания объекта |
| name | app-config выбираем сами. На него ссылается Pod |
| namespace | booking должен совпасть с пространством Pod |
| data | Словарь текстовых значений. Порты в кавычках, иначе YAML распознает числа |
| POSTGRES_HOST и PORT | Имя Service из проверки ENTRYPOINT и порт PostgreSQL |
| USERS_DB и HOTELS_DB | Имена из SQL для пользователей и отелей |
| RESERVATIONS_DB и PAYMENTS_DB | Бронирования и платежи |
| BALANCES_DB и STATISTICS_DB | Баланс лояльности и статистика |
| RABBIT_MQ_HOST и PORT | Имя Service брокера и порт AMQP |
| QUEUE_NAME и EXCHANGE | Имена из Compose. Сверь их у отправителя и получателя |
| SESSION_SERVICE_HOST и PORT | DNS session-service, Service принимает 8081 по настройке server.port |
| HOTEL_SERVICE_HOST и PORT | DNS hotel-service, Service принимает 8082 по настройке server.port |
| BOOKING_SERVICE_HOST и PORT | DNS booking-service, Service принимает 8083 по настройке server.port |
| PAYMENT_SERVICE_HOST и PORT | DNS payment-service, Service принимает 8084 по настройке server.port |
| LOYALTY_SERVICE_HOST и PORT | DNS loyalty-service, Service принимает 8085 по настройке server.port |
| REPORT_SERVICE_HOST и PORT | DNS report-service, Service принимает 8086 по настройке server.port |

Два пробела показывают вложенность. После двоеточия перед значением нужен пробел. # начинает комментарий. Не повторяй ключи. Gateway слушает 8087, но в этом примере клиенты не читают GATEWAY_SERVICE_HOST.

## Прочитаем YAML сверху вниз

```yaml
apiVersion: v1
kind: ConfigMap
```

Первая строка выбирает версию API для этого объекта. Это не версия установленного Kubernetes. Вторая строка отвечает на вопрос «Что создаём?». Замена ConfigMap на Deployment потребовала бы другой версии API и другой структуры.

| Вид объекта | apiVersion |
|---|---|
| Pod, Service, ConfigMap, Secret, Namespace | v1 |
| Deployment, StatefulSet | apps/v1 |
| Job | batch/v1 |
| Ingress | networking.k8s.io/v1 |

```yaml
metadata:
  name: app-config
  namespace: booking
```

metadata открывает блок сведений об объекте. Два пробела указывают на вложенность. Имя app-config выбрали мы. Изменишь его здесь — измени и ссылку в шаблоне Pod. Имя booking взяли из предыдущего урока. При поиске по configMapRef kubelet использует пространство своего Pod.

```mermaid
graph LR
  accTitle: Какой app-config увидит Pod
  P[Pod в booking] --> R[configMapRef]
  R -->|В том же пространстве| B[app-config в booking]
  R -.->|Ссылка недоступна| D[app-config в default]
  %% booking-flat
  style P fill:#2563eb,stroke:#2563eb,color:#fff
  style R fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style B fill:#0e7490,stroke:#0e7490,color:#fff
  style D fill:#047857,stroke:#047857,color:#fff
```

```yaml
data:
  POSTGRES_HOST: "database"
  POSTGRES_PORT: "5432"
```

data открывает словарь. До двоеточия идёт имя ключа. Справа находится значение, которое получит приложение. database пришло из скрипта ожидания. 5432 — порт PostgreSQL. Если убрать кавычки вокруг 5432, YAML может распознать число. Для data требуются строки.

### Зачем нужны четыре параметра RabbitMQ?

```mermaid
graph LR
  accTitle: Адрес брокера и путь сообщения
  B[Booking] -->|rabbitmq на 5672| M[Брокер]
  M --> X[booking_exchange]
  X --> Q[booking_queue]
  Q --> R[Report]
  %% booking-flat
  style B fill:#2563eb,stroke:#2563eb,color:#fff
  style M fill:#6d28d9,stroke:#6d28d9,color:#fff
  style X fill:#b45309,stroke:#b45309,color:#fff
  style Q fill:#047857,stroke:#047857,color:#fff
  style R fill:#047857,stroke:#047857,color:#fff
```

HOST и PORT нужны для соединения. EXCHANGE выбирает, куда опубликовать событие. QUEUE_NAME определяет очередь, которую слушает получатель. Совпадающий адрес ещё не гарантирует доставку, если два модуля договорились о разных очередях.

### Три параметра для одного соединения

```mermaid
graph LR
  accTitle: Из каких частей складывается JDBC
  A[POSTGRES_HOST] --> D[database]
  B[POSTGRES_PORT] --> E[5432]
  C[POSTGRES_DB] --> F[users_db]
  D --> G[Строка JDBC]
  E --> G
  F --> G
  G --> H[(PostgreSQL)]
  %% booking-flat
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style D fill:#6d28d9,stroke:#6d28d9,color:#fff
  style B fill:#0e7490,stroke:#0e7490,color:#fff
  style E fill:#047857,stroke:#047857,color:#fff
  style C fill:#b45309,stroke:#b45309,color:#fff
  style F fill:#2563eb,stroke:#2563eb,color:#fff
  style G fill:#6d28d9,stroke:#6d28d9,color:#fff
  style H fill:#b45309,stroke:#b45309,color:#fff
```

Уже можно ответить на вопрос из начала практикума. Session слушает входящие HTTP-запросы на 8081 и открывает исходящее соединение на database по порту 5432. Если поменять эти числа местами, приложение попытается говорить с базой через HTTP-порт.

## Почему нет общего POSTGRES_DB

У шести клиентов одно имя переменной и шесть разных значений. Вставь этот фрагмент в описание контейнера Session, когда дойдёшь до Deployment.

```yaml
env:
  - name: POSTGRES_DB
    valueFrom:
      configMapKeyRef:
        name: app-config
        key: USERS_DB
```

env начинает список. Дефис открывает один элемент. Первое name называет переменную процесса, valueFrom берёт значение по ссылке. configMapKeyRef выбирает ключ из ConfigMap, вложенное name называет объект, key указывает его поле.

```mermaid
graph LR
  accTitle: Одинаковая переменная, разные базы
  A[USERS_DB] --> S[Session]
  S --> U[POSTGRES_DB = users_db]
  B[HOTELS_DB] --> H[Hotel]
  H --> D[POSTGRES_DB = hotels_db]
  %% booking-flat
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style S fill:#6d28d9,stroke:#6d28d9,color:#fff
  style U fill:#0e7490,stroke:#0e7490,color:#fff
  style B fill:#047857,stroke:#047857,color:#fff
  style H fill:#b45309,stroke:#b45309,color:#fff
  style D fill:#047857,stroke:#047857,color:#fff
```

## Проверь перед записью
### Шаг 8. Прочитать то, что сохранили

Что попадёт на сервер?

```bash
cat k8s/00-configmap.yaml
```

cat выводит файл. Проверь отступы под metadata и data. Если заметил пароль, убери его из ConfigMap до применения.

### Шаг 9. Проверить файл на клиенте

Что означает dry run?

```bash
kubectl apply --dry-run=client -f k8s/00-configmap.yaml
```

apply готовит создание или изменение. -f указывает путь. --dry-run=client не сохраняет ресурс. Для нового объекта ожидай created (dry run).

| Часть команды | Как читать |
|---|---|
| kubectl | Обращаемся к Kubernetes через клиент |
| apply | Сопоставляем описанное состояние с существующим |
| --dry-run | Выполняем пробное применение без сохранения |
| =client | Пробную обработку выполняет клиент |
| -f | Короткая форма --filename |
| k8s/00-configmap.yaml | Путь от текущего каталога к манифесту |

### Шаг 10. Проверить правила сервера

Почему одной локальной проверки недостаточно?

```bash
kubectl apply --dry-run=server -f k8s/00-configmap.yaml
```

--dry-run=server отправляет запрос на API. Сервер проверит схему и правила доступа без записи объекта. При Forbidden проверь контекст и разрешения.

### Шаг 11. Сохранить объект

Какая строка впервые меняет кластер?

```bash
kubectl apply -f k8s/00-configmap.yaml
```

Здесь нет --dry-run. created означает новое создание, configured — изменение, unchanged — совпадение с текущим состоянием. Ни один из ответов не означает запуск приложения.

### Шаг 12. Посчитать ключи

Можно ли быстро заметить пропущенные настройки?

```bash
kubectl get cm -n booking
```

cm — сокращение configmaps. -n booking ограничивает запрос. В строке app-config ищи DATA 24. Если видишь 22, сначала сверь очередь и обменник RabbitMQ.

### Шаг 13. Выбрать один ConfigMap

Чем запрос отличается от предыдущего?

```bash
kubectl get configmap app-config -n booking
```

После типа мы указали имя app-config. Теперь системный kube-root-ca.crt не попадёт в вывод.

### Шаг 14. Сверить значения

Почему число 24 ещё не доказывает правильность?

```bash
kubectl describe configmap app-config -n booking
```

describe раскрывает содержимое обычного ConfigMap. Проверь database, 5432, имена баз и порт каждого клиента. Опечатка не меняет количество записей.

### Шаг 15. Посмотреть объект глазами API

Откуда появились дополнительные поля?

```bash
kubectl get cm app-config -n booking -o yaml
```

Параметр -o выбирает формат, yaml показывает сохранённый объект. uid и resourceVersion добавил сервер. Не переноси их в исходный шаблон.

### Шаг 16. Получить ровно одно поле

Как проверить хост в скрипте?

```bash
kubectl get cm app-config -n booking -o jsonpath='{.data.POSTGRES_HOST}'
```

Фигурные скобки ограничивают выражение JSONPath. .data выбирает словарь, .POSTGRES_HOST — ключ. Ожидается database без кавычек. При пустом результате проверь регистр.

**Образец проверки**

```text
NAME               DATA
app-config         24
kube-root-ca.crt   1
```

24 = 2 параметра PostgreSQL + 6 имён баз + 4 параметра RabbitMQ + 12 настроек шести клиентов. kube-root-ca.crt — отдельный системный ConfigMap.

```mermaid
graph LR
  accTitle: Что сохраняет apply
  Y[YAML] --> K[kubectl]
  K -->|dry-run client| L[Пробная обработка]
  K --> A[API server]
  A -->|dry-run server| V[Проверка]
  A -->|apply| E[etcd]
  %% booking-flat
  style Y fill:#2563eb,stroke:#2563eb,color:#fff
  style K fill:#6d28d9,stroke:#6d28d9,color:#fff
  style L fill:#0e7490,stroke:#0e7490,color:#fff
  style A fill:#047857,stroke:#047857,color:#fff
  style V fill:#b45309,stroke:#b45309,color:#fff
  style E fill:#047857,stroke:#047857,color:#fff
```

Пока нет ни базы, ни соединения. При изменении ConfigMap переменные уже запущенного процесса сохраняют прежние значения. Для обновления окружения нужен новый Pod.

## Перед следующим шагом

Объясни происхождение 24 ключей и предскажи строку JDBC для Hotel.

**Вопрос для защиты.** Как Hotel получает свою базу?
