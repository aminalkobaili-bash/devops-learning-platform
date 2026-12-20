**EndpointSlice** — объект API со сведениями о сетевых получателях. У одного Service таких объектов может быть несколько. Для обычного Service с селектором контроллер отслеживает Pod и их готовность. Это связывает правило выбора по меткам с конкретными адресами.

## Куда делся ответ сайта?

Вернись к demo. Начни с одного вопроса. Есть ли у Service готовый получатель? Запусти в контексте lab.

**EndpointSlice** хранит адреса, порты и условия готовности. Контроллер автоматически обновляет набор таких объектов для Service с селектором. Адреса разделены на группы, поэтому при изменении одной реплики можно обновить только затронутые группы. Старый ресурс `Endpoints` устарел с Kubernetes 1.33.

```mermaid
flowchart TD
  accTitle: Как выбрать следующую проверку для обычного ClusterIP
  A{Есть адрес Pod?} -->|Нет| B[Namespace, selector и IP Pod]
  A -->|Да| C{ready равен true?}
  C -->|Нет| D[Ready, события и пробы]
  C -->|Да| E[targetPort, адрес привязки и сеть]
```

~~~bash
kubectl get endpointslice -l kubernetes.io/service-name=demo -o yaml
~~~

**EndpointSlice** хранит адреса получателей. `-l` выбирает записи по метке, ключ kubernetes.io/service-name связывает их с именем demo. `-o yaml` даёт подробный вывод. Найди addresses, conditions.ready и ports. Для нашего Nginx ожидай IP Pod, true и 80.

## Как Service связан с Pod через селектор

```mermaid
graph LR
    accTitle: 21. Как Service связан с Pod через селектор
    S["Service<br/>spec.selector app=web"] --> K["Kubernetes находит Pod<br/>в том же namespace"]
    K --> ES["EndpointSlice<br/>адреса и targetPort"]
    ES --> T["Трафик направляется на Pod"]
    P["Pod удалён / пересоздан / сменил Ready"] -.автообновление.-> ES
```

Service не подключается к конкретным Pod. В `spec.selector` указаны метки, например `app: web`. Kubernetes находит Pod в том же namespace со всеми этими метками и обновляет **EndpointSlice**; старый интерфейс — Endpoints.

```yaml
spec:
  selector:
    app: web
```

Когда Pod готовы, их адреса и целевые порты попадают в конечные точки, и трафик направляется на них. При удалении, пересоздании или смене готовности набор конечных точек обновляется автоматически.

```bash
kubectl describe service <имя> -n <namespace>
kubectl get pods -n <namespace> -l app=web --show-labels
kubectl get endpoints <имя> -n <namespace>
```

---

## Как Kubernetes выбирает Pod для EndpointSlice

```mermaid
graph LR
    accTitle: 23. Как Kubernetes выбирает Pod для EndpointSlice
    SEL["spec.selector"] --> F["Фильтр Pod в том же namespace"]
    F --> L["Метки совпадают"]
    F --> R["Учёт состояния Ready"]
    L --> C["Кандидаты в EndpointSlice"]
    R --> C
    C --> E["ready=true / ready=false"]
```

Для обычного Service с селектором Kubernetes находит Pod в том же namespace, чьи метки соответствуют всем условиям `spec.selector`. Контроллер учитывает состояние Pod: готовность `Ready` отражается в состоянии конечной точки. Неготовый Pod обычно не используется для маршрутизации, хотя его адрес может отображаться как неготовая конечная точка. При изменении меток, готовности или жизненного цикла Pod набор EndpointSlice обновляется автоматически.

```bash
kubectl describe service <имя-service> -n <namespace>
kubectl get pods -n <namespace> -l '<селектор>' --show-labels
kubectl get endpointslice -n <namespace> \
  -l kubernetes.io/service-name=<имя-service> -o yaml
```

Если у Service нет селектора, Kubernetes не выбирает Pod автоматически.

---

Если адреса нет, сравни Selector из `kubectl describe service demo` с метками `kubectl get pods --show-labels`. Если адрес есть, но ready равен false, изучи события через `kubectl describe pod ИМЯ`. Проверка готовности (readinessProbe) сообщает, можно ли направлять приложению новые запросы. Если адрес готов, проверь порт назначения и логи.

Следующие упражнения используют второй стенд web из дополнительного раздела про Service. Сначала создай его, если хочешь повторять команды. `-A` ищет во всех пространствах, `--field-selector metadata.name=web` отбирает по полю имени, `-o wide` добавляет столбцы, `--tail=30` ограничивает журнал. У wget параметр `-T 5` задаёт тайм-аут в секундах. Команда delete удаляет указанные объекты. Применяй её только при завершении работы со своим стендом web. В командах без -n указывай `-n k8s-lab` для этого стенда. Значения в угловых скобках заменяй своими. Обратная косая черта в конце строки переносит команду в Bash. В PowerShell собери строку без неё.

**Сначала локализуй сбой.** Если у Service нет адресов, сравни namespace и метки. Если адрес есть, проверь готовность. Если адрес готов, переходи к порту, процессу и сети.

## За минуту проверь путь запроса

В лабораторной Service называется `web`. Первая команда ищет все Service с этим именем. Уточни нужный namespace и используй его в остальных командах.

```bash
kubectl get services -A --field-selector metadata.name=web
kubectl describe service web -n k8s-lab
kubectl get pods -n k8s-lab -o wide --show-labels
kubectl get pods -n k8s-lab -l app=web
kubectl get endpointslice -n k8s-lab -l kubernetes.io/service-name=web -o yaml
```

## EndpointSlice vs Endpoints

```mermaid
graph LR
    accTitle: 22. EndpointSlice vs Endpoints
    subgraph Endpoints
        E1["Один объект со всеми адресами"]
    end
    subgraph EndpointSlice
        S1["Slice 1"]
        S2["Slice 2"]
        S3["Slice 3"]
    end
    EndpointSlice -->|обновляются только нужные слайсы| F["Быстрее при большом числе Pod"]
```

- **Endpoints** — все адреса Service в одном объекте; при большом числе Pod обновления громоздкие.
- **EndpointSlice** — разбивает адреса на небольшие части; обновляются только нужные части; хранит дополнительные сведения, например семейство IP и готовность.

Kubernetes автоматически создаёт EndpointSlice для Service с селектором.

```bash
kubectl get endpointslice -n <namespace> \
  -l kubernetes.io/service-name=<имя-service>
```

Endpoints доступен для совместимости, но для проверки новых кластеров предпочтительнее EndpointSlice.

---

## Нет подходящих адресов

Сравни `Selector` из describe с метками Pod. Для `app=web,tier=frontend` нужны **обе** пары в том же namespace. Лишние метки не мешают. Если команда с фильтром пуста, убери фильтр и проверь написание.

## Проверка совпадения селектора Service и меток Pod

```mermaid
graph LR
    accTitle: 15. Проверка совпадения селектора Service и меток Pod
    S["Service web<br/>selector: app=web"] -->|выбирает| P1["Pod app=web READY 1/1"]
    S -.не выбирает.-> P2["Pod app=api"]
    P1 --> ES["EndpointSlice: ready=true"]
```

```bash
kubectl describe service web
kubectl get pods --show-labels
kubectl get pods -l app=web --show-labels
kubectl get endpoints web
kubectl get endpointslice -l kubernetes.io/service-name=web
```

У нужных Pod должны быть **все** пары «ключ=значение» из селектора. Если список пуст — проверьте namespace, написание меток, состояние Pod.

---

## Проверка одного namespace для Service и Pod

```mermaid
graph LR
    accTitle: 17. Проверка одного namespace для Service и Pod
    subgraph NS["Один namespace"]
        S["Service web"] --> P["Pod app=web"]
    end
    subgraph OTHER["Другой namespace"]
        S2["Service с тем же selector"] -.не видит.-> P
    end
```

```bash
kubectl get services -A --field-selector metadata.name=web
kubectl get pods -n <namespace> --show-labels
kubectl get endpoints web -n <namespace>
```

Столбец `NAMESPACE` покажет namespace Service. Подставьте его во вторую команду. Если селектор есть, а подходящих Pod в его namespace нет — конечные точки пустые. Селекторы обычного Service выбирают Pod только внутри namespace самого Service.

---

## Пустой список конечных точек

Service сейчас не направляет трафик ни на один Pod. Часто причина — нет готовых Pod под селектор.

```bash
kubectl describe service <имя> -n <namespace>
kubectl get endpoints <имя> -n <namespace>
kubectl get pods -n <namespace> --show-labels
kubectl describe pod <имя-pod> -n <namespace>
```

Сравните селектор с метками, проверьте namespace, статус `Running` и `READY` (например `1/1`). Пустые конечные точки не всегда ошибка: Pod могли ещё не запустить, либо Service без селектора управляется вручную.

---

## Почему селектор Service не находит Pod

```mermaid
graph LR
    accTitle: 20. Почему селектор Service не находит Pod
    S["Service selector"] --> M{Сравнить с метками Pod}
    M -->|нет совпадения| E["Опечатка / неверное значение"]
    M -->|нет совпадения| N["Другой namespace"]
    M -->|совпало, но endpoints пусто| R["Pod не Ready / readinessProbe"]
```

```bash
kubectl describe service <имя-service> -n <namespace>
kubectl get pods -n <namespace> --show-labels
kubectl get pods -n <namespace> -l 'app=web,tier=frontend'
kubectl describe pod <имя-pod> -n <namespace>
kubectl get endpoints <имя-service> -n <namespace>
```

Частые причины: опечатка или неверное значение метки, пропущенная метка, другой namespace, неверный Service. Если Pod найден, но конечных точек нет — проверьте `Ready` и события readiness-пробы.

---

Исправь `spec.selector` в service.yaml и примени файл заново. Если ошибочны метки приложения, исправь `spec.template.metadata.labels` Deployment, сохранив соответствие его собственному селектору. Ручная метка на одном Pod исчезнет при замене.

У Service без селектора адреса нужно организовать отдельно. У headless Service (`clusterIP: None`) с селектором EndpointSlice создаются, хотя общего виртуального IP нет.

## Исправление несоответствия селектора и меток

```mermaid
graph LR
    accTitle: 19. Исправление несоответствия селектора и меток
    A["Селектор не совпадает"] --> B{Как исправить}
    B --> L["Добавить метку Pod<br/>kubectl label pod"]
    B --> S["Изменить selector Service<br/>kubectl apply -f"]
    B --> D["Править spec.template.metadata.labels<br/>в Deployment"]
```

```bash
kubectl describe service <имя-service> -n <namespace>
kubectl get pods -n <namespace> --show-labels
```

Варианты:

```bash
kubectl label pod <имя-pod> app=web -n <namespace>
kubectl apply -f service.yaml
```

Если ключ уже есть, для `label` используйте `--overwrite`.

Если Pod созданы через Deployment — правьте метки в `spec.template.metadata.labels` Deployment, иначе контроллер вернёт прежние метки при пересоздании. Проверка:

```bash
kubectl get pods -n <namespace> --show-labels
kubectl get endpoints <имя-service> -n <namespace>
```

---

## Адрес есть, но ready равен false

Фрагмент вывода для приложения с проверкой готовности:

```yaml
endpoints:
  - addresses: ["10.244.0.12"]
    conditions:
      ready: false
    targetRef:
      name: web-abc
```

`Running` описывает фазу Pod. Даже при работающем процессе приложение может прогреваться. При неудачной `readinessProbe` адрес может оставаться в списке, но обычный Service перестаёт направлять туда запросы. Проверь `Conditions` и `Events`, путь, порт и ответ пробы. Особый режим `publishNotReadyAddresses: true` меняет публикацию готовности.

```bash
kubectl describe pods -n k8s-lab -l app=web
kubectl logs -n k8s-lab -l app=web --tail=30
```

## Почему у Service нет конечных точек при совпадении меток

```mermaid
graph LR
    accTitle: 16. Почему у Service нет конечных точек при совпадении меток
    S["Service"] --> C{Причины пустых endpoints}
    C --> N["Другой namespace"]
    C --> R["Pod не Ready"]
    C --> P["publishNotReadyAddresses=false"]
    C --> H["Service без селектора"]
    C --> W["Не тот Service или устаревший объект"]
```

- Service и Pod в разных namespace: обычный Service выбирает Pod только в своём namespace.
- Pod не запущен или не готов; неуспешная `readinessProbe` исключает из готовых.
- `spec.publishNotReadyAddresses: false` по умолчанию — адрес может присутствовать с ready=false.
- Service без селектора требует отдельных EndpointSlice. Headless Service с селектором также получает EndpointSlice.
- Проверяете устаревший объект или не тот Service.

```bash
kubectl describe service web
kubectl get pods -o wide --show-labels
kubectl describe pod <имя-pod>
kubectl get endpoints web
kubectl get endpointslice -l kubernetes.io/service-name=web
```

В `describe pod` смотрите `Ready` и события. Проверьте, что Service и Pod в одном namespace.

---

## Как Ready влияет на маршрутизацию

```mermaid
graph LR
    accTitle: 24. Как Ready влияет на маршрутизацию
    P["Pod Running"] --> R{Ready?}
    R -->|да| T["EndpointSlice ready=true → получает трафик"]
    R -->|нет, readinessProbe failed| F["EndpointSlice ready=false → не маршрутизируется"]
    F -.становится Ready.-> T
```

`Ready` сообщает, что Pod готов принимать трафик. Если Pod подходит под селектор, но не готов, например не прошёл `readinessProbe`, его конечная точка помечается `ready: false` и не выбирается для обычной маршрутизации. Когда Pod становится готовым, конечная точка обновляется и Pod получает трафик.

`Running` ≠ `Ready`: контейнер может работать, но приложение ещё не готово обслуживать запросы.

```bash
kubectl get pods -n <namespace>
kubectl get endpointslice -n <namespace> \
  -l kubernetes.io/service-name=<имя-service> -o yaml
kubectl describe pod <имя-pod> -n <namespace>
```

Если Pod долго не готов — смотрите события и настройку readiness-пробы.

## Адрес готов, но запрос не проходит

Сравни `targetPort` с портом процесса. Из клиентского Pod сравни запросы к IP Pod на 8080 и к `web:80`. Если первый работает, проверь DNS, Service и правила сети. Если оба не проходят, проверь привязку к loopback и NetworkPolicy.

**Проверка исправления.** На стенде web из урока про Service временно замени в service.yaml `app: web` на `app: typo`. Примени файл и посмотри EndpointSlice. Верни `app: web`, повтори те же команды и дождись готового адреса.

```bash
kubectl apply -n k8s-lab -f service.yaml
kubectl get endpointslice -n k8s-lab -l kubernetes.io/service-name=web -o yaml
kubectl run client -n k8s-lab --image=busybox:1.36 --restart=Never --rm -i -- wget -T 5 -qO- http://web/hostname
```

Убедись, что вернулось имя Pod. После занятия удали только созданные для него ресурсы.

```bash
kubectl delete service/web deployment/web -n k8s-lab
```

[EndpointSlice и готовность](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/) · [Диагностика Service](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)

**Самопроверка.** Что изменится, если Service ищет app=shop, а на Pod написано app=demo? Дальше проверим здоровье всего узла.
