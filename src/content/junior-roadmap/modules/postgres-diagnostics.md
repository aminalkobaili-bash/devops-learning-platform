## С чего начать при медленном запросе

Уточни, какой запрос тормозит, когда началось и ждёт ли он блокировку. Высокая задержка может быть вызвана медленным планом, конкуренцией за данные, диском или сетью. Сначала собери наблюдения.

~~~flow
Разбор медленного запроса
Симптом | Зафиксируй запрос, время и влияние.
Ожидание | Посмотри pg_stat_activity и wait_event.
План | Сравни оценки и фактические строки на учебных данных.
Проверка | Повтори тот же запрос и сравни результат и работу плана.
~~~

## 1. Посмотри план до индекса и после

~~~sql
CREATE TEMP TABLE response_times AS
SELECT i AS id, i % 800 AS duration_ms
FROM generate_series(1, 100000) AS data(i);
ANALYZE response_times;
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM response_times WHERE id = 54321;
CREATE INDEX response_times_id_idx ON response_times (id);
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM response_times WHERE id = 54321;
~~~

Seq Scan читает строки таблицы, Index Scan использует индекс для отбора. Bitmap Scan собирает подходящие адреса и читает страницы группами. Сравни estimated rows, actual rows, loops и buffers. План может отличаться в зависимости от данных и настроек. PostgreSQL может предпочесть Seq Scan, когда подходит значительная часть таблицы. Индексы занимают место и увеличивают работу при записи.

## 2. Различай EXPLAIN и EXPLAIN ANALYZE

EXPLAIN строит план и показывает оценки. ANALYZE в этой команде действительно выполняет запрос. Для учебного сравнения используй SELECT. Команда ANALYZE таблицы отдельно обновляет статистику для планировщика.

## 3. Проверь ожидание

~~~sql
SELECT pid, state, wait_event_type, wait_event,
       pg_blocking_pids(pid) AS blocked_by
FROM pg_stat_activity
WHERE datname = current_database() AND pid <> pg_backend_pid();
~~~

Информация о чужих соединениях зависит от прав роли. Если увидел блокировку, сначала выясни владельца и возраст транзакции. Не завершай чужую сессию на основании одного числа. MVCC позволяет транзакциям видеть подходящие версии строк, а VACUUM помогает освобождать место для повторного использования. WAL используется для восстановления и физической репликации.
