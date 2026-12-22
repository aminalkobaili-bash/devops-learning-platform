**Этап 8 · Практикум по Kubernetes**

## Сначала теория · Как Service находит работающую копию

Service задаёт постоянный адрес. По его selector Kubernetes находит Pod с нужными метками и поддерживает сведения об адресах в EndpointSlice. Готовность процесса и правильность маршрута — разные свойства.

## В проекте · Разбери один маршрут от Gateway до Hotel

Пользователь открывает список отелей. Gateway должен дойти до hotel-service по порту 8082. Прежде чем искать ошибку в Java, проследи один запрос по объектам Kubernetes.

```bash
kubectl get svc hotel-service -n booking -o jsonpath='{.spec.selector.app}{" "}{.spec.ports[0].targetPort}{"\n"}'
kubectl get pods -n booking -l app=hotel-service -o wide
kubectl get endpointslice -n booking -l kubernetes.io/service-name=hotel-service
```

Первая строка извлекает значение метки и targetPort первого порта. Во второй -l выбирает Pod по этой метке, а -o wide добавляет IP. В третьей -l выбирает уже другой тип объекта по имени Service.

**Пример чтения.** Если Pod имеет IP 10.244.0.12, ищи этот же адрес в ENDPOINTS и порт 8082 в PORTS. У тебя IP будет свой. Если адресов нет, проверь сначала готовность и метки. Если адрес совпадает, но порт другой, проверь targetPort.

## Разбираем по шагам

Раздели три вопроса. Создался ли объект? Готов ли процесс? Есть ли у Service адрес для пересылки?

## Как инженер локализует ошибку?

Представь, что kubectl get pods показывает Running, а клиент получает ошибку. Начни с трёх адресов и выясни, где именно прерывается путь.

```mermaid
graph LR
  accTitle: Что означает каждый порт
  A[Клиент] -->|Локальный порт 35421| T[Туннель]
  T --> S[Service port 8081]
  S -->|targetPort 8081| P[IP Pod]
  P --> J[Java слушает 8081]
  style A fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style T fill:#6d28d9,stroke:#6d28d9,color:#fff
  style S fill:#0e7490,stroke:#0e7490,color:#fff
  style P fill:#047857,stroke:#047857,color:#fff
  style J fill:#047857,stroke:#047857,color:#fff
```

**EndpointSlice** — объект API со списком сетевых целей. Когда меняется набор Pod, контроллер обновляет этот список. Сетевые компоненты используют эти сведения для доставки пакетов. Читать список удобно, чтобы проверить, кого Kubernetes считает получателем.

| Что ты видишь | Что уже известно | Что проверять дальше |
|---|---|---|
| Нет Deployment | Объект не найден в выбранной области | Контекст, namespace, имя |
| Deployment есть, READY 0/1 | Копия ещё не готова | События Pod |
| Pod готов, адресов нет | Процесс запущен | selector и labels |
| IP совпал, порт отличается | Цель выбрана | targetPort и слушатель приложения |
| HTTP 401 | Получен ответ уровня HTTP | Заголовок авторизации и срок токена |

Попробуй пройти по этой таблице в обратном направлении. Если пришёл 401, начинать с пересоздания базы нет оснований.

```mermaid
graph LR
  accTitle: Где теряется запрос
  C[Клиент] --> S[Service]
  S --> E[EndpointSlice]
  E --> P[Готовый Pod]
  P --> A[Процесс на 8081]
  style C fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style S fill:#6d28d9,stroke:#6d28d9,color:#fff
  style E fill:#0e7490,stroke:#0e7490,color:#fff
  style P fill:#047857,stroke:#047857,color:#fff
  style A fill:#047857,stroke:#047857,color:#fff
```

### Шаг 1. Получить общую картину

Сколько объектов видит API?

```bash
kubectl get deployments,pods,services -n booking
```

Через запятую перечислены три типа без пробелов. У Deployment смотри READY и AVAILABLE, у Pod — READY и RESTARTS, у Service — TYPE и PORT(S). Для девяти модулей с одной копией ожидаем девять прикладных Pod в устойчивом состоянии.

### Шаг 2. Найти IP

Как далее сверить адрес назначения?

```bash
kubectl get pods -n booking -o wide
```

-o wide добавляет столбцы IP и NODE. Запиши IP текущего Session. После замены Pod проверь его заново.

### Шаг 3. Сопоставить метки

Как Service отличает Hotel от Session?

```bash
kubectl get pods -n booking --show-labels
```

--show-labels добавляет пары ключ=значение. Для Session ищи app=session-service. Похожее имя Pod само по себе не участвует в выборе.

### Шаг 4. Наблюдать изменения

Когда Ready становится 1/1?

```bash
kubectl get pods -n booking -w
```

-w означает watch. Терминал продолжает показывать изменения. Заверши просмотр Ctrl+C. Это не остановит приложение.

**Контрольная точка.** Running обозначает фазу Pod, а READY 1/1 говорит, что один контейнер из одного готов. Во время обновления число Pod может временно превысить девять.

## Проверка по именам

### Шаг 5. Уточнить наличие настроек

К какому объекту обращается envFrom?

```bash
kubectl get configmap app-config -n booking
```

get по типу и имени проверяет app-config в booking. Ожидай 24 записи для примера.

### Шаг 6. Разобрать адреса

Правильное ли значение POSTGRES_HOST?

```bash
kubectl describe configmap app-config -n booking
```

describe читает содержимое ConfigMap. Ищи database, затем сравни с именем соответствующего Service.

### Шаг 7. Найти Secret

Есть ли объект в нужном пространстве?

```bash
kubectl get secret app-secret -n booking
```

У app-secret ожидаются тип Opaque и восемь ключей. Secret из default не подходит для ссылки из booking.

### Шаг 8. Проверить ссылку по буквам

Как обнаружить несовпадение имени без печати значения?

```bash
kubectl describe secret app-secret -n booking
```

В describe сравни имена с key в secretKeyRef. Регистр важен. Проверь, что размер не равен нулю.

### Шаг 9. Найти текущую реплику

Почему старое имя Pod больше не работает?

```bash
kubectl get pods -n booking
```

После обновления контроллер создаёт другое имя. Возьми актуальное из NAME перед logs или describe.

### Шаг 10. Проверить вход Session

Как узнать порт Service?

```bash
kubectl get service session-service -n booking
```

В get service найди PORT(S). Для NodePort перед двоеточием виден порт Service, после него — номер на узле.

### Шаг 11. Проверить назначение

Куда Service направит запрос?

```bash
kubectl describe service session-service -n booking
```

В describe прочитай Selector, TargetPort и Endpoints. Ожидай IP из wide с портом 8081.

### Шаг 12. Отфильтровать EndpointSlice

Какой список целей относится именно к Session?

```bash
kubectl get endpointslice -n booking -l kubernetes.io/service-name=session-service
```

-l выбирает объекты по метке kubernetes.io/service-name. Это метка самого EndpointSlice. Её не нужно добавлять в шаблон Pod.

Повтори проверку get и describe по именам остальных объектов, включая db-init. Запиши наблюдения без конфиденциальных значений.

### Шаг 13. Сравнить с внутренним сервисом

Почему у базы нет внешнего порта?

```bash
kubectl get service database -n booking
```

ClusterIP достаточно для клиентов внутри кластера. В строке database ожидай 5432/TCP.

### Шаг 14. Найти разницу в именах

Почему у database селектор postgres?

```bash
kubectl describe service database -n booking
```

Имя Service выбирает клиент. По app=postgres контроллер находит подходящие Pod. Это два независимых имени.

### Шаг 15. Проверить готовность каждой цели

Что скрывает краткая таблица?

```bash
kubectl get endpointslice -n booking -l kubernetes.io/service-name=database -o yaml
```

-o yaml раскрывает conditions.ready, addresses и ports. Сверь адрес и порт с Pod базы. Адрес с ready false требует изучения пробы.

### Шаг 16. Восстановить порядок событий

Что произошло раньше, загрузка образа или отказ пробы?

```bash
kubectl get events -n booking --sort-by=.metadata.creationTimestamp
```

--sort-by сортирует по полю после знака равенства. creationTimestamp — время создания записи события. Повторяющиеся события могут объединяться, поэтому сравни ещё счётчик и последнее появление.

В последнем YAML сопоставь addresses с IP из wide, conditions.ready с готовностью и ports с targetPort. --sort-by выбирает поле времени создания события. Если EndpointSlice есть, но ready ложно, исследуй пробы. Если Service указывает на другой порт, исправь targetPort и снова проверь. EndpointSlice хранит сведения о целях, пакеты через объект API не проходят.

```mermaid
graph LR
  accTitle: Как формируется список адресов
  S[selector Service] --> M[Сравнение меток]
  P[labels Pod] --> M
  M --> E[EndpointSlice]
  R[Readiness] --> E
  style S fill:#2563eb,stroke:#2563eb,color:#fff
  style M fill:#6d28d9,stroke:#6d28d9,color:#fff
  style P fill:#0e7490,stroke:#0e7490,color:#fff
  style E fill:#047857,stroke:#047857,color:#fff
  style R fill:#047857,stroke:#047857,color:#fff
```

## Тренировка без изменения кластера

Допустим, у Service записано app=session, у Pod — app=session-service. Процесс слушает 8081, READY 1/1. Будет ли этот Pod целью Service?

**Разбор.** Нет. Сравнение меток точное. Сначала исправь selector в исходном манифесте Service, затем повтори apply этого файла и проверь EndpointSlice. Пересборка образа не изменит метку в Service.

## Перенеси проверку на второй маршрут

```bash
kubectl get pods -n booking -l app=postgres -o wide
kubectl get endpointslice -n booking -l kubernetes.io/service-name=database
```

Ключевой вопрос для защиты — почему в фильтрах разные имена? postgres обозначает метку Pod, database — сетевое имя. Сверь IP готовой цели и порт 5432. В этапе 9 разберём случай, когда адрес и порт правильные, но приложение отказывает.

## Перед следующим шагом

Сравни database и session-service по имени, selector, IP и порту.

**Вопрос для защиты.** Что проверять при пустом списке целей?
