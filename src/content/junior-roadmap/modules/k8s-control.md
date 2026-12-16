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
