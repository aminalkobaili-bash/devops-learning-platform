**Состояние кластера** складывается из нескольких независимых сигналов. Доступность API говорит о связи с управляющей частью. Conditions узла показывают готовность и признаки нехватки ресурсов. Состояние Pod относится к приложению. Проверяй эти уровни отдельно.

## Когда проблема шире одного приложения

Если перестали отвечать сразу несколько сервисов, проверь узел. Начни с `kubectl get nodes -o wide`. Флаг `-o` выбирает формат, wide добавляет сведения об IP, системе и среде запуска. Из первого столбца возьми имя узла для `kubectl describe node ИМЯ`. В Conditions найди Ready и признаки нехватки ресурсов.

В примерах ниже labex-v135 — имя узла автора. Подставляй своё. `cluster-info` показывает адреса компонентов кластера, а `-A` у get расширяет поиск на все namespace. Команды get pods, get deployments и get services задают разные типы объектов. Читай вывод по одному типу за раз. Следующий практикум покажет, почему иногда причина находится в настройках клиента.

## Поиск конечных точек кластера

```bash
kubectl cluster-info
```

Вывод:
```text
Kubernetes control plane is running at https://...
CoreDNS is running at https://...
```

`cluster-info` не выводит объекты одного типа, а запрашивает у активного кластера адреса важных служб.

- URL плоскости управления — конечная точка **API-сервера**.
- **CoreDNS** — служба обнаружения через DNS: workloads находят Service по имени, а не по меняющимся IP.
- Фраза `is running` показывает, что API-сервер вернул информацию. Это **не** доказывает исправность каждой рабочей нагрузки.

---

## Расширенный список узлов

```bash
kubectl get nodes -o wide
```

Вывод:
```text
NAME         STATUS   ROLES           AGE   VERSION   INTERNAL-IP    ...   OS-IMAGE
labex-v135   Ready    control-plane   ...   v1.35.5   192.168.49.2   ...   Debian GNU/Linux 12 (bookworm)
```

- `INTERNAL-IP` — адрес узла в сети кластера.
- `EXTERNAL-IP=<none>` — общедоступный адрес не назначен.
- `OS-IMAGE`, `KERNEL-VERSION`, `CONTAINER-RUNTIME` — ПО узла.

Бэкенд LabEx на Ubuntu 22.04; Minikube представляет узел Kubernetes в контейнере Docker на базе Debian — появление Debian ожидаемо.

---

## Подробное описание узла

Формат: `kubectl describe <resource-type> <name>`.

```bash
kubectl describe node labex-v135
```

Верх вывода:
```text
Name:               labex-v135
Roles:              control-plane
Taints:             <none>
Unschedulable:      false
```

- `Taints=<none>` — ограничений, отталкивающих Pod, нет.
- `Unschedulable: false` — Kubernetes может размещать нагрузки на узле.

Таблица **Conditions**:
```text
Type                 Status   ...   Reason
NetworkUnavailable   False    ...   CalicoIsUp
MemoryPressure       False    ...   KubeletHasSufficientMemory
DiskPressure         False    ...   KubeletHasNoDiskPressure
PIDPressure          False    ...   KubeletHasSufficientPID
Ready                True     ...   KubeletReady
```

- Для давлений (Memory/Disk/PID) и NetworkUnavailable исправное состояние — **False** (проблемы нет).
- Для **Ready** исправное состояние — **True**.
- Всегда рассматривайте имя условия вместе со значением.

- `Capacity` — общий объём ресурсов узла.
- `Allocatable` — ресурсы, доступные Pod после вычета системных резервов.
- `System Info` — среда выполнения и kubelet.
- Далее — Pod, запросы/лимиты ресурсов, события.

---

## Взаимосвязи объектов

```mermaid
graph LR
    accTitle: 28. Взаимосвязи объектов
    D["Deployment"] -->|управляет через ReplicaSet| RS["ReplicaSet"]
    RS --> P["Pod"]
    S["Service"] -->|selector выбирает| P
    S -->|стабильный VIP + DNS| C["Клиенты"]
    NS["Namespace"] -.объединяет.-> D
    NS -.объединяет.-> S
    NS -.объединяет.-> P
    N["Node"] -.кластерный, не в namespace.-> P
```

- **Pod** — наименьшая развёртываемая единица, один или несколько контейнеров.
- **Deployment** — задаёт число экземпляров stateless-приложения, управляет Pod через **ReplicaSet**.
- **Service** — стабильный виртуальный IP и DNS-имя для выбранных Pod (их IP меняются).
- **Namespace** — объединяет объекты, позволяет одинаковые имена в разных областях.
- **Node** — кластерный объект, не относится к namespace.

Упрощённо: Deployment управляет Pod, Service выбирает Pod и даёт клиентам стабильную конечную точку.

---

## Просмотр Pod во всех пространствах имён

Без `-n` `kubectl get pods` ищет Pod только в текущем namespace. `-A` = `--all-namespaces`.

```bash
kubectl get pods -A
```

- `NAMESPACE` — логическая область.
- `NAME` — имя Pod внутри неё.
- `READY` — готовые контейнеры / всего.
- `STATUS` — отображаемый статус Pod, который может уточнять его фазу.
- `RESTARTS` — число перезапусков.
- `AGE` — возраст объекта.

Долго работающая инфраструктура — `Running`. Одноразовые Job (например, проверка входящего трафика) — `Completed` и `0/1`. Состояние интерпретируют с учётом назначения нагрузки.

---

## Просмотр Deployment

```bash
kubectl get deployments -A
```

Вывод:
```text
NAMESPACE       NAME                       READY   UP-TO-DATE   AVAILABLE   AGE
ingress-nginx   ingress-nginx-controller   1/1     1            1           ...
kube-system     calico-kube-controllers    1/1     1            1           ...
kube-system     coredns                    1/1     1            1           ...
kube-system     metrics-server             1/1     1            1           ...
```

- `READY` — готовые реплики / требуемые.
- `UP-TO-DATE` — реплики на текущем шаблоне Pod.
- `AVAILABLE` — реплики, доступные для выполнения задачи.

Pod `coredns-...` поддерживается Deployment `coredns`.

---

## Просмотр Service

```bash
kubectl get services -A
```

Вывод:
```text
NAMESPACE       NAME                       TYPE        CLUSTER-IP    EXTERNAL-IP   PORT(S)   AGE
default         kubernetes                 ClusterIP   10.96.0.1     <none>        443/TCP   ...
kube-system     kube-dns                   ClusterIP   10.96.0.10    <none>        ...       ...
ingress-nginx   ingress-nginx-controller   NodePort    ...           <none>        ...       ...
```

- `TYPE` — способ публикации: `ClusterIP` внутри кластера, `NodePort` дополнительно открывает порт на узле.
- `CLUSTER-IP` — стабильный виртуальный адрес.
- `EXTERNAL-IP=<none>` — внешний адрес не назначен.
- `PORT(S)` — протоколы и порты.

Назначение:
- `kubernetes` — доступ к API внутри кластера.
- `kube-dns` — стабильный доступ к CoreDNS.
- `ingress-nginx-controller` — входящий HTTP/HTTPS.

---

## Сводное представление

```bash
kubectl get all -A
```

Группирует распространённые ресурсы: Pod, Service, DaemonSet, Deployment, ReplicaSet, Job. Один компонент может отображаться на нескольких уровнях: Deployment → ReplicaSet → Pod.

**Важно:** `get all` возвращает не всё. ConfigMap, Secret, NetworkPolicy и многие другие объекты в вывод не входят. Используйте для первичной ориентации, затем запрашивайте нужный тип отдельно.
