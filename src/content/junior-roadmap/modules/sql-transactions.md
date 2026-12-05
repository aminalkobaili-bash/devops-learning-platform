## Где это нужно DevOps

Когда миграция меняет схему или исправление затрагивает данные, важно проверить цель, охват изменений и блокировки. Выполняй примеры в учебной базе.

~~~mermaid
graph LR
  accTitle: Как проверить изменение строки
  N0["SELECT<br/>Проверь строки, которые<br/>попадут под фильтр."] --> N1
  N1["BEGIN<br/>Начни транзакцию перед<br/>изменением."] --> N2
  N2["UPDATE … RETURNING<br/>Посмотри, какие строки<br/>затронуты."] --> N3
  N3["ROLLBACK или COMMIT<br/>В лаборатории отмени. Рабочую<br/>правку фиксируй после<br/>проверки."]
~~~

## 1. Определи допустимые данные

PRIMARY KEY однозначно определяет строку. FOREIGN KEY защищает ссылку на существующую запись. NOT NULL требует значение, UNIQUE ограничивает дубликаты, CHECK проверяет условие.

~~~sql
CREATE TEMP TABLE deploy_training (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  service text NOT NULL,
  version text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'ok', 'failed')),
  UNIQUE (service, version)
);
INSERT INTO deploy_training (service, version, status)
VALUES ('api', 'v1', 'ok'), ('api', 'v2', 'pending');
~~~

## 2. Потренируй изменение и отмену

~~~sql
BEGIN;
SELECT * FROM deploy_training WHERE service = 'api' AND version = 'v2';
UPDATE deploy_training SET status = 'failed'
WHERE service = 'api' AND version = 'v2'
RETURNING id, service, version, status;
ROLLBACK;
SELECT status FROM deploy_training WHERE service = 'api' AND version = 'v2';
~~~

После ROLLBACK ожидается pending. DELETE тоже ограничивай фильтром и проверяй RETURNING в учебной базе. Если команда внутри транзакции завершилась ошибкой, PostgreSQL обычно отвергает последующие команды до отмены транзакции или возврата к заранее созданной точке сохранения.

## 3. Что значит ACID

Атомарность: изменения транзакции фиксируются целиком. Согласованность: ограничения и логика поддерживают правила данных. Изоляция: определяет, как параллельные транзакции видят изменения друг друга. Долговечность: подтверждённые изменения сохраняются при сбое в рамках гарантий настройки. Если две сессии меняют одну строку, вторая может ждать первую. Незакрытая транзакция может удерживать блокировки даже без новых запросов.
