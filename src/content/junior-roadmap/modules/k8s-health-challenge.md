## Сначала исключи ошибку подключения

Представь, что вчера demo работал, а сегодня список пуст. Прежде чем создавать его повторно, вспомни проверки первого урока. `config current-context` показывает текущий выбор, `config get-contexts` перечисляет варианты, `config use-context ИМЯ` меняет выбор для будущих запросов. Сначала предскажи результат каждого шага, затем сравни его с примером.

Ниже самостоятельный сценарий LabEx. На своём компьютере оставь lab. Имя узла узнавай через get nodes, оно может отличаться от имени контекста. В следующем уроке проверим уже само приложение после изменения версии.

# Отчет: Challenge «Проверка состояния Kubernetes»

## Сценарий задания

Кластер Kubernetes v1.35 доступен, но `kubectl` изначально настроен на **неправильный контекст**. Нужно использовать алгоритм проверки состояния: определить текущий контекст → найти нужный → переключиться → подтвердить исправность кластера и узлов.

```mermaid
graph LR
    accTitle: Путь от неверного контекста к проверке узла
    A[Неправильный контекст] --> B[current-context]
    B --> C[get-contexts]
    C --> D[use-context правильный]
    D --> E[cluster-info]
    E --> F[get nodes]
    F --> G[describe node / Conditions]
```

---

## Задача 1. Определить текущий контекст

Первый шаг диагностики — узнать, какой контекст активен. Нельзя работать «вслепую»: kubectl может указывать на другой кластер.

```bash
kubectl config current-context
```

**Ожидаемый результат в challenge:** вывод показывает **не** `labex-v135`, а какой-то другой контекст (например, `wrong-context`, `default` или имя другого кластера). Это и есть исходная проблема.

**Объяснение:**
- `current-context` отвечает на вопрос «какой контекст выбран сейчас».
- Контекст определяет кластер, пользователя и namespace по умолчанию.
- Если контекст неверный — все последующие команды уйдут не в тот кластер или завершатся ошибкой подключения.

---

## Задача 2. Посмотреть список доступных контекстов

Нужно найти правильный контекст среди доступных, а не угадывать имя.

```bash
kubectl config get-contexts
```

**Ожидаемый результат:** таблица со столбцами `CURRENT`, `NAME`, `CLUSTER`, `AUTHINFO`, `NAMESPACE`. Символ `*` в столбце `CURRENT` отмечает активный (неправильный) контекст. Среди строк должен быть контекст `labex-v135`.

**Объяснение:**
- `get-contexts` отвечает на вопрос «какие варианты доступны».
- В реальных kubeconfig контекстов может быть много; смотреть список перед переключением — стандартная привычка.
- Правильный контекст для лабы — `labex-v135` (соответствует подготовленному профилю Kubernetes v1.35).

---

## Задача 3. Переключиться на правильный контекст

```bash
kubectl config use-context labex-v135
```

**Ожидаемый результат:**
```text
Switched to context "labex-v135".
```

**Объяснение:**
- `use-context NAME` меняет локальный выбор клиента.
- Команда **не** запускает, не останавливает и не изменяет кластер — только переключает, куда смотрит kubectl.
- Повторный выбор уже активного контекста безопасен.

---

## Задача 4. Подтвердить переключение

```bash
kubectl config current-context
```

**Ожидаемый результат:**
```text
labex-v135
```

**Объяснение:** проверка после переключения — обязательный шаг, чтобы убедиться, что выбрано именно то, что нужно, а не просто «что-то переключилось».

---

## Задача 5. Проверить подключение к API-серверу

```bash
kubectl cluster-info
```

**Ожидаемый результат:**
```text
Kubernetes control plane is running at https://...
CoreDNS is running at https://...
```

**Объяснение:**
- `cluster-info` запрашивает у активного кластера адреса важных служб: API-сервера и CoreDNS.
- Фраза `is running` показывает, что API-сервер ответил — подключение работает.
- URL плоскости управления — это конечная точка API-сервера.
- CoreDNS обеспечивает обнаружение Service по DNS-имени.
- **Важно:** `is running` не доказывает исправность каждой рабочей нагрузки — ответ API и наличие адреса службы DNS. Работу DNS отдельно проверяют запросом из Pod.

Дополнительно можно проверить версии клиента и сервера:

```bash
kubectl version
```

**Ожидаемый результат:**
```text
Client Version: v1.35.5
Server Version: v1.35.5
```

Строка `Server Version` подтверждает успешное подключение к кластеру.

---

## Задача 6. Проверить готовность узлов

```bash
kubectl get nodes
```

**Ожидаемый результат:**
```text
NAME         STATUS   ROLES           AGE   VERSION
labex-v135   Ready    control-plane   ...   v1.35.5
```

**Объяснение:**
- `STATUS=Ready` — узел может запускать рабочие нагрузки.
- `ROLES=control-plane` — на узле размещена плоскость управления.
- `VERSION` — версия kubelet.
- `AGE` может быть больше длительности сеанса: образ восстановлен из снимка.

Расширенный список:

```bash
kubectl get nodes -o wide
```

**Ожидаемый результат:**
```text
NAME         STATUS   ROLES           AGE   VERSION   INTERNAL-IP    ...   OS-IMAGE
labex-v135   Ready    control-plane   ...   v1.35.5   192.168.49.2   ...   Debian GNU/Linux 12 (bookworm)
```

- `INTERNAL-IP` — адрес узла в сети кластера.
- `EXTERNAL-IP=<none>` — общедоступный адрес не назначен.
- `OS-IMAGE` — Debian ожидаем: Minikube представляет узел в контейнере Docker на базе Debian, хотя бэкенд LabEx на Ubuntu.

---

## Задача 7. Подробная диагностика узла

```bash
kubectl describe node labex-v135
```

**Ожидаемый результат (ключевые поля):**
```text
Name:               labex-v135
Roles:              control-plane
Taints:             <none>
Unschedulable:      false

Conditions:
Type                 Status   Reason
NetworkUnavailable   False    CalicoIsUp
MemoryPressure       False    KubeletHasSufficientMemory
DiskPressure         False    KubeletHasNoDiskPressure
PIDPressure          False    KubeletHasSufficientPID
Ready                True     KubeletReady
```

**Объяснение:**
- `Taints=<none>` — ограничений, отталкивающих Pod, нет.
- `Unschedulable: false` — Kubernetes может размещать нагрузки на узле.
- Для `NetworkUnavailable`, `MemoryPressure`, `DiskPressure`, `PIDPressure` исправное состояние — **False** (проблемы нет).
- Для `Ready` исправное состояние — **True**.
- Всегда смотрите имя условия вместе со значением: `False` для давления — хорошо, `False` для Ready — плохо.
- `Capacity` — общий объём ресурсов узла; `Allocatable` — доступно Pod после системных резервов.

---

## Итоговый алгоритм проверки состояния

```mermaid
graph LR
    accTitle: Итоговый алгоритм и выбор следующего шага
    A[1. current-context] --> B[2. get-contexts]
    B --> C[3. use-context labex-v135]
    C --> D[4. current-context — проверить]
    D --> E[5. cluster-info / version]
    E --> F[6. get nodes — STATUS=Ready]
    F --> G[7. describe node — Conditions]
    G --> H{Всё исправно?}
    H -->|да| OK[API доступен, узлы готовы]
    H -->|нет| DIAG[Диагностика: события, describe pod, логи]
```

```bash
kubectl config current-context
kubectl config get-contexts
kubectl config use-context labex-v135
kubectl config current-context
kubectl cluster-info
kubectl version
kubectl get nodes
kubectl get nodes -o wide
kubectl describe node labex-v135
```

**Критерии исправности кластера:**
- Активный контекст — `labex-v135`.
- `cluster-info` показывает `is running` для control plane и CoreDNS.
- `Server Version` присутствует в выводе `kubectl version`.
- Все узлы в статусе `Ready`.
- В `describe node` условие `Ready=True`, давления ресурсов и `NetworkUnavailable` — `False`, `Unschedulable: false`.

**Частые ошибки и что они значат:**

| Симптом | Причина | Решение |
|---|---|---|
| `The connection to the server ... was refused` | Неверный контекст или кластер недоступен | `kubectl config get-contexts` → `use-context` |
| `current-context` не `labex-v135` | Изначально выбран другой профиль | `kubectl config use-context labex-v135` |
| Узел `NotReady` | Проблема kubelet / сети / давления ресурсов | `kubectl describe node <имя>` → Conditions и Events |
| `cluster-info` не отвечает | API-сервер недоступен | Проверить контекст, версию, подключение |
