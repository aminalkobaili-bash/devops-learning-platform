## Разбери один сервис · 50 минут

Представь учебный каталог книг. В properties есть `jdbc:postgresql://${DB_HOST}:5432/books`. Spring подставляет значение DB_HOST при запуске. В соседнем Pod работает база. localhost внутри каталога приведёт обратно в его собственный Pod. Для базы нужен DNS её Service, например books-db в том же namespace.

Составь таблицу для одного своего модуля. Для каждой переменной запиши потребителя, источник, имя ключа и способ проверки. Сверь порт клиента с port сервиса и targetPort с портом процесса. Проверь также имя базы в SQL и настройки брокера.

## Как читать YAML

apiVersion и kind определяют тип объекта, metadata.name задаёт имя. В Deployment ищи spec.replicas, затем spec.selector и spec.template. Метки шаблона должны удовлетворять селектору. Внутри шаблона контейнер получает окружение через env. Вот один элемент списка env для учебного каталога.

```yaml
- name: DB_HOST
  valueFrom:
    configMapKeyRef:
      name: catalog-settings
      key: database
```

[ConfigMap](https://kubernetes.io/docs/concepts/configuration/configmap/) хранит обычные параметры. Для пароля используй [Secret](https://kubernetes.io/docs/concepts/configuration/secret/) и secretKeyRef. Имя переменной и ключ могут отличаться. Ссылки ищутся в namespace Pod. Base64 обратим. Проверяй декодирование на вымышленном значении, скрывай реальные данные на скриншотах. Обновление переменной окружения требует замены Pod.

## Как локализовать ошибку

Если контейнер не стартовал, посмотри Events в `kubectl describe pod ИМЯ`. При CreateContainerConfigError проверь имя объекта и ключ. Если процесс уже завершился, прочти `kubectl logs ИМЯ_POD --previous`. Для выбора контейнера добавь `-c ИМЯ`. При ошибке подключения различай отсутствие DNS, отказ TCP и отказ авторизации. Применённый манифест базы ещё не доказывает её готовность.
