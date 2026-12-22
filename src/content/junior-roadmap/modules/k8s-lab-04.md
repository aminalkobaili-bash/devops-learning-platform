**Этап 4 · Практикум по Kubernetes**

## Сначала теория · Как файл появляется в Pod

ConfigMap может содержать текст целого файла под одним ключом. В описании Pod поле volumes выбирает источник, а volumeMounts задаёт путь, по которому конкретный контейнер увидит файлы. Программа внутри контейнера решает, что с ними делать.

## В проекте · Откуда Session получит users_db

Учётные данные подготовлены. Допустим, сервер примет пароль. Следующий вопрос клиента — существует ли users_db? PostgreSQL не читает app-config всех Java-приложений и не создаёт базы по их запросу. Нам нужен SQL из исходников.

```bash
kubectl get cm app-config -n booking -o jsonpath='{.data.USERS_DB}{"\n"}'
grep -n 'CREATE DATABASE users_db' services/database/init.sql
```

В первой строке -o jsonpath выбирает ожидаемое клиентом имя. Во второй -n у grep означает номер строки файла, хотя у kubectl этот же флаг задавал namespace. Найди одинаковое имя с обеих сторон. Повтори для hotels_db и остальных баз.

Теперь сохраним SQL в отдельном db-init. Разделение удобно, потому что настройки подключения нужны клиентам постоянно, а начальный SQL нужен контейнеру PostgreSQL при первом запуске.

## Разбираем по шагам

Программа может подключиться к серверу и получить database does not exist. Раздели две задачи — запустить процесс PostgreSQL и подготовить нужные базы.

## Зачем второй ConfigMap, если уже есть app-config?

Первый передаёт строку users_db клиенту. От этого база с таким именем не появится. Представь, что тебе выдали адрес квартиры в ещё не построенном доме. Клиент уже знает адрес, но серверу ещё нужно подготовить место для данных.

**SQL-скрипт** — текстовый файл с командами для сервера БД. ConfigMap умеет хранить целый файл как одно значение. При подключении тома kubelet представляет этот ключ контейнеру в виде файла. Запускать SQL будет программа инициализации образа PostgreSQL.

```mermaid
graph LR
  accTitle: От одного имени к двум разным действиям
  A[users_db] --> C[Настройка Session]
  A --> S[CREATE DATABASE]
  S --> D[База создана]
  C --> E[Клиент подключается]
  D --> E
  style A fill:#2563eb,stroke:#2563eb,color:#fff
  style C fill:#6d28d9,stroke:#6d28d9,color:#fff
  style S fill:#0e7490,stroke:#0e7490,color:#fff
  style D fill:#b45309,stroke:#b45309,color:#fff
  style E fill:#1d4ed8,stroke:#1d4ed8,color:#fff
```

| Где видим init.sql | Что это означает |
|---|---|
| services/database/init.sql | Исходный файл на компьютере |
| data → init.sql | Имя ключа внутри db-init |
| subPath | Какой файл из тома выбрать |
| /docker-entrypoint-initdb.d/init.sql | Где его увидит процесс внутри контейнера |

Если в ConfigMap один ключ и внутри шесть CREATE DATABASE, в колонке DATA появится 1. Kubernetes считает ключи, не команды SQL.

## Что делает скрипт
### Шаг 1. Изучить SQL до запуска

Что именно произойдёт с существующими базами?

```bash
grep -E '^(DROP|CREATE) DATABASE' services/database/init.sql
```

Здесь grep только читает файл. DROP DATABASE означает удаление, даже если рядом написано IF EXISTS. Этот скрипт допустим лишь на новой изолированной базе. Проверь роль после OWNER.

-E даёт выбор DROP или CREATE, ^ ограничивает начало строки. DROP удаляет базу, CREATE создаёт её. Не запускай скрипт вручную на действующем сервере. В этом примере используется только новый учебный том. Проверь имена и OWNER postgres. Если исходный файл содержит пароли, сначала отдели их от SQL.

```mermaid
graph LR
  accTitle: Шесть логических баз внутри одного экземпляра
  P[PostgreSQL] --> U[users_db]
  P --> H[hotels_db]
  P --> R[reservations_db]
  P --> B[balances_db]
  P --> T[statistics_db]
  P --> M[payments_db]
  style P fill:#b45309,stroke:#b45309,color:#fff
  style U fill:#6d28d9,stroke:#6d28d9,color:#fff
  style H fill:#0e7490,stroke:#0e7490,color:#fff
  style R fill:#047857,stroke:#047857,color:#fff
  style B fill:#b45309,stroke:#b45309,color:#fff
  style T fill:#2563eb,stroke:#2563eb,color:#fff
  style M fill:#047857,stroke:#047857,color:#fff
```

## Превращение файла в объект

### Шаг 2. Собрать YAML из файла

Как передать SQL контейнеру, не встраивая его в образ?

```bash
kubectl create configmap db-init -n booking \
  --from-file=init.sql=services/database/init.sql \
  --dry-run=client -o yaml > k8s/00-db-init-configmap.yaml
```

create configmap задаёт тип и имя db-init. В --from-file=init.sql=services/database/init.sql первое init.sql станет ключом, второй путь указывает на диск. --dry-run=client и -o yaml превращают запрос в текст. Перенаправление > перезапишет файл назначения, если он существует.

| Часть | Откуда берётся значение |
|---|---|
| db-init | Выбираем имя ConfigMap и сохраняем его для volumes |
| -n booking | Пространство будущего PostgreSQL |
| --from-file | Взять байты из локального файла |
| init.sql перед вторым равенством | Имя будущего ключа |
| services/database/init.sql | Существующий путь на диске |
| -o yaml | Вывести документ в формате, который читает apply |

### Шаг 3. Проверить получившийся документ

Что стоит увидеть до обращения к API?

```bash
cat k8s/00-db-init-configmap.yaml
```

cat читает локальный файл. Найди metadata.name со значением db-init и data с ключом init.sql. Символ вертикальной черты в YAML сохраняет многострочный текст. Здесь он не является конвейером Bash.

### Шаг 4. Поместить SQL в кластер

Создастся ли users_db после этой команды?

```bash
kubectl apply -n booking -f k8s/00-db-init-configmap.yaml
```

apply записывает ConfigMap из файла -f. Для выполнения SQL потребуется запустить PostgreSQL с подключённым файлом. Ответ created пока относится только к ConfigMap.

### Шаг 5. Проверить имя ключа

Почему опечатка на один символ важна?

```bash
kubectl describe cm db-init -n booking
```

cm сокращает configmap. Сверь имя init.sql с будущим subPath. При несовпадении контейнер не увидит ожидаемый файл.

**Проверь себя.** В YAML есть весь SQL, но на сервере пока нет таблиц. Какое действие заставит образ PostgreSQL прочитать этот текст?

```mermaid
graph LR
  accTitle: Когда SQL действительно начнёт работать
  F[init.sql] --> C[ConfigMap db-init]
  C --> V[Том с файлом]
  V --> E[Старт PostgreSQL]
  E -->|Пустой каталог| S[Создание баз]
  E -->|Есть данные| K[Обычный запуск]
  style F fill:#2563eb,stroke:#2563eb,color:#fff
  style C fill:#1d4ed8,stroke:#1d4ed8,color:#fff
  style V fill:#0e7490,stroke:#0e7490,color:#fff
  style E fill:#b45309,stroke:#b45309,color:#fff
  style S fill:#b45309,stroke:#b45309,color:#fff
  style K fill:#047857,stroke:#047857,color:#fff
```

## Не перепутай два тома

```yaml
volumes:
  - name: init-sql
    configMap:
      name: db-init
```

Это фрагмент spec.template.spec. volumes перечисляет источники файлов, init-sql — произвольное локальное имя тома, configMap выбирает тип источника, name указывает объект в booking. В контейнере volumeMounts свяжет init-sql с каталогом инициализации. Сами таблицы должны записываться в отдельный том данных. Обновление db-init не применяет миграции к уже созданной БД.

## Как увидеть результат до запуска сервера

```bash
kubectl get cm db-init -n booking -o jsonpath='{.data.init\.sql}' | grep -c '^CREATE DATABASE'
```

Обратная косая черта защищает точку в имени ключа init.sql. grep -c считает строки с CREATE DATABASE в начале. В этом файле ожидаем 6. Если число другое, сравни исходный SQL с содержимым db-init. Пока мы доказали только доставку текста в API. На следующем этапе проверим созданные базы через psql.

## Перед следующим шагом

Предскажи, что произойдёт при первом запуске и после замены Pod с тем же томом.

**Вопрос для защиты.** Почему после исправления init.sql старый сервер не создаёт новую базу?
