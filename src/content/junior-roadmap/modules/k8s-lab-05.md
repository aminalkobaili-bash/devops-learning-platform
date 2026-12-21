**Этап 5 · Практикум по Kubernetes**

Путь клиента начинается с имени database. Путь данных начинается с тома. Проверь их по отдельности, чтобы отличить проблему DNS от проблемы диска.

## Подготовь хранилище

```bash
kubectl get storageclass
nano k8s/01-postgres.yaml
```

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

```bash
kubectl apply --dry-run=server -f k8s/01-postgres.yaml
kubectl apply -f k8s/01-postgres.yaml
kubectl get pvc -n booking
kubectl rollout status deployment/postgres -n booking --timeout=180s
kubectl exec -n booking deployment/postgres -- pg_isready -U postgres
kubectl exec -n booking deployment/postgres -- psql -U postgres -d postgres -c '\l'
```

Сначала API проверяет документы, затем apply записывает их. Для PVC ожидаем Bound. rollout status ждёт завершения развёртывания до 180 секунд. exec выбирает Pod контроллера, -- отделяет программу внутри него. В psql -U выбирает роль, -d базу для входа, -c исполняет одну команду. Обратная косая черта и маленькая l выводят список. Сверь все шесть имён. Локальная проверка не доказывает вход по паролю из соседнего Pod. Если список неполный, проверь `kubectl logs -n booking deployment/postgres` до любых изменений тома.

## Перед следующим шагом

Найди в YAML три места с app: postgres и объясни роль каждого.

**Вопрос для защиты.** Почему Service database может выбирать Pod postgres?
