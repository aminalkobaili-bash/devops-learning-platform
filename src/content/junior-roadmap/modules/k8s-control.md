Допустим, ты отправил Deployment с двумя репликами. Кто создаёт Pod, кто выбирает для них узлы и кто запускает контейнеры?

```mermaid
flowchart TD
  accTitle: Компоненты обмениваются состоянием через API
  K[kubectl] --> A[kube-apiserver]
  A <--> E[(etcd)]
  C[kube-controller-manager] <--> A
  S[kube-scheduler] <--> A
  A <--> L[kubelet]
  L --> R[Среда выполнения] --> P[Контейнеры Pod]
```

1. **kube-apiserver** проверяет запрос и сохраняет объект в **etcd**, хранилище состояния кластера.
2. Контроллер Deployment управляет ReplicaSet. Контроллер ReplicaSet создаёт недостающие Pod. Оба обычно работают в **kube-controller-manager**.
3. **kube-scheduler** выбирает подходящий узел для каждого ещё не назначенного Pod и записывает назначение через API.
4. **kubelet** видит назначение на свой узел и поручает среде выполнения запустить контейнеры. Он сообщает о состоянии Pod через API.

Если удалить одну реплику, контроллер увидит одну вместо двух и создаст новый Pod. У одиночного Pod без контроллера такой гарантии нет.

## Найди компоненты в лабораторной

**Namespace** задаёт область имён для ресурсов. Компоненты инфраструктуры часто видны в `kube-system`. Узлы относятся ко всему кластеру.

```bash
kubectl get pods -n kube-system
kubectl get pods --namespace=kube-system -l tier=control-plane --show-labels
kubectl get pods -n kube-system -l 'k8s-app in (kube-proxy,calico-node)'
```

**Метка** — пара ключа и значения на объекте. **Селектор** — условие отбора. В учебном Minikube `tier=control-plane` объединяет четыре компонента, а `component=kube-apiserver` выделяет один. Последний запрос выбирает любое из двух значений. Кавычки защищают скобки от оболочки.

```text
NAME                                READY   STATUS    RESTARTS   AGE
etcd-labex-v135                     1/1     Running   1          2d
kube-apiserver-labex-v135           1/1     Running   1          2d
kube-controller-manager-labex-v135  1/1     Running   1          2d
kube-scheduler-labex-v135           1/1     Running   1          2d
```

`1/1` означает, что единственный контейнер готов. `AGE` показывает возраст объекта. `RESTARTS` считает перезапуски контейнеров. После возобновления лабораторной проверь, продолжает ли счётчик расти.

В этой конфигурации kubelet читает локальные манифесты **статических Pod** плоскости управления. Так компоненты стартуют ещё до работы планировщика. Сам kubelet работает службой на узле. **Calico** обеспечивает сеть Pod, **kube-proxy** настраивает правила пересылки для Service. В другом кластере метки и сетевые компоненты могут отличаться, а управляемая плоскость управления может быть скрыта.

[Компоненты Kubernetes](https://kubernetes.io/docs/concepts/overview/components/)


## 5. Путь запроса через Kubernetes

```mermaid
graph LR
    accTitle: 5. Путь запроса через Kubernetes
    K["kubectl"] --> A["kube-apiserver"]
    A --> E["(etcd)"]
    A --> S["kube-scheduler"]
    S --> A
    A --> KL["kubelet на узле"]
    KL --> CR["Среда выполнения"]
    CR --> P["Pod"]
    CM["kube-controller-manager"] -.согласование.-> A
    NET["Calico / kube-proxy"] -.сеть Pod и Service.-> P
```

1. `kubectl` → **kube-apiserver**: проверка, сохранение желаемого состояния в **etcd**.
2. **kube-scheduler** выбирает узел для Pod.
3. **kube-controller-manager** приводит фактическое состояние к желаемому.
4. **kubelet** на узле просит среду выполнения запустить контейнеры Pod.
5. Сетевые компоненты обеспечивают взаимодействие Pod и Service.

---

## 6. Pod и namespace

**Pod** — наименьшая развёртываемая единица. Один или несколько тесно связанных контейнеров с общим сетевым и дисковым контекстом.

**Namespace** — логическая область объектов. В `kube-system` — компоненты инфраструктуры кластера.

```mermaid
graph LR
    accTitle: 6. Pod и namespace
    NS1["Namespace: default"] --> P1["Pod web"]
    NS2["Namespace: kube-system"] --> P2["api-server / etcd / scheduler / controller-manager"]
    NS2 --> P3["calico-node / kube-proxy"]
```

```bash
kubectl get pods -n kube-system
kubectl get pods --namespace=kube-system
```

**Minikube** запускает компоненты плоскости управления как **статические Pod**: kubelet создаёт их напрямую из файлов узла до обычного планирования.

---

## 7. Просмотр плоскости управления

**Метки** — метаданные «ключ-значение» для группировки и выбора.

```bash
kubectl get pods -n kube-system -l tier=control-plane
```

Вывод:
```text
NAME                                 READY   STATUS    RESTARTS   AGE
etcd-labex-v135                      1/1     Running   ...        ...
kube-apiserver-labex-v135            1/1     Running   ...        ...
kube-controller-manager-labex-v135   1/1     Running   ...        ...
kube-scheduler-labex-v135            1/1     Running   ...        ...
```

- **kube-apiserver** — главный вход в Kubernetes.
- **etcd** — хранит состояние кластера.
- **kube-scheduler** — выбирает место размещения Pod.
- **kube-controller-manager** — контроллеры согласования.
- `READY=1/1` — единственный контейнер готов.
- `RESTARTS` может быть ненулевым после возобновления сохранённого кластера.
- `AGE` — возраст объекта, а не время в лабе.

---

## 8. Просмотр меток

```bash
kubectl get pods -n kube-system -l tier=control-plane --show-labels
```

Найдите `component=kube-apiserver` и `tier=control-plane`:
- `component` — конкретный компонент.
- `tier` — объединяет все Pod плоскости управления.

Метки идентифицируют объекты, селекторы находят подходящие объекты.

---

## 9. Сетевые компоненты узла

Селектор на основе множеств; кавычки защищают скобки от оболочки:

```bash
kubectl get pods -n kube-system -l 'k8s-app in (kube-proxy,calico-node)'
```

Вывод:
```text
NAME                READY   STATUS    RESTARTS   AGE
calico-node-...     1/1     Running   ...        ...
kube-proxy-...      1/1     Running   ...        ...
```

- **Calico** — настраивает сеть Pod.
- **kube-proxy** — правила на узле для маршрутизации Service → Pod.
- **kubelet** отсутствует: это агент хоста, системная служба, а не обычный Pod.
