## Что именно делает docker run

docker run создаёт контейнер и запускает в нём команду. docker create создаёт контейнер, docker start запускает уже созданный. docker exec запускает дополнительный процесс в работающем контейнере. Он удобен для диагностики, но внесённые вручную изменения не становятся частью образа.

~~~mermaid
graph LR
  accTitle: Жизненный цикл контейнера
  I["Образ"] -->|"create"| C["Создан"]
  C -->|"start"| R["Работает"]
  R -->|"PID 1 завершился или stop"| S["Остановлен"]
  S -->|"start"| R
  S -->|"rm"| X["Контейнер удалён"]
~~~

## Запусти сервис и найди его

~~~bash
docker run -d --name docker-course-web -p 127.0.0.1:18080:80 nginx:alpine
docker ps --filter name=docker-course-web
curl -i http://127.0.0.1:18080/
docker logs --tail 20 docker-course-web
docker exec docker-course-web nginx -t
~~~

-d запускает в фоне, --name задаёт имя, -p публикует порт. docker logs читает вывод, доступный через настроенный драйвер логирования; приложение обычно пишет в stdout и stderr. docker inspect показывает низкоуровневую конфигурацию и состояние. Не публикуй его полный вывод, если в окружении могут быть секреты.

## Почему контейнер закрывается

Контейнер работает, пока жив главный процесс. Если команда завершилась, смотри docker ps -a, статус и логи. Если запускаешь shell вместо приложения или запускаешь фонового демона без процесса на переднем плане, контейнер может быстро остановиться. docker stop даёт процессу время завершиться перед принудительной остановкой.

~~~bash
docker stop docker-course-web
docker ps -a --filter name=docker-course-web
docker start docker-course-web
curl -fsS http://127.0.0.1:18080/ > /dev/null
docker stop docker-course-web
docker rm docker-course-web
~~~

Режим Up подтверждает, что главный процесс работает. Отдельный HTTP-запрос подтверждает, что сервис отвечает на нужном адресе и порту.
