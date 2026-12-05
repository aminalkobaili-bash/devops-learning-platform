## Зачем нужен Docker Swarm

Swarm mode входит в Docker Engine и запускает сервисы на узлах кластера. Менеджеры принимают целевое состояние и назначают задачи узлам. Worker запускает назначенные задачи. Сервис описывает образ и число реплик, task соответствует экземпляру работы, обычно одному контейнеру. Если task завершится, Swarm пытается восстановить нужное число реплик. Для связи сервисов между узлами используется overlay-сеть.

~~~mermaid
graph LR
  R["Registry: собранный образ"] --> M["Manager: 2 реплики web"]
  M --> A["Узел A: task"]
  M --> B["Узел B: task"]
  C["Клиент"] --> P["Опубликованный порт"]
  P --> A
  P --> B
~~~

## От Compose к кластеру

Compose поднимает сервисы и сеть проекта на выбранном Docker Engine. Swarm поддерживает нужное число задач кластера. CI строит образ по Dockerfile и публикует его в registry. Для стека менеджер должен получить уже собранный образ, чтобы узлы могли его скачать. `docker stack deploy` читает совместимый формат Compose v3 и игнорирует `build`. Современный `compose.yaml` проверяй на совместимость отдельно.

| Слой | Файл или инструмент | Результат |
|---|---|---|
| Среда для обучения | Vagrantfile | Одна или несколько Linux-ВМ |
| Сборка | Dockerfile | Образ приложения |
| Локальная проверка | compose.yaml | Сервисы приложения на одном Engine |
| Доставка | .gitlab-ci.yml | Тестирование, сборка, публикация проверенного образа |
| Кластер | Swarm и stack-файл | Реплики и обновление на одном или нескольких узлах |

## Реплики на отдельной учебной ВМ

Выполняй на выделенном учебном Engine. Инициализация меняет режим Engine. Для задания публикация порта не нужна.

~~~bash
docker swarm init
docker service create --name junior-web --replicas 2 nginx:alpine
docker service ls
docker service ps junior-web
docker service scale junior-web=3
docker service ps junior-web
docker service rm junior-web
docker swarm leave --force
~~~

Последняя команда предназначена для одноузлового учебного кластера после удаления сервиса. При нескольких интерфейсах init может попросить `--advertise-addr` с адресом учебного интерфейса. Ограничение числа реплик, ошибки image pull или ресурсов видны в `docker service ps --no-trunc junior-web`. В одноузловом стенде все реплики остаются на одном хосте: отказ хоста остановит их все.

## Как читать stack-файл

~~~yaml
version: "3.8"
services:
  web:
    image: nginx:alpine
    deploy:
      replicas: 2
      update_config:
        parallelism: 1
        failure_action: rollback
~~~

На manager такой файл разворачивают через `docker stack deploy -c stack.yaml junior`. Проверь `docker stack services junior` и удали учебный стек через `docker stack rm junior`. В рабочем релизе используй конкретные версии, проверку готовности и повторный smoke после обновления. Локальные тома разных узлов могут содержать разные данные, поэтому масштабируй stateless-сервис первым.
