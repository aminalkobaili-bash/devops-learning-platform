**Этап 6 · Практикум по Kubernetes**

Бронирование и подготовка статистики могут выполняться в разное время. Отправитель публикует событие в обменник. Связь с очередью определяет, куда попадёт событие. Получатель читает очередь.

```mermaid
graph LR
  accTitle: Маршрут события
  B[Booking] -->|AMQP 5672| X[booking_exchange]
  X -->|Привязка| Q[booking_queue]
  Q --> R[Report]
```

## Два набора имён

В клиентском коде логин читается из RABBIT_MQ_USER. Образ брокера ждёт RABBITMQ_DEFAULT_USER. Ссылка secretKeyRef позволяет взять значение под одним именем и передать его под другим. Используй отдельную учётную запись, поскольку guest обычно ограничен локальными подключениями.

Сохрани пример в k8s/02-rabbitmq.yaml. Это временный учебный брокер без постоянного тома. При замене Pod его состояние может исчезнуть. Для сохранности нужны стабильное имя узла, хранилище и настройки долговечности очередей и сообщений.
```yaml
apiVersion: v1
kind: Service
metadata:
  name: rabbitmq
  namespace: booking
spec:
  selector:
    app: rabbitmq
  ports:
    - port: 5672
      targetPort: 5672
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rabbitmq
  namespace: booking
spec:
  replicas: 1
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: rabbitmq
  template:
    metadata:
      labels:
        app: rabbitmq
    spec:
      containers:
        - name: rabbitmq
          image: rabbitmq:4-management
          ports:
            - containerPort: 5672
          env:
            - name: RABBITMQ_DEFAULT_USER
              valueFrom:
                secretKeyRef:
                  name: app-secret
                  key: RABBIT_MQ_USER
            - name: RABBITMQ_DEFAULT_PASS
              valueFrom:
                secretKeyRef:
                  name: app-secret
                  key: RABBIT_MQ_PASSWORD
          readinessProbe:
            exec:
              command: ["rabbitmq-diagnostics", "-q", "check_port_connectivity"]
            periodSeconds: 5
            timeoutSeconds: 4
```
Service выбирает app=rabbitmq и передаёт AMQP с порта 5672 на 5672. Интерфейс управления на 15672 клиентам не нужен. Deployment поддерживает одну реплику. matchLabels совпадает с labels шаблона. Тег management включает панель управления. Два элемента env назначают пользователю и паролю имена образа из одного Secret. При первом запуске брокер создаёт пользователя. Простая смена Secret не меняет уже существующую учётную запись.

readinessProbe.exec проверяет доступность портов каждые пять секунд. timeoutSeconds ограничивает отдельную проверку. Если она постоянно не успевает, посмотри события и длительность запуска диагностики.

```mermaid
graph LR
  accTitle: Один секрет и разные имена
  K[RABBIT_MQ_USER] --> D[RABBITMQ_DEFAULT_USER]
  D --> S[Брокер]
  K --> C[Клиент Booking]
  C --> S
```

```bash
kubectl apply --dry-run=server -f k8s/02-rabbitmq.yaml
kubectl apply -f k8s/02-rabbitmq.yaml
kubectl rollout status deployment/rabbitmq -n booking --timeout=180s
kubectl exec -n booking deployment/rabbitmq -- rabbitmq-diagnostics -q ping
kubectl exec -n booking deployment/rabbitmq -- rabbitmqctl list_queues name messages consumers
```

После проверки и записи дождись готовности. exec выполняет команду после -- в Pod, -q сокращает вывод, ping проверяет отклик узла. list_queues показывает имена, число сообщений и подписчиков. До запуска приложений очередь может отсутствовать. Повтори после запуска Booking и Report. При ACCESS_REFUSED сверь пользователя, виртуальный хост и права, не печатая пароль.

## Перед следующим шагом

Сравни число consumers до и после запуска Report.

**Вопрос для защиты.** Почему ping проходит, а отчёты не появляются?
