В отчёте должен быть каждый сервис, даже если ошибок не было. Добавь такой сервис в тестовые данные и проверь, сохраняет ли его соединение.

## 1. Соедини события со справочником

В той же сессии, где есть временная checks из первого урока, создай таблицу сервисов. PRIMARY KEY даёт каждой записи уникальный идентификатор. В рабочей схеме внешний ключ может гарантировать, что событие ссылается на существующий сервис.

~~~sql
CREATE TEMP TABLE services (
  name text PRIMARY KEY,
  owner_name text NOT NULL
);
INSERT INTO services VALUES
  ('web', 'frontend'), ('api', 'backend'), ('worker', 'platform');
~~~

INNER JOIN оставит только совпадения. LEFT JOIN сохранит каждый сервис, включая worker без проверок. COUNT(c.service) считает совпавшие записи, а COUNT(*) посчитает и строку worker с пустой правой частью.

~~~mermaid
graph LR
  accTitle: Как LEFT JOIN связывает справочник с проверками
  W["web"] --> WC["200 и 503"]
  A["api"] --> AC["200 и 500"]
  X["worker"] -->|"LEFT JOIN сохраняет строку"| XC["NULL · совпадений нет"]
~~~

~~~sql
SELECT s.name, COUNT(c.service) AS total
FROM services AS s
LEFT JOIN checks AS c ON c.service = s.name
GROUP BY s.name
ORDER BY s.name;
~~~

### Прочитай результат соединения

Если использовал данные из первого урока, в отчёте будет строка `worker | 0`. Попробуй заменить `COUNT(c.service)` на `COUNT(*)`: для worker получится 1, потому что LEFT JOIN оставил строку сервиса с пустой правой частью.

Для сравнения возьми сервисы web и worker и события web и orphan. INNER JOIN вернёт только web. LEFT JOIN вернёт web и worker, у worker поля события будут NULL. FULL OUTER JOIN покажет все три имени, у orphan поля сервиса будут NULL. При нескольких совпадениях справа одна строка слева появится несколько раз.

~~~mermaid
graph LR
  accTitle: Как JOIN влияет на состав результата
  A["web совпал с web"] --> I["INNER: web"]
  A --> L["LEFT: web и worker"]
  B["worker без события"] --> L
  A --> F["FULL: web, worker, orphan"]
  B --> F
  C["orphan без сервиса"] --> F
~~~

Если в отчёте нужны сервисы с нулём ошибок, условие по статусу помести в ON или в агрегат FILTER. Условие по правой таблице в WHERE может убрать строки, где правой записи нет.

## Убедись, что UPDATE затронул нужную строку

BEGIN открывает транзакцию. COMMIT сохраняет её изменения, ROLLBACK отменяет их. Сначала выполни SELECT с тем же условием, которое используешь в UPDATE. Затем проверь RETURNING и сделай ROLLBACK в учебном примере.

~~~sql
BEGIN;
UPDATE services SET owner_name = 'training'
WHERE name = 'worker'
RETURNING name, owner_name;
ROLLBACK;
~~~

**Критерий готовности.** Сохрани в отчёте сервис без событий и отмени изменение одной строки. Следующий урок свяжет эти навыки с индексами и резервными копиями.

## Как объяснить на собеседовании

> «Для списка всех сервисов беру LEFT JOIN. Фильтры по событиям ставлю в ON, а COUNT по идентификатору события даёт ноль там, где совпадений нет.»
