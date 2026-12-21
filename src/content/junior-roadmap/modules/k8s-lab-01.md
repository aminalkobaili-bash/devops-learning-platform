**Этап 1 · Практикум по Kubernetes**

Узел может быть Ready и при этом принадлежать чужому окружению. До первой записи проверь пользователя, подключение и доступную память.

```mermaid
graph LR
  accTitle: Как kubectl выбирает адрес
  K[kubectl] --> F[kubeconfig]
  F --> C[Контекст]
  C --> A[API сервера]
  C --> U[Учётная запись]
  C --> N[Namespace по умолчанию]
```

```bash
cd ~/booking/src
pwd
whoami
git branch --show-current
git status --short
docker version
minikube profile list
minikube status -p labe
kubectl config current-context
kubectl --context=labe get nodes
```

- cd переходит в каталог. pwd печатает путь. От него зависят все относительные пути ниже.
- whoami показывает пользователя Linux. У root и обычного пользователя разные домашние каталоги, а значит, могут отличаться профили Minikube и настройки kubectl. Если labe пропал, сначала проверь пользователя предыдущего запуска.
- git branch с --show-current печатает только текущую ветку. Сверь её с рабочей веткой. git status с --short кратко показывает изменённые и новые файлы. Запомни исходное состояние.
- docker version проверяет клиент и сервер Docker. При отсутствии Server проверь Docker Desktop и интеграцию с дистрибутивом WSL.
- minikube profile list показывает локальные кластеры. status проверяет узел, kubelet и API. -p выбирает профиль Minikube. Если существующий labe остановлен, запусти minikube start -p labe и повтори проверку.
- kubectl config current-context показывает выбранное подключение. Контекст объединяет кластер, учётные данные и, возможно, namespace. Команда get nodes запрашивает узлы у API. --context=labe выбирает подключение только на этот вызов. Ожидай Ready.
- Если labe точно твой учебный кластер, а текущий контекст другой, kubectl config use-context labe переключит последующие команды на него. Проверь current-context ещё раз. Дальше нужен labe во всех терминалах.

```bash
kubectl get pods -A
kubectl top nodes
kubectl describe node labe
```

-A показывает Pod во всех пространствах имён. Проверь, что осталось от предыдущего запуска. top nodes показывает текущее потребление CPU и памяти. Если метрик нет, см. этап 12. describe выводит подробности узла, подставь имя из get nodes. В Allocatable смотри доступный для Pod объём, в Allocated resources — уже запрошенные ресурсы. Запрошенная память и фактическое потребление могут отличаться. При 4 ГБ семь JVM вместе с БД и очередью могут не поместиться.

Пример пути ~/booking/src замени своим. Если ты уже в src, пропусти cd. В WSL диск D доступен через /mnt/d. Не переключайся на root для исправления отсутствующего профиля.

```bash
kubectl get ns
kubectl get all -n default
kubectl describe node labe | grep -A 8 -E '^(Capacity|Allocatable):'
```

ns сокращает namespaces. all выводит основные объекты, ConfigMap и Secret запрашивай отдельно. -n ограничивает область запроса. В grep -A 8 добавляет восемь строк после совпадения, -E включает варианты через |. Capacity показывает общий объём. В top значение 141m означает 0,141 CPU, 660Mi — 660 мебибайт. По округлённому проценту нельзя точно восстановить размер памяти.

```mermaid
graph LR
  accTitle: Разделение имён на общем узле
  A[Кластер] --> B[default]
  A --> C[booking]
  A --> D[kube-system]
  B --> E[Старые приложения]
  C --> F[Новые приложения]
  D --> G[CoreDNS]
```

## Отдельная область для упражнений

```bash
kubectl get namespace booking
```

Если получаешь NotFound, создай отдельное пространство для упражнения. Если оно есть, сначала проверь его содержимое через kubectl get pods -n booking. При ошибке подключения вернись к шагу 1.

```bash
kubectl create namespace booking
kubectl explain deployment.spec
kubectl explain deployment.spec.template.spec.containers.env.valueFrom
kubectl explain service.spec.ports
```

create namespace создаёт область имён. Она отделяет имена объектов от default, ресурсы узла остаются общими. -n booking у kubectl выбирает эту область. explain открывает справку API по указанному полю. Точки обозначают вложенность YAML.

```bash
kubectl get namespace booking
kubectl get all -n booking
mkdir -p k8s
ls -la
```

Active означает, что пространство доступно. В новом пространстве пустой ответ get all ожидаем. mkdir создаёт каталог, -p допускает уже существующий каталог и создаёт родителей. У ls флаг -l выводит подробности, -a включает скрытые файлы. Здесь -p имеет другой смысл, чем у Minikube.

## Перед следующим шагом

Сравни списки ресурсов в default и booking. Объясни, почему их потребление памяти суммируется.

**Вопрос для защиты.** Что меняет -n booking?
