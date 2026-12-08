На одном nginx попробуй получить рабочий ответ, 404 и ошибку шлюза. Смотри, какие ответы появляются после изменения пути, а какие — после остановки приложения.

## Что собираем

Добавь два файла в отдельную папку. nginx принимает HTTP с твоего компьютера и передаёт запрос приложению Python. У приложения нет опубликованного порта. Оно читает стартовую страницу из тома `site-data`. Так можно менять контейнеры, сохраняя данные приложения.

~~~mermaid
graph LR
  H["Браузер или curl"] -->|"127.0.0.1:18080"| W["web: nginx"]
  W -->|"DNS Compose, app:8000"| A["app: Python"]
  A -->|"Читает и пишет /srv"| V[("site-data")]
  P["site.conf"] -->|"Bind mount, read-only"| W
~~~

## Шаг 1. Создай compose.yaml и site.conf

~~~yaml
services:
  web:
    image: nginx:alpine
    ports:
      - "127.0.0.1:18080:80"
    volumes:
      - ./site.conf:/etc/nginx/conf.d/default.conf:ro
    depends_on:
      app:
        condition: service_healthy
  app:
    image: python:3.12-alpine
    volumes:
      - site-data:/srv
    command:
      - sh
      - -c
      - >-
        test -f /srv/index.html || printf 'version=1\n' > /srv/index.html;
        exec python -m http.server 8000 --bind 0.0.0.0 --directory /srv
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/', timeout=2).close()"]
      interval: 3s
      timeout: 2s
      retries: 10
volumes:
  site-data:
~~~

~~~nginx
server {
    listen 80;
    location / {
        proxy_connect_timeout 2s;
        proxy_read_timeout 5s;
        proxy_pass http://app:8000;
    }
}
~~~

Команда запуска сначала создаёт стартовый файл, если его нет, затем `exec` заменяет shell процессом Python. Проверка готовности выполняется внутри app и обращается к нему через loopback. nginx ожидает успешной проверки app при запуске. Python здесь служит учебным HTTP-сервером.

## Шаг 2. Пройди маршрут запроса

~~~bash
docker compose config --quiet
docker compose up -d --wait
docker compose ps
curl -i http://127.0.0.1:18080/
curl -i http://127.0.0.1:18080/missing
docker compose exec web wget -qO- http://app:8000/
docker compose logs --tail 30 web app
~~~

Первый запрос должен дать `200` и `version=1`. Второй — `404`. Запрос из nginx проверяет внутреннюю сеть и DNS. В логах nginx ищи метод, путь и статус. В логах app проверь, дошёл ли нужный путь до Python. Регулярные запросы к `/` могут приходить от healthcheck.

## Шаг 3. Останови приложение и объясни ошибку nginx

~~~bash
docker compose stop app
curl -i http://127.0.0.1:18080/
docker compose ps -a
docker compose logs --tail 20 web
docker compose start app
curl -i http://127.0.0.1:18080/
~~~

Пока app остановлен, nginx вернёт `502 Bad Gateway`, если соединение отклонено, или `504 Gateway Timeout`, если истечёт время ожидания. Загляни в логи и найди, что случилось на твоём стенде. После старта повтори запрос, когда app готов. При `404` в предыдущем шаге upstream был доступен и ответил, что запрошенного файла нет.

## Шаг 4. Докажи, что данные переживают пересоздание

~~~bash
docker compose exec -T app sh -c 'echo version=2 > /srv/index.html'
curl -fsS http://127.0.0.1:18080/
docker compose down
docker compose up -d --wait
curl -fsS http://127.0.0.1:18080/
docker compose down
~~~

Оба запроса должны показать `version=2`. Запускай команды из той же папки, чтобы имя Compose-проекта и том совпали. Оставшийся том можно увидеть через `docker volume ls`. Для следующего прогона с чистыми данными выполни `docker compose down -v` в папке именно этого стенда.

## Как рассказать о работе на собеседовании

«Я поднял два сервиса. Проверил опубликованный порт с хоста, затем проверил внутренний HTTP из nginx. Остановил app и нашёл причину ошибки шлюза в логах. После перезапуска проверил ответ 200. Затем пересоздал контейнеры и убедился, что файл в томе сохранился».

## Как объяснить на собеседовании

> «По внешнему запросу, журналу прокси и проверке upstream отличаю ошибку пути от проблемы подключения. После пересоздания сверяю данные в томе.»
