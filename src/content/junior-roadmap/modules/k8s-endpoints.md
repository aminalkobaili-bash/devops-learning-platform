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

**EndpointSlice** хранит адреса, порты и условия готовности. Контроллер автоматически обновляет набор таких объектов для Service с селектором. Адреса разделены на группы, поэтому при изменении одной реплики можно обновить только затронутые группы. Старый ресурс `Endpoints` устарел с Kubernetes 1.33.

```mermaid
flowchart TD
  accTitle: Как выбрать следующую проверку для обычного ClusterIP
  A{Есть адрес Pod?} -->|Нет| B[Namespace, selector и IP Pod]
  A -->|Да| C{ready равен true?}
  C -->|Нет| D[Ready, события и пробы]
  C -->|Да| E[targetPort, адрес привязки и сеть]
```

## 1. Нет подходящих адресов

Сравни `Selector` из describe с метками Pod. Для `app=web,tier=frontend` нужны **обе** пары в том же namespace. Лишние метки не мешают. Если команда с фильтром пуста, убери фильтр и проверь написание.

Исправь `spec.selector` в service.yaml и примени файл заново. Если ошибочны метки приложения, исправь `spec.template.metadata.labels` Deployment, сохранив соответствие его собственному селектору. Ручная метка на одном Pod исчезнет при замене.

У Service без селектора адреса нужно организовать отдельно. У headless Service (`clusterIP: None`) с селектором EndpointSlice создаются, хотя общего виртуального IP нет.

## 2. Адрес есть, но ready равен false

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

## 3. Адрес готов, но запрос не проходит

Сравни `targetPort` с портом процесса. Из клиентского Pod сравни запросы к IP Pod на 8080 и к `web:80`. Если первый работает, проверь DNS, Service и правила сети. Если оба не проходят, проверь привязку к loopback и NetworkPolicy.

**Проверка исправления.** На стенде прошлого урока временно замени в service.yaml `app: web` на `app: typo`. Примени файл и посмотри EndpointSlice. Верни `app: web`, повтори те же команды и дождись готового адреса.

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
