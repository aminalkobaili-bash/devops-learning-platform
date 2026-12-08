Сборка успешно загрузила dist, но downstream не видит файлы. Посмотри связи needs: они влияют и на порядок запуска, и на загрузку артефактов.

## Что остаётся после job

`artifacts` передают собранный результат, отчёт или файл версии следующей job либо человеку. `cache` экономит время установки зависимостей. Новый runner с пустым кешем должен успешно собрать проект. Отчёт JUnit оформляет результат в интерфейсе, а успех тестовой job определяет код выхода.

~~~mermaid
graph LR
  K["Кеш зависимостей"] -.-> B["package"]
  B --> A["Artifact: dist и SHA"]
  A --> V["verify-package через needs"]
~~~

По умолчанию стадии задают барьеры. С `needs` GitLab ждёт перечисленные зависимости и может запустить job раньше завершения всей предыдущей стадии. Такая job скачивает artifacts только у jobs из needs с разрешённой загрузкой. Если producer иногда исключается через rules, согласуй условия обеих jobs. `optional: true` годится, только если consumer действительно умеет работать без producer.

~~~yaml
default:
  image: alpine:3
stages: [build, verify]

package:
  stage: build
  script:
    - mkdir -p dist
    - cp index.html dist/
    - 'printf "%s\n" "$CI_COMMIT_SHA" > dist/version.txt'
  artifacts:
    paths: [dist/]
    expire_in: 1 week

verify_package:
  stage: verify
  needs:
    - job: package
      artifacts: true
  script:
    - test -s dist/index.html
    - 'test "$(cat dist/version.txt)" = "$CI_COMMIT_SHA"'
~~~

Для Node.js пример ускорения — `npm ci --cache .npm --prefer-offline`. Сохраняй .npm/ через cache и ключ `key: { files: [package-lock.json] }`. Lockfile меняет ключ при изменении набора зависимостей. Для нескольких runner проверь, используют ли они общее хранилище кеша.

Если пропал dist, начни с пути относительно корня checkout, лога загрузки artifacts, срока хранения и needs. Для долгоживущих релизов публикуй итоговый артефакт в подходящем registry.

Для тренировки временно поменяй у `verify_package` значение `artifacts: true` на `false`. Если в репозитории нет готовой папки `dist`, проверка `test -s dist/index.html` завершится с кодом 1, хотя `package` успешно закончит сборку. Верни `true` и сравни начало логов проверки: там должна появиться загрузка артефакта.

## Как объяснить на собеседовании

> «Готовые файлы передаю через artifacts и объявляю producer в needs. Cache использую для ускорения. Сборка должна пережить пустой кеш.»
