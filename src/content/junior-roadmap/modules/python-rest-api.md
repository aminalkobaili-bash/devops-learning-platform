## Как читать контракт API

REST — архитектурный стиль. В типичном REST API клиент обращается к ресурсам по URI и использует стандартные методы HTTP. Например, GET /deployments/42 получает представление выкладки. Каждый запрос несёт нужный серверу контекст. JSON — частый формат представления, OpenAPI описывает контракт в машиночитаемом виде. До первого запроса найди метод и путь, схему параметров, способ доступа, формат ответа, возможные ошибки и ограничения частоты.

~~~mermaid
graph LR
  accTitle: Что происходит при вызове REST API
  C["Python-клиент"] -->|"метод, URL, заголовки"| A["API"]
  A --> P{"Можно<br/>выполнить?"}
  P -->|"Да"| O["2xx · JSON или<br/>пустое тело"]
  P -->|"Нет"| E["4xx или 5xx<br/>обработка по контракту"]
~~~

## Методы и ответы

| Метод | Пример | Что помнить |
| --- | --- | --- |
| GET | /deployments/42 | Читает данные, безопасен по смыслу HTTP. |
| POST | /deployments | Создаёт или запускает операцию. Повтор может создать дубликат. |
| PUT | /deployments/42 | Обычно заменяет представление. Повтор того же запроса рассчитан на тот же итоговый эффект. |
| PATCH | /deployments/42 | Меняет часть данных. Идемпотентность зависит от операции. |
| DELETE | /deployments/42 | Запрашивает удаление. Второй ответ может быть другим, хотя итоговое состояние то же. |

200 обычно сопровождает успешный ответ, 201 — создание ресурса, 202 — принятие операции для дальнейшего выполнения, 204 — успех без тела. 400 указывает на проблему запроса, 401/403 связаны с доступом, 404 — с отсутствием ресурса или его намеренным сокрытием. При 429 учитывай ограничения и Retry-After, если API его возвращает. При 5xx выясни, какой компонент ошибся.

## Сделай запрос вручную и затем автоматизируй

Создай файл deployments.json со строкой {"status":"ready"} в отдельной папке. В ней запусти python3 -m http.server 8000 --bind 127.0.0.1. Это локальная имитация чтения JSON. В другом окне проверь ответ:

~~~bash
curl -i --max-time 3 http://127.0.0.1:8000/deployments.json
~~~

~~~python
import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

def fetch_status(url: str) -> str:
    request = Request(url, headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=3) as response:
            payload = json.load(response)
    except HTTPError as error:
        raise RuntimeError(f"HTTP {error.code}") from error
    except (URLError, TimeoutError) as error:
        raise RuntimeError("API is unreachable") from error
    except (ValueError, UnicodeError) as error:
        raise RuntimeError("Invalid JSON response") from error
    if not isinstance(payload, dict) or not isinstance(payload.get("status"), str):
        raise RuntimeError("Response does not contain a status string")
    return payload["status"]
~~~

В этой функции контракт требует JSON со статусом, поэтому 204 для неё был бы неожиданным ответом. В реальном клиенте для другого endpoint проверяй код и Content-Type перед чтением тела. При списках проходи страницы по курсору или ссылке, которую отдаёт API. Ограничивай число попыток и время ожидания. Для POST с побочным эффектом повторяй запрос только по известному контракту, например с поддерживаемым ключом идемпотентности.
