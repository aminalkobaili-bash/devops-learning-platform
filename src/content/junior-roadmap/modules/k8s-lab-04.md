**Этап 4 · Практикум по Kubernetes**

Программа может подключиться к серверу и получить database does not exist. Раздели две задачи — запустить процесс PostgreSQL и подготовить нужные базы.

## Что делает скрипт
```bash
grep -E '^(DROP|CREATE) DATABASE' services/database/init.sql
```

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
```

## Превращение файла в объект

```bash
kubectl create configmap db-init -n booking \
  --from-file=init.sql=services/database/init.sql \
  --dry-run=client -o yaml > k8s/00-db-init-configmap.yaml
cat k8s/00-db-init-configmap.yaml
kubectl apply -n booking -f k8s/00-db-init-configmap.yaml
kubectl describe cm db-init -n booking
```

create configmap собирает объект с именем db-init. -n задаёт область. Обратный слеш в конце строки продолжает команду Bash. У --from-file слева от второго равенства ключ init.sql, справа путь к файлу. --dry-run=client оставляет объект локальным, -o yaml выбирает формат. Символ > создаёт или перезаписывает файл, поэтому сначала проверь путь. cat показывает результат. Ожидай одну запись с текстом SQL. apply сохраняет её в кластере. describe подтверждает наличие. SQL при этом ещё не выполнялся.

```mermaid
graph LR
  accTitle: Когда SQL действительно начнёт работать
  F[init.sql] --> C[ConfigMap db-init]
  C --> V[Том с файлом]
  V --> E[Старт PostgreSQL]
  E -->|Пустой каталог| S[Создание баз]
  E -->|Есть данные| K[Обычный запуск]
```

## Не перепутай два тома

```yaml
volumes:
  - name: init-sql
    configMap:
      name: db-init
```

Это фрагмент spec.template.spec. volumes перечисляет источники файлов, init-sql — произвольное локальное имя тома, configMap выбирает тип источника, name указывает объект в booking. В контейнере volumeMounts свяжет init-sql с каталогом инициализации. Сами таблицы должны записываться в отдельный том данных. Обновление db-init не применяет миграции к уже созданной БД.

## Перед следующим шагом

Предскажи, что произойдёт при первом запуске и после замены Pod с тем же томом.

**Вопрос для защиты.** Почему после исправления init.sql старый сервер не создаёт новую базу?
