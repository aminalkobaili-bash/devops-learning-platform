**Этап 7 · Практикум по Kubernetes**

Начни с Session. Если один сервис не может подключиться к БД, шесть похожих ошибок только усложнят поиск причины.

## Убедись, что образ доступен узлу

```bash
docker build -t session-service:v1 services/session-service
minikube -p labe image load session-service:v1
minikube -p labe image ls | grep session-service
```

Первую строку используй при наличии Dockerfile и подготовленного JAR. Пример сборки есть в этапе 13. -t задаёт имя и версию. Последний путь задаёт контекст для COPY. Если образ уже скачан, вместо build можно присвоить ему локальное имя командой `docker tag session-service:latest session-service:v1`. Для реестра добавь владельца к исходному имени. image load переносит образ в профиль -p, image ls проверяет доступность. Docker на компьютере и узел могут иметь разные хранилища. Повтори для каждого образа.

```mermaid
graph LR
  accTitle: Два пути к одному Pod
  D[Deployment] --> R[ReplicaSet]
  R -->|Поддерживает одну копию| P[Pod]
  S[Service] -->|По меткам| P
  P --> C[Контейнер]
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

```bash
kubectl apply --dry-run=server -f k8s/10-session-service.yaml
kubectl apply -f k8s/10-session-service.yaml
kubectl rollout status deployment/session-service -n booking --timeout=180s
kubectl logs -n booking deployment/session-service --tail=40
```

-f выбирает файл. После пробной проверки запиши оба объекта, дождись готовности и прочти последние 40 строк. При ошибке переходи к диагностике в этапах 8–9.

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

```bash
kubectl apply -f k8s/11-hotel-service.yaml
kubectl apply -f k8s/12-payment-service.yaml
kubectl apply -f k8s/13-loyalty-service.yaml
kubectl apply -f k8s/14-report-service.yaml
kubectl apply -f k8s/15-booking-service.yaml
kubectl apply -f k8s/16-gateway-service.yaml
```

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
```

## Перед следующим шагом

Собери карту замены полей для Hotel. Найди все места, где должен измениться порт.

**Вопрос для защиты.** Почему одного envFrom с app-config мало?
