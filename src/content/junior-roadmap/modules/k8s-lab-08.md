**Этап 8 · Практикум по Kubernetes**

Раздели три вопроса. Создался ли объект? Готов ли процесс? Есть ли у Service адрес для пересылки?

```mermaid
graph LR
  accTitle: Где теряется запрос
  C[Клиент] --> S[Service]
  S --> E[EndpointSlice]
  E --> P[Готовый Pod]
  P --> A[Процесс на 8081]
```

```bash
kubectl get deployments,pods,services -n booking
kubectl get pods -n booking -o wide
kubectl get pods -n booking --show-labels
kubectl get pods -n booking -w
```

Запятые объединяют типы без пробелов. -o wide добавляет IP и узел. --show-labels выводит метки. -w оставляет поток изменений до Ctrl+C. В устойчивом состоянии ожидай девять прикладных Pod, если каждый модуль имеет одну реплику и в пространстве нет других нагрузок. Во время замены число может меняться. Running описывает фазу Pod, READY 1/1 говорит о готовности одного контейнера из одного.

## Проверка по именам

```bash
kubectl get configmap app-config -n booking
kubectl describe configmap app-config -n booking
kubectl get secret app-secret -n booking
kubectl describe secret app-secret -n booking
kubectl get pods -n booking
kubectl get service session-service -n booking
kubectl describe service session-service -n booking
kubectl get endpointslice -n booking -l kubernetes.io/service-name=session-service
```

get даёт сводку, describe раскрывает параметры и события. У Secret проверь имена ключей и размеры. У Service сравни Selector, Port, TargetPort и Endpoints. -l фильтрует EndpointSlice по метке нужного Service. Если адресов нет, проверь совпадение меток и готовность Pod. Повтори get и describe по именам остальных объектов, включая db-init. Запиши наблюдения без конфиденциальных значений.

```bash
kubectl get service database -n booking
kubectl describe service database -n booking
kubectl get endpointslice -n booking -l kubernetes.io/service-name=database -o yaml
kubectl get events -n booking --sort-by=.metadata.creationTimestamp
```

В последнем YAML сопоставь addresses с IP из wide, conditions.ready с готовностью и ports с targetPort. --sort-by выбирает поле времени создания события. Если EndpointSlice есть, но ready ложно, исследуй пробы. Если Service указывает на другой порт, исправь targetPort и снова проверь. EndpointSlice хранит сведения о целях, пакеты через объект API не проходят.

```mermaid
graph LR
  accTitle: Как формируется список адресов
  S[selector Service] --> M[Сравнение меток]
  P[labels Pod] --> M
  M --> E[EndpointSlice]
  R[Readiness] --> E
```

## Перед следующим шагом

Сравни database и session-service по имени, selector, IP и порту.

**Вопрос для защиты.** Что проверять при пустом списке целей?
