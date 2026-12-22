**Этап 7 · Практикум по Kubernetes**

## Сначала теория · Как Kubernetes запускает приложение

Deployment описывает желаемую версию и шаблон Pod. ReplicaSet поддерживает количество копий. kubelet на назначенном узле запускает контейнеры. Service выбирает подходящие Pod по меткам. Создание Service само по себе не запускает программу.

## В проекте · Первое соединение Session с PostgreSQL

Пока у нас есть сервер, шесть баз, брокер и два источника настроек. У этих объектов нет причины самостоятельно запустить Java. В Deployment мы впервые соединяем образ, адреса и пароли в описание одного контейнера.

```bash
kubectl get deployment postgres rabbitmq -n booking
kubectl get svc database rabbitmq -n booking
kubectl get cm app-config -n booking
kubectl get secret app-secret -n booking
```

Каждый get читает состояние в booking. Для двух Deployment ожидай READY 1/1. В списке Service найди database и rabbitmq. Именно поэтому в первой команде написано postgres, а во второй database. Последние две команды проверяют наличие источников переменных.

**Мысленно заполни три пропуска.** Session ожидает POSTGRES_HOST, POSTGRES_DB и POSTGRES_PASSWORD. Хост приходит из envFrom без переименования, для базы через configMapKeyRef выбираем USERS_DB, для пароля используем secretKeyRef. Найди эти три места в YAML ниже. Сначала добейся входа Session в users_db, затем переноси подход на остальные модули.

## Разбираем по шагам

Начни с Session. Если один сервис не может подключиться к БД, шесть похожих ошибок только усложнят поиск причины.

## Что именно мы повторим семь раз?

Каждый модуль должен получить образ, запуститься с правильными настройками и стать доступным по имени. Kubernetes разделяет эти обязанности между разными объектами.

| Объект | На какой вопрос отвечает |
|---|---|
| Deployment | Какая версия и сколько копий нужны? |
| ReplicaSet | Совпадает ли число существующих Pod с желаемым? |
| Pod | Где запущен контейнер и какие настройки он получил? |
| Service | По какому постоянному адресу клиент найдёт готовые копии? |

```mermaid
graph LR
  accTitle: Что происходит после сбоя
  A[Одна желаемая копия] --> B[ReplicaSet]
  B --> C{Есть нужный Pod?}
  C -->|Нет| D[Создать замену]
  C -->|Да| E[Сохранить состояние]
  D --> F[Проверить готовность]
  F --> G[Цель Service]
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style B fill:#6d28d9,stroke:#6d28d9,color:#fff
  style C fill:#0e7490,stroke:#0e7490,color:#fff
  style D fill:#047857,stroke:#047857,color:#fff
  style E fill:#b45309,stroke:#b45309,color:#fff
  style F fill:#2563eb,stroke:#2563eb,color:#fff
  style G fill:#047857,stroke:#047857,color:#fff
```

**Важная разница.** Если внутри живого Pod остановился процесс, kubelet может перезапустить контейнер. Если исчез сам Pod, контроллер ReplicaSet создаст замену с другим именем. По колонке RESTARTS и имени можно понять, какой случай наблюдался.

Начнём с Session. Понадобятся только доступная БД, образ и объекты конфигурации. Если на этом шаге есть ошибка, добавление остальных сервисов затруднит поиск.

## Убедись, что образ доступен узлу

### Шаг 1. Собрать первый образ

Есть ли в каталоге сервиса Dockerfile?

```bash
docker build -t session-service:v1 services/session-service
```

Если уже используешь готовый образ, переходи к присвоению тега. Иначе build собирает контекст из последнего аргумента. -t задаёт имя и версию. Для Dockerfile с COPY target сначала нужен JAR из этапа 13.

### Шаг 2. Доставить образ на узел

Почему образ виден в Docker, но Pod не стартует?

```bash
minikube -p labe image load session-service:v1
```

image load копирует образ в хранилище выбранного профиля. -p labe должен соответствовать кластеру kubectl. Команда не публикует образ в реестре.

### Шаг 3. Сопоставить точный тег

Что будет искать kubelet?

```bash
minikube -p labe image ls | grep session-service
```

image ls показывает образы узла. grep пропускает строки Session. Сверь именно v1. Наличие latest не заменяет нужный тег.

Первую строку используй при наличии Dockerfile и подготовленного JAR. Пример сборки есть в этапе 13. -t задаёт имя и версию. Последний путь задаёт контекст для COPY. Если образ уже скачан, вместо build можно присвоить ему локальное имя командой `docker tag session-service:latest session-service:v1`. Для реестра добавь владельца к исходному имени. image load переносит образ в профиль -p, image ls проверяет доступность. Docker на компьютере и узел могут иметь разные хранилища. Повтори для каждого образа.

```mermaid
graph LR
  accTitle: Два пути к одному Pod
  D[Deployment] --> R[ReplicaSet]
  R -->|Поддерживает одну копию| P[Pod]
  S[Service] -->|По меткам| P
  P --> C[Контейнер]
  style D fill:#2563eb,stroke:#2563eb,color:#fff
  style R fill:#6d28d9,stroke:#6d28d9,color:#fff
  style P fill:#0e7490,stroke:#0e7490,color:#fff
  style S fill:#047857,stroke:#047857,color:#fff
  style C fill:#047857,stroke:#047857,color:#fff
```

## Первый модуль в k8s/10-session-service.yaml

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: session-service
  namespace: booking
spec:
  replicas: 1
  selector:
    matchLabels:
      app: session-service
  template:
    metadata:
      labels:
        app: session-service
    spec:
      containers:
        - name: session-service
          image: session-service:v1
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 8081
          envFrom:
            - configMapRef:
                name: app-config
          env:
            - name: POSTGRES_DB
              valueFrom:
                configMapKeyRef:
                  name: app-config
                  key: USERS_DB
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
            - name: privateKey
              valueFrom:
                secretKeyRef:
                  name: app-secret
                  key: privateKey
            - name: publicKey
              valueFrom:
                secretKeyRef:
                  name: app-secret
                  key: publicKey
          readinessProbe:
            tcpSocket:
              port: 8081
            periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: session-service
  namespace: booking
spec:
  type: NodePort
  selector:
    app: session-service
  ports:
    - port: 8081
      targetPort: 8081
```

| Строки | Как проверить себя |
|---|---|
| apps/v1, Deployment, metadata | Контроллер session-service в booking |
| replicas | Одна желаемая копия. ReplicaSet создаётся автоматически |
| selector.matchLabels, template.metadata.labels | Обе метки app должны совпасть. template описывает будущий Pod |
| containers, name, image | Имя контейнера используется в logs -c. Тег совпадает с image ls |
| imagePullPolicy | IfNotPresent использует локальную копию при наличии. Для нового кода дай новый тег |
| ports.containerPort | Процесс действительно должен слушать 8081 |
| envFrom.configMapRef | Передаёт все ключи app-config с их исходными именами |
| env и valueFrom | Назначают отдельные переменные. USERS_DB превращается в POSTGRES_DB |
| secretKeyRef.name и key | Имя Secret и поле. Клиенту передаются только выбранные значения |
| readinessProbe.tcpSocket | Раз в пять секунд проверяется открытие порта. Для проверки HTTP используй реально существующий маршрут готовности |
| --- и v1 | Начало отдельного объекта Service в базовом API |
| type, selector, ports | NodePort открывает доступ через узел, selector находит Pod, port ведёт к targetPort |

## Сначала докажи, что работает одна цепочка

### Шаг 4. Проверить схему

Почему API интересуют labels до запуска контейнера?

```bash
kubectl apply --dry-run=server -f k8s/10-session-service.yaml
```

При --dry-run=server сервер может отклонить несовместимые selector и template.metadata.labels. Отдельно проверь совпадение selector у Service, этого API за тебя не проверит.

### Шаг 5. Запустить Session

Кто создаст Pod, если в файле нет kind Pod?

```bash
kubectl apply -f k8s/10-session-service.yaml
```

apply создаёт Deployment и Service. Контроллер Deployment формирует ReplicaSet. Его контроллер создаёт недостающую реплику Pod.

### Шаг 6. Дождаться слушателя

Что доказала TCP-проба?

```bash
kubectl rollout status deployment/session-service -n booking --timeout=180s
```

rollout status проверяет готовность контроллера. В нашем шаблоне открытие 8081 ещё не подтверждает успешный вход. После 180 секунд ожидания переходи к событиям.

### Шаг 7. Прочитать запуск Spring

Нет ли ошибки подключения к users_db?

```bash
kubectl logs -n booking deployment/session-service --tail=40
```

logs выбирает Pod через deployment/session-service. --tail=40 ограничивает вывод последними строками. При ошибке подключения проверь имя database и логин до запуска следующих модулей.

-f выбирает файл. После пробной проверки запиши оба объекта, дождись готовности и прочти последние 40 строк. При ошибке переходи к диагностике в этапах 8–9.

## Как прочитать одну реплику глазами контроллера

| Поле | Вопрос |
|---|---|
| spec.replicas | Сколько Pod я хочу оставить после завершения обновления? |
| spec.selector.matchLabels.app | По какой метке узнавать управляемые Pod? |
| spec.template.metadata.labels.app | Получат ли новые Pod эту метку? |
| Service → spec.selector.app | Найдёт ли Service эти Pod? |

Попробуй мысленно заменить только последний session-service на hotel-service. Deployment продолжит поддерживать Session, а Service может отправить запрос к другой программе. Поэтому при копировании файла важно проверить каждое из этих полей отдельно.

## Что поменять для остальных модулей

Сделай отдельный файл для каждого модуля. Согласуй имя, образ, все три метки app, порты процесса, пробы и Service. В имени каждого приложения сохраняй суффикс -service.

| Файл | Порт | Поле для POSTGRES_DB | Дополнения |
|---|---:|---|---|
| 11-hotel-service.yaml | 8082 | HOTELS_DB | Оба UUID |
| 12-payment-service.yaml | 8084 | PAYMENTS_DB | Оба UUID |
| 13-loyalty-service.yaml | 8085 | BALANCES_DB | Оба UUID |
| 14-report-service.yaml | 8086 | STATISTICS_DB | Оба UUID и RabbitMQ |
| 15-booking-service.yaml | 8083 | RESERVATIONS_DB | Оба UUID и RabbitMQ |
| 16-gateway-service.yaml | 8087 | Нет | Только UUID Gateway из Secret |

Для внутренних сервисов замени NodePort на ClusterIP. Для Gateway оставь NodePort, убери переменные БД и ключи JWT из env. В Booking и Report добавь RABBIT_MQ_USER и RABBIT_MQ_PASSWORD через отдельные secretKeyRef. Для обоих UUID повтори шаблон secretKeyRef с соответствующими именами из этапа 3. В исходниках настрой `gateway-service.uuid=${GATEWAY_SERVICE_UUID}` и `booking-service.uuid=${BOOKING_SERVICE_UUID}` там, где эти свойства используются. Для JWT аналогично проверь, что переменные переопределяют значения properties. После изменения исходников пересобери образ. При выдаче закрытого ключа учитывай реальные потребности приложения.

**Перед следующими шестью командами** проверяй каждый файл с --dry-run=server. После каждого apply повторяй проверку готовности со своим именем. Например, сразу после шага 8 введи `kubectl rollout status deployment/hotel-service -n booking --timeout=180s`. Только после успешного результата переходи дальше.

### Шаг 8. Добавить Hotel

Почему его поднимаем до Booking?

```bash
kubectl apply -f k8s/11-hotel-service.yaml
```

В файле 11 должны быть порт 8082 и HOTELS_DB. После apply дождись готовности deployment/hotel-service и проверь доступность базы hotels_db.

### Шаг 9. Добавить Payment

С кем будет связываться Booking при оплате?

```bash
kubectl apply -f k8s/12-payment-service.yaml
```

Проверь 8084 и PAYMENTS_DB. После apply проверь rollout status для deployment/payment-service.

### Шаг 10. Добавить Loyalty

Что будет при случайно скопированном USERS_DB?

```bash
kubectl apply -f k8s/13-loyalty-service.yaml
```

Даже при успешном соединении приложение попадёт в чужую базу. Сверь BALANCES_DB, порт 8085 и готовность deployment/loyalty-service.

### Шаг 11. Запустить получателя сообщений

Почему Report нужен брокер?

```bash
kubectl apply -f k8s/14-report-service.yaml
```

Проверь STATISTICS_DB и два ключа RabbitMQ. После готовности deployment/report-service повтори list_queues. Посмотри, появился ли подписчик.

### Шаг 12. Запустить Booking

Все ли зависимости уже готовы?

```bash
kubectl apply -f k8s/15-booking-service.yaml
```

Сверь RESERVATIONS_DB, адреса Hotel, Payment и Loyalty и настройки брокера. Убедись, что deployment/booking-service готов, до открытия внешней точки входа.

### Шаг 13. Открыть Gateway

Почему здесь нет POSTGRES_DB?

```bash
kubectl apply -f k8s/16-gateway-service.yaml
```

Gateway направляет запросы другим модулям. Сверь NodePort, порт 8087 и адреса клиентов. После готовности deployment/gateway-service переходи к проверке целей Service.

Выполняй по одной строке. Перед каждой проверяй файл через --dry-run=server, после каждой повторяй rollout status с новым именем. Не применяй каталог целиком, там лежит шаблон с заполнителями.

```mermaid
graph LR
  accTitle: Порядок готовности
  D[БД] --> H[Hotel и Payment]
  D --> L[Loyalty]
  H --> B[Booking]
  L --> B
  Q[RabbitMQ] --> B
  Q --> R[Report]
  R --> G[Gateway]
  B --> G
  S[Session] --> G
  style D fill:#b45309,stroke:#b45309,color:#fff
  style H fill:#6d28d9,stroke:#6d28d9,color:#fff
  style L fill:#0e7490,stroke:#0e7490,color:#fff
  style B fill:#047857,stroke:#047857,color:#fff
  style Q fill:#b45309,stroke:#b45309,color:#fff
  style R fill:#2563eb,stroke:#2563eb,color:#fff
  style G fill:#6d28d9,stroke:#6d28d9,color:#fff
  style S fill:#047857,stroke:#047857,color:#fff
```

## Как увидеть, что Deployment действительно ссылается на Secret

```bash
kubectl get deployment session-service -n booking -o jsonpath='{range .spec.template.spec.containers[0].env[*]}{.name}{" <- "}{.valueFrom.secretKeyRef.name}{"/"}{.valueFrom.secretKeyRef.key}{"\n"}{end}'
```

containers[0] берёт первый контейнер. range перебирает его переменные. В выводе найди `POSTGRES_PASSWORD <- app-secret/POSTGRES_PASSWORD`. Для POSTGRES_DB справа будет только разделитель, потому что она ссылается на ConfigMap. Значения паролей не выводятся.

Теперь видно, зачем мы создали Secret до Deployment. Если ссылка верна, но вход не проходит, следующая проверка — события и журнал реального Pod.

## Перед следующим шагом

Собери карту замены полей для Hotel. Найди все места, где должен измениться порт.

**Вопрос для защиты.** Почему одного envFrom с app-config мало?
