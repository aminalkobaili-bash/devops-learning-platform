Приложение отвечает соседнему контейнеру на `localhost:8080`. Сможет ли другой Pod открыть сайт через `web:80`? Для ответа проверь адрес прослушивания, порт и селектор.

## Что общего у контейнеров

Контейнер запускает процесс приложения с его зависимостями. **Pod** — минимальная единица размещения в Kubernetes. Чаще в нём один контейнер. Тесно связанные процессы, например приложение и вспомогательный прокси, можно размещать вместе. Они делят IP и порты, а для общих файлов нужно подключить один том к обоим контейнерам.

| Где слушает приложение | Сосед в том же Pod | Запрос на IPv4-адрес Pod |
| --- | --- | --- |
| `127.0.0.1:8080` | Через loopback | Не принимается |
| `0.0.0.0:8080` | Через loopback | Принимается, если сеть разрешает |

Два обычных TCP-сервера в одном Pod не смогут одновременно занять один и тот же адрес и порт. У другого Pod свой localhost.

## Собери учебный стенд

После замены Pod его IP может измениться. **Deployment** поддерживает реплики, а **Service** даёт клиентам стабильное имя. В отдельном учебном кластере проверь контекст и создай новый namespace. Если он уже занят, выбери другое имя во всех командах.

```bash
kubectl config current-context
```

Продолжай только в учебном контексте.

```bash
kubectl create namespace k8s-lab
```

После успешного создания namespace запусти тестовый HTTP-сервер из [примера Hello Minikube](https://kubernetes.io/docs/tutorials/hello-minikube/).

```bash
kubectl create deployment web --image=registry.k8s.io/e2e-test-images/agnhost:2.53 -n k8s-lab -- /agnhost netexec --http-port=8080
kubectl rollout status deployment/web -n k8s-lab --timeout=90s
kubectl get pods -n k8s-lab -l app=web --show-labels
```

Сохрани манифест в `service.yaml`. Селектор должен совпасть с меткой Pod в этом же namespace.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  type: ClusterIP
  selector:
    app: web
  ports:
    - name: http
      port: 80
      targetPort: 8080
      protocol: TCP
```

```bash
kubectl apply -n k8s-lab -f service.yaml
kubectl get service web -n k8s-lab
kubectl run client -n k8s-lab --image=busybox:1.36 --restart=Never --rm -i -- wget -qO- http://web:80/hostname
```

Ожидай имя Pod вида `web-…`. Временный клиент из того же namespace проверяет DNS и запрос через Service. Для повторной проверки дождись удаления клиента.

```mermaid
flowchart LR
  accTitle: Путь HTTP-запроса из соседнего Pod
  A[client] --> B[Service web • port 80]
  B --> C[Pod web • targetPort 8080]
```

**port** принимает запрос клиента на Service. **targetPort** указывает на порт приложения. `ClusterIP` предназначен для внутреннего доступа. Привязка к `0.0.0.0` сама по себе сайт в интернет не публикует.

Для ограничения связей между Pod используй NetworkPolicy при поддержке сетевого плагина. Для внешнего HTTP-доступа настрой Ingress или Gateway с TLS и проверкой доступа. Не встраивай секреты в образ, ограничь доступ к Secret и не публикуй отладочные порты.

Оставь стенд для следующего урока. [Сеть Pod](https://kubernetes.io/docs/concepts/workloads/pods/) · [Service](https://kubernetes.io/docs/concepts/services-networking/service/)
