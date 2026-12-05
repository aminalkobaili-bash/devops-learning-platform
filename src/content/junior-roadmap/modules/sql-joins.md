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

## 2. Проверь изменение до коммита

BEGIN открывает транзакцию. COMMIT сохраняет её изменения, ROLLBACK отменяет их. Сначала выполни SELECT с тем же условием, которое используешь в UPDATE. Затем проверь RETURNING и сделай ROLLBACK в учебном примере.

~~~sql
BEGIN;
UPDATE services SET owner_name = 'training'
WHERE name = 'worker'
RETURNING name, owner_name;
ROLLBACK;
~~~

**Критерий готовности.** Сохрани в отчёте сервис без событий и отмени изменение одной строки. Следующий урок свяжет эти навыки с индексами и резервными копиями.
