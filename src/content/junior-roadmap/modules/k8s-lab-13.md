**Этап 13 · Практикум по Kubernetes**

Возьми один модуль, например Session. Сначала зафиксируй рабочую v1, затем меняй только зависимость. При сборке обеих версий используй одинаковое окружение.

```mermaid
graph LR
  accTitle: Цепочка артефактов
  P[pom.xml] --> M[Maven Wrapper]
  M --> J[Исполняемый JAR]
  J --> I[Образ v2]
  I --> N[Узел Minikube]
  N --> D[Deployment]
```

## До изменения

```bash
cd services/session-service
java -version
grep -nE 'java.version|commons-lang3' pom.xml
./mvnw -v
./mvnw clean package
ls -lh target/*.jar
```

cd меняет каталог. java -version показывает установленную JVM. grep -n добавляет номера строк, -E разрешает выбор. Проверь Java в pom.xml и версию, которую видит Maven через -v. ./ запускает Wrapper из каталога модуля. При Permission denied проверь право запуска и Linux-окончания строк. clean очищает результаты предыдущей сборки этого модуля, package компилирует, тестирует и упаковывает его. ls -lh показывает размер в читаемых единицах. Убедись, что найден один исполняемый JAR. Если тестам нужна база, сначала подготовь её. -DskipTests пропускает выполнение тестов и не подтверждает их успех.

## Базовый Dockerfile

Если в проекте есть Dockerfile, изучи его до изменений. Для простого Java 8 приложения с единственным исполняемым архивом можно подготовить такой пример в каталоге модуля.

```dockerfile
FROM eclipse-temurin:8-jre
WORKDIR /app
COPY target/*.jar app.jar
ENTRYPOINT ["java", "-jar", "app.jar"]
```

FROM выбирает среду исполнения по версии проекта. WORKDIR задаёт каталог, COPY переносит собранный файл из контекста. ENTRYPOINT запускает архив напрямую. Здесь нет скрипта ожидания базы. Для честного сравнения сохрани один вариант запуска у обеих версий и дождись готовности зависимостей. Убедись, что .dockerignore не исключает target.

```bash
minikube -p labe image build -t session-service:baseline .
minikube -p labe image ls | grep session-service
```

image build собирает сразу в выбранном профиле, -t задаёт тег, точка означает каталог модуля. baseline — исходная версия для обоих опытов, отдельная от уже работающего тега v1. При таком способе image load не требуется.

## Теперь измени pom.xml

Внутрь существующего dependencies добавь только отсутствующую совместимую зависимость. Пример для учебного проекта с Java 8, если версия согласована с деревом зависимостей.

```xml
<dependency>
  <groupId>org.apache.commons</groupId>
  <artifactId>commons-lang3</artifactId>
  <version>3.18.0</version>
</dependency>
```

dependency объявляет библиотеку, groupId называет группу издателя, artifactId — артефакт, version — версию. Если библиотека уже подключена, выбери другую подходящую зависимость. Проверь управление версиями родительского проекта.

```bash
./mvnw clean package
./mvnw dependency:tree -Dincludes=org.apache.commons:commons-lang3
minikube -p labe image build -t session-service:v2 .
minikube -p labe image ls | grep session-service
git diff -- pom.xml
cd ../..
```

dependency:tree печатает граф зависимостей, -Dincludes фильтрует координаты. git diff показывает изменение относительно индекса, -- отделяет путь. cd ../.. возвращает в src. Проверь оба тега перед замером. Если меняешь только тег без пересборки архива, содержимое может остаться прежним.

## Перед следующим шагом

Покажи три доказательства изменения версии — diff, дерево зависимостей и тег в Minikube.

**Вопрос для защиты.** Почему docker build после изменения pom.xml может оставить старую программу?
