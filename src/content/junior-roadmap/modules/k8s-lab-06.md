**Этап 6 · Практикум по Kubernetes**

## Сначала теория · Брокер сообщений и состояние очереди

Брокер принимает сообщения от отправителя и передаёт их получателю. В Kubernetes процесс брокера работает в Pod, а клиент находит его через Service. Сам Kubernetes не создаёт обменники и подписки. Их объявляют приложение или администратор брокера.

## В проекте · Как Booking и Report договорятся о доставке

После записи бронирования Booking публикует событие. Report должен получить именно это событие. Прежде чем запускать брокер, сверь, что обе программы используют одинаковые настройки.

```bash
grep -HE '^(queue.name|fanout.exchange)=' services/{booking,report}-service/src/main/resources/application.properties
kubectl get cm app-config -n booking -o jsonpath='{.data.RABBIT_MQ_EXCHANGE}{" "}{.data.RABBIT_MQ_QUEUE_NAME}{"\n"}'
```

Bash разворачивает фигурные скобки в два пути. -H сохраняет имя файла, -E позволяет искать два свойства. Вторая команда показывает будущие значения этих свойств. Ожидай booking_exchange и booking_queue.

Осталось дать клиентам доступ к брокеру. Сервер и клиенты читают разные имена переменных. Ссылка на одно поле Secret позволит передать им одно значение, сохраняя имена, которые ждут программы.

## Разбираем по шагам

Бронирование и подготовка статистики могут выполняться в разное время. Отправитель публикует событие в обменник. Связь с очередью определяет, куда попадёт событие. Получатель читает очередь.

## Зачем нужна очередь между двумя приложениями?

Пользователь забронировал номер. Система должна записать результат и обновить статистику. Если ждать расчёта всей статистики прямо внутри HTTP-запроса, медленный отчёт задержит ответ клиенту. Очередь позволяет разделить эти работы по времени.

| Термин | Роль | В этом приложении |
|---|---|---|
| Producer | Публикует событие | Booking |
| Exchange | Направляет сообщение по правилам | booking_exchange |
| Binding | Связывает очередь с обменником | Правило доставки |
| Queue | Хранит ожидающие сообщения | booking_queue |
| Consumer | Получает и обрабатывает | Report |

**Fanout** отправляет копию сообщения в каждую привязанную очередь. Если к одной очереди подключены два получателя, они обычно делят работу. Это отличается от двух отдельных очередей, привязанных к одному обменнику.

```mermaid
graph LR
  accTitle: Один обменник, две независимые очереди
  P[Событие] --> E[Fanout]
  E --> A[Очередь отчётов]
  E --> B[Очередь уведомлений]
  A --> R[Report]
  B --> N[Уведомления]
  style P fill:#2563eb,stroke:#2563eb,color:#fff
  style E fill:#6d28d9,stroke:#6d28d9,color:#fff
  style A fill:#b45309,stroke:#b45309,color:#fff
  style B fill:#b45309,stroke:#b45309,color:#fff
  style R fill:#b45309,stroke:#b45309,color:#fff
  style N fill:#047857,stroke:#047857,color:#fff
```

Вторая очередь на схеме нужна для объяснения, создавать её в упражнении не требуется. Если Report остановлен, существующая очередь может продолжить принимать сообщения. Если очередь вообще не была создана и привязана, ожидать такого поведения нельзя.

```mermaid
graph LR
  accTitle: Маршрут события
  B[Booking] -->|AMQP 5672| X[booking_exchange]
  X -->|Привязка| Q[booking_queue]
  Q --> R[Report]
  style B fill:#2563eb,stroke:#2563eb,color:#fff
  style X fill:#b45309,stroke:#b45309,color:#fff
  style Q fill:#0e7490,stroke:#0e7490,color:#fff
  style R fill:#047857,stroke:#047857,color:#fff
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
  style K fill:#b45309,stroke:#b45309,color:#fff
  style D fill:#b45309,stroke:#b45309,color:#fff
  style S fill:#0e7490,stroke:#0e7490,color:#fff
  style C fill:#1d4ed8,stroke:#1d4ed8,color:#fff
```

## Прочитай путь пароля по строкам

| Строка | Что означает |
|---|---|
| env | Начало списка переменных контейнера |
| - name: RABBITMQ_DEFAULT_PASS | Именно такое имя читает официальный образ брокера |
| valueFrom | Получить значение из другого объекта |
| secretKeyRef | Обратиться к конкретному ключу Secret |
| name: app-secret | Найти объект в booking |
| key: RABBIT_MQ_PASSWORD | Взять байты из выбранного поля |

В клиентском Pod первое имя меняется на RABBIT_MQ_PASSWORD. Источник остаётся тем же. Поэтому не нужно дважды вводить один пароль.

### Шаг 1. Проверить YAML брокера

Согласованы ли порты до запуска?

```bash
kubectl apply --dry-run=server -f k8s/02-rabbitmq.yaml
```

--dry-run=server проверяет документы из файла -f. Проверь, что Service и Deployment находятся в booking и оба используют app=rabbitmq.

### Шаг 2. Создать брокер

Откуда он узнает логин?

```bash
kubectl apply -f k8s/02-rabbitmq.yaml
```

При apply Deployment описывает Pod. Во время создания контейнера kubelet получает два значения из app-secret. Если имя ключа ошибочно, в Events появится ошибка конфигурации.

### Шаг 3. Дождаться проверки портов

Означает ли Running готовность принимать сообщения?

```bash
kubectl rollout status deployment/rabbitmq -n booking --timeout=180s
```

rollout status ждёт, пока контроллер увидит готовую реплику. --timeout=180s ограничивает ожидание. При тайм-ауте проверь readinessProbe и события Pod.

### Шаг 4. Проверить узел RabbitMQ

Работает ли сам брокер?

```bash
kubectl exec -n booking deployment/rabbitmq -- rabbitmq-diagnostics -q ping
```

exec выполняет внутри выбранного Pod программу после --. -q сокращает вывод. ping проверяет доступность узла для диагностического клиента, без проверки учётных данных Booking.

### Шаг 5. Посчитать подписчиков

Чем отличается пустая очередь от отсутствующей?

```bash
kubectl exec -n booking deployment/rabbitmq -- rabbitmqctl list_queues name messages consumers
```

rabbitmqctl управляет брокером. list_queues выводит выбранные столбцы. name — имя, messages — сообщения, consumers — подписчики. Строка с нулём сообщений отличается от отсутствия строки. Сверь результат до и после запуска Report.

**Если видишь ACCESS_REFUSED**, проверь имя пользователя, виртуальный хост и права. Если соединение отклонено до авторизации, сначала проверь Service и слушатель на 5672.

## Что можно проверить до появления Report

```bash
kubectl get service rabbitmq -n booking
kubectl exec -n booking deployment/rabbitmq -- rabbitmqctl list_users
```

Первая команда показывает порт Service, ожидаем 5672/TCP. Вторая перечисляет пользователей брокера без паролей. Найди booking_user. Отсутствие подписчика до запуска Report ожидаемо. После этапа 7 вернись к list_queues и проверь столбец consumers.

## Перед следующим шагом

Сравни число consumers до и после запуска Report.

**Вопрос для защиты.** Почему ping проходит, а отчёты не появляются?
