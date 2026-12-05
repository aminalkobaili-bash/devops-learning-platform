**Связь с Linux.** Сохрани SQL в файл и запускай его из терминала через psql. Для примеров нужна учебная PostgreSQL-база. Можно использовать уже установленную PostgreSQL или учебную VM.

## 1. Подготовь данные

В одной сессии psql создай временную таблицу. Данные автоматически исчезнут при закрытии соединения.

~~~sql
CREATE TEMP TABLE checks (
  service text NOT NULL,
  status integer NOT NULL,
  duration_ms integer NOT NULL
);
INSERT INTO checks VALUES
  ('web', 200, 80), ('web', 503, 150),
  ('api', 200, 45), ('api', 500, 160);
~~~

## 2. Прочитай только нужное

~~~mermaid
graph LR
  accTitle: Логический порядок простой выборки
  N0["FROM<br/>Берёт строки из checks."] --> N1
  N1["WHERE<br/>Оставляет только статусы от<br/>500 до 599."] --> N2
  N2["SELECT<br/>Выбирает столбцы для<br/>результата."] --> N3
  N3["ORDER BY и LIMIT<br/>Упорядочивают результат и<br/>ограничивают число строк."]
~~~

SELECT выбирает столбцы, WHERE оставляет строки по условию. BETWEEN включает границы. ORDER BY задаёт порядок, LIMIT ограничивает количество. Без ORDER BY порядок результата не гарантируется.

~~~sql
SELECT service, status, duration_ms
FROM checks
WHERE status BETWEEN 500 AND 599
ORDER BY duration_ms DESC, service
LIMIT 5;
~~~

## 3. Собери сводку

COUNT(*) считает строки. GROUP BY формирует группы. HAVING отбирает уже сгруппированные результаты. Для поиска отсутствующего значения используй IS NULL.

~~~sql
SELECT service, COUNT(*) AS errors
FROM checks
WHERE status >= 500
GROUP BY service
ORDER BY service;
~~~

**Критерий готовности.** Ты можешь прочитать запрос по частям и объяснить, почему в итог попали конкретные строки.
