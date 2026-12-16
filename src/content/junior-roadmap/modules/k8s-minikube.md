## Перед первой частью · 35 минут

Minikube создаёт локальный кластер. kubectl отправляет запросы в кластер, выбранный текущим контекстом. Перед изменениями проверь контекст и узлы. Для тренировки выбери отдельный профиль и свободный порт.

```bash
minikube start -p lab --memory=4096
kubectl config current-context
kubectl get nodes
kubectl create deployment demo --image=nginx:alpine
kubectl expose deployment demo --port=80 --type=NodePort
minikube -p lab service demo --url
```

Продолжай только если контекст lab и узел Ready. Дождись готовности Pod перед открытием адреса. Если команда держит туннель, оставь терминал открытым. Сравни выданный URL с адресом Service внутри кластера. [Доступ с хоста](https://minikube.sigs.k8s.io/docs/handbook/accessing/).

## Кто восстановит Pod?

Deployment описывает желаемое состояние. Его ReplicaSet следит за числом Pod. Удали один учебный Pod по имени и наблюдай за списком через `kubectl get pods -w`. Сравни имя нового Pod и адрес Service.

## Что показать на защите

Открой `minikube -p lab dashboard`. Найди узел, Pod, его логи и события. Если нет графиков, проверь `kubectl top pods`. Для сбора метрик включи `minikube -p lab addons enable metrics-server` и дай ему время. Пустой график ещё не означает нулевую нагрузку. После тренировки останови lab через `minikube stop -p lab`, чтобы освободить память.
