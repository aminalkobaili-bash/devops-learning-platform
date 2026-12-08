Сделай три прогона: исправная страница, поломка её проверки и неправильный HTTP-путь. В каждом посмотри, какая job ещё успела отработать и когда становится доступен ручной шаг.

## Собери пайплайн с нуля

В отдельном учебном GitLab-проекте с доступным Docker executor создай два файла. Содержимое `index.html` — `<h1>Junior CI</h1>`. Скопируй конфигурацию в `.gitlab-ci.yml`. Упражнение использует временный HTTP внутри job. Ручной gate подтверждает готовность артефакта без выкладки на внешнюю среду.

~~~mermaid
graph LR
  T["test: проверка HTML"] --> B["package: dist + SHA"]
  B --> S["smoke: HTTP внутри job"]
  B --> M["release gate: ручной шаг"]
  S --> M
~~~

~~~yaml
default:
  image: alpine:3
stages: [test, build, staging, release]

test:
  stage: test
  script:
    - test -s index.html
    - grep -q 'Junior CI' index.html

package:
  stage: build
  script:
    - mkdir -p dist
    - cp index.html dist/
    - 'printf "%s\n" "$CI_COMMIT_SHA" > dist/version.txt'
  artifacts:
    paths: [dist/]
    expire_in: 1 week

smoke:
  stage: staging
  image: python:3.12-alpine
  needs:
    - job: package
  script:
    - python -m http.server 8080 --bind 127.0.0.1 --directory dist &
    - |
      for attempt in 1 2 3 4 5; do
        wget -T 1 -qO page.html http://127.0.0.1:8080/ && break
        sleep 1
      done
    - grep -q 'Junior CI' page.html
    - 'test "$(wget -T 5 -qO- http://127.0.0.1:8080/version.txt)" = "$CI_COMMIT_SHA"'

release_gate:
  stage: release
  needs:
    - job: package
    - job: smoke
      artifacts: false
  rules:
    - if: '$CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH'
      when: manual
      allow_failure: false
  script:
    - 'test "$(cat dist/version.txt)" = "$CI_COMMIT_SHA"'
    - 'printf "Release approved: %s\n" "$CI_COMMIT_SHA"'
~~~

## Прогони по шагам

1. В feature-ветке запусти pipeline. Должны появиться test, package и smoke. Скачай артефакт и сравни version.txt с полным SHA.
2. Удали строку Junior CI в отдельном коммите. Тест падает, продвижения артефакта нет. Найди ошибку в логе.
3. Верни строку, затем временно смени URL в smoke на /missing. Build зелёный, smoke красный. Найди первый упавший запрос и верни URL.
4. После слияния в основную ветку проверь, что gate блокирует завершение. Нажми Play и сверь SHA в логе. Запиши, почему smoke и gate получили одинаковую версию.
5. Убери зависимость smoke от package или отключи её artifacts и объясни отсутствие dist. Восстанови конфигурацию.

## Что показать на собеседовании

Подготовь три прогона: зелёный, красный на тесте и красный на HTTP-проверке. За минуту объясни, чей именно артефакт передаётся между jobs, почему release ждёт smoke и как добавить настоящий staging и registry.

## Как объяснить на собеседовании

> «Мой pipeline проверяет вход, собирает dist, сверяет SHA по HTTP и открывает выпуск после smoke. При ошибке смотрю первую упавшую job и её входные данные.»
