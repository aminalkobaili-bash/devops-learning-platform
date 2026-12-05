## Где это нужно DevOps

Сводки помогают найти сервисы с ошибками, сопоставить релизы с событиями и быстро проверить состояние данных. Используй checks и services из предыдущих уроков в одной сессии. Если закрыл psql, заново выполни создание обеих временных таблиц.

~~~mermaid
graph LR
  accTitle: Как строится сводка запросов
  N0["WHERE<br/>Отбирает исходные строки,<br/>например статусы 5xx."] --> N1
  N1["GROUP BY<br/>Собирает строки по сервису."] --> N2
  N2["HAVING<br/>Отбирает группы, например с<br/>числом ошибок больше нуля."] --> N3
  N3["ORDER BY<br/>Упорядочивает результат для<br/>чтения."]
~~~

## 1. Посчитай ошибки и сохрани нули

Агрегат с FILTER считает только строки с условием. Если хочешь показать сервисы без событий, начни со справочника и используй LEFT JOIN.

~~~sql
SELECT s.name,
       COUNT(c.service) AS total,
       COUNT(*) FILTER (WHERE c.status BETWEEN 500 AND 599) AS errors
FROM services s
LEFT JOIN checks c ON c.service = s.name
GROUP BY s.name
ORDER BY s.name;
~~~

## 2. Раздели сложный запрос

CTE через WITH именует промежуточный набор для следующего запроса. EXISTS даёт true, если подзапрос нашёл хотя бы одну подходящую строку. Когда тебе нужно только наличие ошибки, EXISTS проще объяснить, чем JOIN и удаление дубликатов.

~~~sql
WITH failed_checks AS (
  SELECT service FROM checks WHERE status BETWEEN 500 AND 599
)
SELECT name
FROM services s
WHERE EXISTS (SELECT 1 FROM failed_checks f WHERE f.service = s.name)
ORDER BY name;
~~~

## 3. Сохрани строки и вычисли место внутри группы

GROUP BY сворачивает строки. Оконная функция сохраняет каждую строку и вычисляет значение по группе. Здесь оцениваем место запроса по длительности внутри одного сервиса.

~~~sql
SELECT service, status, duration_ms,
       ROW_NUMBER() OVER (PARTITION BY service ORDER BY duration_ms DESC, status) AS position
FROM checks;
~~~

## 4. Прочитай гибкое поле JSONB

JSONB хранит разобранную структуру JSON. Используй его для дополнительных свойств, которые меняются между событиями. Поля с устойчивой схемой, типами и связями удобнее проверять обычными столбцами. Оператор -> читает JSON, ->> возвращает текст.

~~~sql
SELECT '{"deploy":{"version":"v2"}}'::jsonb -> 'deploy' ->> 'version' AS version;
~~~
