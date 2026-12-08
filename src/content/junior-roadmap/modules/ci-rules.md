Один push дал два пайплайна с одинаковым SHA. Посмотри источник у каждого: правила могли разрешить и событие ветки, и событие открытого MR.

## Два уровня условий

`workflow: rules` решает, создать ли pipeline. `rules` внутри job решает, включить ли задание. Срабатывает первое совпадение. Если ни одно правило job не подошло, задания не будет. Переменная из script появляется слишком поздно для rules.

~~~mermaid
graph LR
  E["Событие"] --> W{"Workflow разрешил?"}
  W -->|Да| J{"Правило job подошло?"}
  W -->|Нет| N["Pipeline отсутствует"]
  J -->|Да| O["Job добавлена"]
  J -->|Нет| S["Job отсутствует"]
~~~

~~~yaml
workflow:
  rules:
    - if: '$CI_PIPELINE_SOURCE == "merge_request_event"'
    - if: '$CI_COMMIT_TAG'
    - if: '$CI_PIPELINE_SOURCE == "push" && $CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS'
      when: never
    - if: '$CI_PIPELINE_SOURCE == "push" && $CI_COMMIT_BRANCH'

verify:
  rules:
    - when: on_success
  script:
    - echo "run checks"

release_candidate:
  rules:
    - if: '$CI_COMMIT_TAG'
  script:
    - echo "check release candidate"
~~~

Проверь матрицу вручную. Push в ветку без MR создаёт pipeline ветки. Push при открытом MR создаёт только MR pipeline. Тег создаёт verify и release_candidate. Расписание этим workflow не разрешено. Чтобы тяжёлая job запускалась только для нужной папки, используй `changes` вместе с `if` в одном правиле. Тогда должны совпасть оба условия. В событиях без обычного push явно проверь базу сравнения, при необходимости задай `compare_to`.

## Проверяй отдельно синтаксис и поведение

Pipeline Editor и CI Lint помогают обнаружить ошибки конфигурации. Успешная симуляция для одной ветки не подтверждает запуск на MR, теге и расписании. В учебном проекте сравни типы запусков в интерфейсе и запиши ожидаемый набор jobs на каждое событие.

## Как объяснить на собеседовании

> «Workflow решает, создать ли пайплайн. Rules задания решают, появится ли конкретная job. После исправления сверяю матрицу push, MR и тегов.»
