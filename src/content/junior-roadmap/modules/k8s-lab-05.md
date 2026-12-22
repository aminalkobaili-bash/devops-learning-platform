**Этап 5 · Практикум по Kubernetes**

## Сначала теория · Как связаны хранилище, процесс и сеть

У работающей базы три независимые потребности. Контроллер создаёт Pod с процессом, PVC связывает Pod с хранилищем, Service даёт клиентам постоянный адрес. Отказ одного звена возможен при исправности двух других.

## В проекте · Собираем сервер из трёх уже подготовленных объектов

Ты уже знаешь, как Session назовёт сервер. Теперь нужно создать именно такой адрес. Перед редактированием YAML проверь, что к запуску всё готово.

```bash
kubectl get cm app-config db-init -n booking
kubectl describe secret app-secret -n booking
```

get запрашивает два объекта одного типа по именам. describe показывает, какие ключи может получить контейнер. Найди POSTGRES_USER и POSTGRES_PASSWORD. Пароль перепечатывать в Deployment не нужно.

| Что берём из предыдущих уроков | Куда переносим | Что сломается при ошибке |
|---|---|---|
| Значение POSTGRES_HOST из app-config | metadata.name объекта Service, вручную | Клиент не найдёт database |
| Оба ключа из app-secret | env контейнера PostgreSQL через secretKeyRef | Контейнер не получит учётные данные |
| db-init и ключ init.sql | volumes и volumeMounts | Сервер может запуститься без шести баз |

Важная деталь — Kubernetes не подставляет переменные из ConfigMap в metadata.name. Мы сами сверяем имя Service с адресом в настройках клиента.

## Разбираем по шагам

Путь клиента начинается с имени database. Путь данных начинается с тома. Проверь их по отдельности, чтобы отличить проблему DNS от проблемы диска.

## Что должно пережить замену Pod?

Представь, что пользователь создал бронирование, а через минуту контейнер аварийно завершился. Контроллер запустит приложение заново. Кто вернёт записанные данные?

**Том** даёт контейнеру место для файлов. В этом примере отдельный постоянный том хранит каталог PostgreSQL. PVC — заявка приложения на такое хранилище. PV — ресурс кластера, представляющий выделенное хранилище. StorageClass описывает, как его предоставлять.

```mermaid
graph LR
  accTitle: Почему новый Pod увидит старые таблицы
  A[Первый Pod] --> C[Заявка pg-data]
  B[Новый Pod] --> C
  C --> V[PersistentVolume]
  V --> D[Файлы PostgreSQL]
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style C fill:#6d28d9,stroke:#6d28d9,color:#fff
  style B fill:#0e7490,stroke:#0e7490,color:#fff
  style V fill:#047857,stroke:#047857,color:#fff
  style D fill:#b45309,stroke:#b45309,color:#fff
```

Обрати внимание на два разных пути. В /docker-entrypoint-initdb.d лежит инструкция первого запуска. В /var/lib/postgresql/data для выбранного образа лежит результат работы базы. Сохранить инструкцию недостаточно, чтобы восстановить записи клиентов. Постоянный том также не заменяет резервную копию.

**Перед практикой.** Попробуй объяснить, почему у нас три разных имени — pg-data, database и postgres. Первое найдёшь в ссылке на диск, второе в JDBC, третье в имени контроллера.

## Подготовь хранилище

### Шаг 1. Найти поставщика хранилища

Кто создаст диск по запросу PVC?

```bash
kubectl get storageclass
```

get storageclass перечисляет классы кластера. Найди default. Если его нет, выбери существующий подходящий storageClassName или подготовь совместимый том. Имя класса нельзя угадать по имени профиля.

### Шаг 2. Подготовить три объекта

Зачем столько документов для одного сервера?

```bash
nano k8s/01-postgres.yaml
```

nano откроет общий файл. PVC просит место, Service даёт адрес, Deployment запускает процесс. Между документами оставь ровно одну строку из трёх дефисов. Сохрани весь файл перед проверкой.

Ищи класс с пометкой default. Без него запрос хранилища может остаться Pending. В учебном примере использован PostgreSQL 15. Для другой версии проверь путь данных. Запиши в начало файла следующий документ.

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: pg-data
  namespace: booking
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
---
```

PersistentVolumeClaim запрашивает хранилище. Имя pg-data понадобится в claimName. ReadWriteOnce допускает запись с одного узла, что само по себе не запрещает два Pod на нём. requests.storage просит один гибибайт. --- разделяет документы в одном файле. Ниже допиши Service и Deployment.

```mermaid
graph LR
  accTitle: Сеть и диск PostgreSQL
  A[Клиент] --> B[Service database]
  B --> P[Pod postgres]
  C[db-init] --> P
  P --> V[PVC pg-data]
  V --> D[Том данных]
  style A fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style B fill:#6d28d9,stroke:#6d28d9,color:#fff
  style P fill:#0e7490,stroke:#0e7490,color:#fff
  style C fill:#047857,stroke:#047857,color:#fff
  style V fill:#b45309,stroke:#b45309,color:#fff
  style D fill:#047857,stroke:#047857,color:#fff
```

```yaml
apiVersion: v1
kind: Service
metadata:
  name: database
  namespace: booking
spec:
  selector:
    app: postgres
  ports:
    - port: 5432
      targetPort: 5432
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: postgres
  namespace: booking
spec:
  replicas: 1
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: postgres
  template:
    metadata:
      labels:
        app: postgres
    spec:
      containers:
        - name: postgres
          image: postgres:15
          ports:
            - containerPort: 5432
          env:
            - name: POSTGRES_USER
              valueFrom:
                secretKeyRef:
                  name: app-secret
                  key: POSTGRES_USER
            - name: POSTGRES_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: app-secret
                  key: POSTGRES_PASSWORD
          readinessProbe:
            exec:
              command: ["pg_isready", "-h", "127.0.0.1", "-U", "postgres"]
            periodSeconds: 5
            timeoutSeconds: 4
          volumeMounts:
            - name: init-sql
              mountPath: /docker-entrypoint-initdb.d/init.sql
              subPath: init.sql
            - name: storage
              mountPath: /var/lib/postgresql/data
      volumes:
        - name: init-sql
          configMap:
            name: db-init
        - name: storage
          persistentVolumeClaim:
            claimName: pg-data
```
## Как читать вложенность

| Поля | Зачем нужны |
|---|---|
| Service, metadata.name, namespace | Имя database для клиентов внутри booking |
| spec.selector.app | Находит Pod с меткой app=postgres. Имя Deployment может отличаться от DNS |
| ports, port, targetPort | Список портов, вход Service и порт процесса. По умолчанию тип ClusterIP |
| apps/v1, Deployment | API контроллера, который поддерживает шаблон Pod |
| replicas, strategy.type | Одна желаемая копия. Recreate при обновлении сначала останавливает старую |
| selector.matchLabels и template.metadata.labels | Контроллер должен узнавать свои Pod по тем же меткам |
| template.spec.containers | Список процессов в Pod. name — имя контейнера, image — образ с тегом |
| containerPort | Описывает порт процесса, не запускает слушатель |
| env и secretKeyRef | Две ссылки на логин и пароль из app-secret, без выдачи ключей JWT |
| readinessProbe.exec.command | Запускает проверку внутри контейнера. pg_isready с -h проверяет TCP локально, -U задаёт роль |
| periodSeconds, timeoutSeconds | Проба каждые пять секунд, четыре секунды на попытку |
| volumeMounts, mountPath, subPath | Подключить один файл init.sql и отдельный каталог данных |
| volumes, configMap.name, claimName | Связать локальные имена с объектами db-init и pg-data |

## Проверяй от диска к базе

### Шаг 3. Проверить документы

Какие три имени ожидаем в ответе?

```bash
kubectl apply --dry-run=server -f k8s/01-postgres.yaml
```

--dry-run=server проверяет запросы без записи. Сверь pg-data, database и postgres. Корректный YAML ещё не означает наличие свободного тома.

### Шаг 4. Запустить PostgreSQL

Когда начинает работать init.sql?

```bash
kubectl apply -f k8s/01-postgres.yaml
```

apply создаёт ресурсы из -f. Затем контроллер создаёт Pod. После подключения пустого тома точка входа образа обработает SQL. Команда может вернуться раньше окончания инициализации.

### Шаг 5. Проверить хранилище

Почему Pod может оставаться Pending?

```bash
kubectl get pvc -n booking
```

pvc сокращает persistentvolumeclaims. В строке pg-data ищи Bound. При Pending изучи kubectl describe pvc pg-data -n booking. Режим WaitForFirstConsumer ожидает назначения Pod узлу.

### Шаг 6. Дождаться готовности

Что, если терминал замер на несколько секунд?

```bash
kubectl rollout status deployment/postgres -n booking --timeout=180s
```

rollout status наблюдает Deployment postgres. --timeout=180s ограничивает ожидание клиента. По истечении времени кластер продолжит попытки. Проверь Events до повторного apply.

### Шаг 7. Проверить процесс

Как отличить недоступность БД от отсутствия конкретной базы?

```bash
kubectl exec -n booking deployment/postgres -- pg_isready -U postgres
```

exec выбирает Pod контроллера. После -- начинается команда контейнера. pg_isready с -U postgres проверяет отклик сервера. Ищи accepting connections.

### Шаг 8. Открыть каталог баз

Как убедиться, что отработали все шесть CREATE DATABASE?

```bash
kubectl exec -n booking deployment/postgres -- psql -U postgres -d postgres -c '\l'
```

psql — клиент PostgreSQL. -U задаёт роль, -d выбирает существующую базу postgres. После -c идёт команда клиента, обратная косая черта и строчная l. Помимо шести прикладных имён нормальны postgres и системные шаблоны.

**Отдельная проверка.** Локальный запуск psql внутри Pod не подтверждает доступ клиента с паролем из соседнего Pod. Если список баз неполный, начни с `kubectl logs -n booking deployment/postgres` и проверь инициализацию до любых изменений тома.

## Сверка результата по именам

| База | Кто подключится | Ключ из app-config |
|---|---|---|
| users_db | Session | USERS_DB |
| hotels_db | Hotel | HOTELS_DB |
| reservations_db | Booking | RESERVATIONS_DB |
| payments_db | Payment | PAYMENTS_DB |
| balances_db | Loyalty | BALANCES_DB |
| statistics_db | Report | STATISTICS_DB |

Если видишь только postgres и две template-базы, процесс запустился, а прикладные базы отсутствуют. Проверь логи самого первого запуска. Перезапуск с тем же томом не заставит образ повторить инициализацию.

## Проверь две разные стороны сервера

```bash
kubectl get endpointslice -n booking -l kubernetes.io/service-name=database
kubectl exec -n booking deployment/postgres -- psql -U postgres -d users_db -c 'SELECT current_database()'
```

-l оставляет список целей Service database. Во второй строке после -- запускается клиент внутри контейнера. -d users_db выбирает уже прикладную базу, а -c отправляет один запрос. Ожидай адрес цели и ответ users_db. Если адрес есть, а база отсутствует, проверь инициализацию. Такой локальный запрос ещё не проверяет пароль из Java-контейнера.

## Перед следующим шагом

Найди в YAML три места с app: postgres и объясни роль каждого.

**Вопрос для защиты.** Почему Service database может выбирать Pod postgres?
