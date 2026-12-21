**Этап 2 · Практикум по Kubernetes**

Как перенести приложение в другое окружение без сборки нового образа? Отдели адреса и порты от исполняемого кода. Проследим одно значение от файла Spring до контейнера.

## Откуда берутся значения
```bash
grep -E 'server\.port|spring\.datasource\.url' services/session-service/src/main/resources/application.properties
grep -H '^server\.port=' services/*/src/main/resources/application.properties
grep -hoE '\$\{[A-Z_]+\}' services/*/src/main/resources/application.properties | sort -u
grep '^CREATE DATABASE' services/database/init.sql
grep -E 'RABBIT_MQ_QUEUE_NAME|RABBIT_MQ_EXCHANGE' docker-compose.yml
```

Последняя команда нужна, если сохранился Compose-файл. Укажи его путь. grep выбирает строки, -H добавляет имя файла, -h скрывает его, -o оставляет совпадение. -E позволяет перечислять варианты через |. ^ привязывает поиск к началу строки, обратный слеш перед точкой задаёт буквальную точку. + требует хотя бы один символ. sort -u сортирует и удаляет дубликаты. Поиск во всех файлах через -r захватит ещё и переменные сборки MAVEN_PROJECTBASEDIR и WRAPPER_LAUNCHER.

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
```

## Напиши k8s/00-configmap.yaml

```bash
kubectl api-resources | grep -i configmap
nano k8s/00-configmap.yaml
```

api-resources перечисляет поддерживаемые API, -i игнорирует регистр. В строке configmaps увидишь короткое имя cm, версию v1, признак принадлежности пространству имён true и тип ConfigMap. nano открывает редактор. Для сохранения нажми Ctrl+O, Enter, затем Ctrl+X. Префикс 00 помогает человеку сортировать файлы. Kubernetes не выводит из него зависимости.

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
```

## Проверь перед записью
```bash
cat k8s/00-configmap.yaml
kubectl apply --dry-run=client -f k8s/00-configmap.yaml
kubectl apply --dry-run=server -f k8s/00-configmap.yaml
kubectl apply -f k8s/00-configmap.yaml
kubectl get cm -n booking
kubectl get configmap app-config -n booking
kubectl describe configmap app-config -n booking
kubectl get cm app-config -n booking -o yaml
kubectl get cm app-config -n booking -o jsonpath='{.data.POSTGRES_HOST}'
```

cat показывает файл. apply создаёт или обновляет объект из файла после -f. client выполняет пробную обработку клиентом, server проверяет запрос на API без сохранения. Последующий обычный apply сохраняет объект. get показывает сводку, describe раскрывает значения. -o задаёт вид вывода, yaml возвращает весь объект, jsonpath выбирает одно поле. Ожидаем database и 24 ключа (2 + 6 + 4 + 12). kube-root-ca.crt — отдельный системный объект.

```mermaid
graph LR
  accTitle: Что сохраняет apply
  Y[YAML] --> K[kubectl]
  K -->|dry-run client| L[Пробная обработка]
  K --> A[API server]
  A -->|dry-run server| V[Проверка]
  A -->|apply| E[etcd]
```

Пока нет ни базы, ни соединения. При изменении ConfigMap переменные уже запущенного процесса сохраняют прежние значения. Для обновления окружения нужен новый Pod.

## Перед следующим шагом

Объясни происхождение 24 ключей и предскажи строку JDBC для Hotel.

**Вопрос для защиты.** Как Hotel получает свою базу?
