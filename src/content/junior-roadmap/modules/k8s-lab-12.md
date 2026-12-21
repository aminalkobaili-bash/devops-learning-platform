**Этап 12 · Практикум по Kubernetes**

Во время расследования свяжи три наблюдения — загрузку узла, состояние конкретного Pod и события в момент ошибки.

```mermaid
graph LR
  accTitle: Путь метрик и журналов
  K[kubelet] --> M[Metrics Server]
  M --> A[API метрик]
  A --> T[kubectl top]
  A --> D[Dashboard]
  L[Логи Pod] --> D
```

## Что уже включено

```bash
minikube -p labe addons list | grep metrics-server
```

addons list показывает дополнения. Если metrics-server выключен, включи его следующей командой. Если уже включён, пропусти первую строку.

```bash
minikube -p labe addons enable metrics-server
kubectl top pods -n booking
minikube -p labe dashboard
```

enable включает сбор метрик. Дай ему время на первый сбор. top pods показывает фактическую загрузку Pod. dashboard открывает панель, оставь процесс работающим. Для отчёта сделай скриншоты Nodes, списка Pod в booking, CPU и памяти, логов Pod, ConfigMaps и Secrets. Оставь значения секретов скрытыми.

-p labe выбирает кластер. Вертикальная черта направляет список в grep, который оставляет строки с metrics-server. Если браузер в WSL не открылся, используй `minikube -p labe dashboard --url`. --url только печатает адрес. Открывай его локально и не публикуй ссылку.

## Сопоставь панель и терминал
```bash
kubectl top nodes
kubectl top pods -n booking --sort-by=memory
kubectl get pods -n booking
kubectl describe deployment booking-service -n booking
```

top nodes показывает весь узел, top pods с --sort-by=memory сортирует процессы по потреблению памяти. get pods даёт READY и RESTARTS. describe помогает сопоставить образ, условия и события контроллера. Если Metrics API недоступен, проверь `kubectl get pods -n kube-system` и состояние metrics-server. Пустой график не означает нулевой расход.

| Экран | Что зафиксировать |
|---|---|
| Nodes | Ready, CPU и память на момент наблюдения |
| Workloads → Pods | booking, имена, готовность и перезапуски |
| Pod → Logs | Один запуск приложения и время события без токенов |
| ConfigMaps | app-config и db-init, назначение каждого |
| Secrets | Только имена и количество ключей, не раскрывая значения |

CPU 500m означает половину ядра. 512Mi означает половину GiB. Если контейнер перезапускался, посмотри Last State в describe pod. OOMKilled указывает на завершение из-за нехватки памяти, но одно текущее измерение не восстанавливает весь график потребления.

## Перед следующим шагом

Найди самый затратный Pod и объясни, за какой интервал и в какой области ты сравниваешь показания.

**Вопрос для защиты.** Почему top nodes и сумма top pods -n booking отличаются?
