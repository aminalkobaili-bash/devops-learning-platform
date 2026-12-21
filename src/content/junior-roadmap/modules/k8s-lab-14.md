**Этап 14 · Практикум по Kubernetes**

Сколько времени заняла замена Pod и сколько времени клиент не получал ответ? Для этих двух вопросов нужны разные наблюдения.

## Подготовь две копии манифеста из этапа 7

```bash
cp k8s/10-session-service.yaml k8s/session-base.yaml
cp k8s/10-session-service.yaml k8s/session-next.yaml
```

cp копирует исходный файл в новый путь. При повторении не затирай свои правки. В первом файле укажи image session-service:baseline, во втором session-service:v2. Оставь имя Deployment прежним. Сохрани одну реплику, одинаковые ресурсы, переменные и проверки. Убедись, что обе версии уже загружены. Меняй strategy в spec самого Deployment на уровне replicas. В Service этого поля нет.

## Опыт A · Recreate
```yaml
strategy:
  type: Recreate
```

Убери блок rollingUpdate в обоих файлах. Контроллер при этом обновлении завершает старые Pod до создания новых.

```mermaid
graph LR
  accTitle: Сначала остановка, затем старт
  A[Работает baseline] --> B[Остановка]
  B --> C[Нет готовой копии]
  C --> D[Запуск v2]
  D --> E[Готова v2]
```

```bash
kubectl apply -f k8s/session-base.yaml
kubectl rollout status deployment/session-service -n booking --timeout=180s
kubectl describe deployment session-service -n booking
```

До измерения проверь StrategyType, исходный image и Ready. Если API сообщает о несовместимом rollingUpdate, проверь сохранённую стратегию и явное удаление поля через `rollingUpdate: null` рядом с type: Recreate. В другом терминале наблюдай `kubectl get pods -n booking -w`. -w продолжает вывод до Ctrl+C.

## Измерение

```bash
time ( kubectl apply -f k8s/session-next.yaml && kubectl rollout status deployment/session-service -n booking --timeout=180s )
```

Скобки группируют команды. && запускает ожидание только после успешного apply. rollout status ждёт завершения, --timeout ограничивает наблюдение. Запиши real только при успехе. В измерение входит обращение к API, но не сборка. Проверь новый тег и повтори функциональный тест.

## Опыт B · RollingUpdate

Верни baseline первой командой из опыта A и дождись его готовности. В обоих файлах замени блок стратегии.

```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0
```

type выбирает постепенное обновление. maxSurge разрешает одну дополнительную копию, maxUnavailable задаёт нулевой бюджет недоступности при обновлении. При одной реплике узлу нужно место для второго процесса. Копия в состоянии Terminating может быть видна некоторое время.

```mermaid
graph LR
  accTitle: Сначала готовность новой копии
  A[Работает baseline] --> B[Старт v2]
  B --> C[Проверка готовности]
  C --> D[Остановка baseline]
  D --> E[Работает v2]
```

Снова примени session-base.yaml, дождись rollout status, проверь стратегию через describe. Теперь повтори ту же команду time для session-next.yaml. При сбое не продолжай замеры, проверь Events и readinessProbe. TCP-проба может пройти раньше готовности обработчика HTTP.

## Как увидеть простой

Выбери безопасный GET, который в устойчивом состоянии возвращает 200 и проходит через обновляемый сервис. Не используй создание брони или ввод пароля в цикле. Запусти в отдельном Bash до обоих опытов. Если приложение не даёт такого маршрута, явно укажи, что доступность запросами не проверялась.

```bash
read -rp 'URL проверки: ' URL
while true; do
  date +%T
  curl -sS -o /dev/null -w '%{http_code}\n' --max-time 2 "$URL"
  sleep 1
done
```

read просит URL, while повторяет до Ctrl+C. date +%T печатает время. -sS скрывает индикатор, оставляет ошибки. -o /dev/null отбрасывает тело, -w печатает HTTP-код, --max-time ограничивает запрос двумя секундами. sleep делает паузу. Код 000 означает, что HTTP-ответ не получен. Проверки раз в секунду могут пропустить короткий сбой.

| Стратегия | Переход | real | Ошибки запросов | Что видел в -w |
|---|---|---|---|---|
| Recreate | baseline → v2 | измерь | запиши | порядок остановки |
| RollingUpdate | baseline → v2 | измерь | запиши | момент Ready |

Запиши число наблюдений, ресурсные ограничения и результаты тестов. При отсутствии ошибок корректная формулировка — «за время наблюдения ошибок не зафиксировано». Повтори опыт, если результаты близки. Сохрани выбранную итоговую стратегию и тег в основном манифесте, чтобы последующий apply не вернул старый образ.

[Стратегии Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) · [Проверки готовности](https://kubernetes.io/docs/concepts/workloads/pods/probes/)

## Перед следующим шагом

Объясни различие двух временных шкал и сравни оба перехода при одинаковых условиях.

**Вопрос для защиты.** Доказывает ли успешный rollout отсутствие простоя?
