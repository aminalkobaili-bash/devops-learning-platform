export const resources = [
  ['DevOps Exercises', 'https://github.com/bregman-arie/devops-exercises', 'Вопросы и упражнения по Linux, Docker, Kubernetes, CI/CD и облакам.'],
  ['Kubernetes The Hard Way', 'https://github.com/kelseyhightower/kubernetes-the-hard-way', 'Устройство кластера после базовой практики с Pod, Deployment и Service.'],
  ['90 Days of DevOps', 'https://github.com/MichaelCade/90DaysOfDevOps', 'Темы и лабораторные для длинного учебного цикла.'],
  ['DevOps Roadmap', 'https://github.com/devopshobbies/devops-roadmap', 'Карта тем для выбора следующего навыка и повторения.'],
]

const cycles = [
  ['Linux: терминал', '/learn/linux/linux-terminal', 'Разбери устройство Linux и роль Bash.', 'Повтори пути и горячие клавиши.', 'Из терминала найди каталог, создай дерево и собери архив.', 'Покажи команды без подсказки и запиши результат.'],
  ['Linux: файлы и права', '/learn/linux/linux-permissions', 'Разбери владельца и режим 640.', 'Объясни разницу прав файла и каталога.', 'Воспроизведи Permission denied в своём каталоге и диагностируй через namei.', 'Найди конфигурацию и нужные строки через find и grep.'],
  ['Linux: Bash', '/learn/linux/linux-scripting', 'Повтори stdout, stderr и pipefail.', 'Разбери аргументы и коды выхода.', 'Напиши проверку журнала и прогони три граничных случая.', 'Отфильтруй 5xx по пути и объясни каждый шаг конвейера.'],
  ['Linux: эксплуатация', '/learn/linux/linux-lab', 'Повтори PID, SIGTERM, RSS и available.', 'Повтори df, du, inode и systemctl.', 'Подключись по SSH к своей VM и проверь журнал службы.', 'Пройди итоговую диагностику Linux и запиши собственный разбор.'],
  ['Git: история', '/learn/git/git-basics', 'Разбери рабочую папку, индекс и HEAD.', 'Объясни две команды diff.', 'Создай репозиторий и покажи различие staged и unstaged.', 'Сделай коммит и найди версию файла по SHA.'],
  ['Git: команда', '/learn/git/git-team', 'Повтори fetch, pull и merge.', 'Объясни rebase и revert.', 'Смоделируй конфликт на двух ветках и разреши его.', 'Отмени учебный коммит и пройди практику Git на собеседовании.'],
  ['SQL: чтение', '/learn/sql/sql-start', 'Подключись к PostgreSQL и проверь базу.', 'Повтори SELECT, WHERE и ORDER BY.', 'Создай учебные таблицы и выполни фильтрацию и сортировку.', 'Напиши JOIN, который сохраняет сервис без событий.'],
  ['SQL: сводки и модели', '/learn/sql/sql-reporting', 'Разбери GROUP BY и HAVING.', 'Сравни SQL и NoSQL по двум сценариям.', 'Сделай отчёт по ошибкам через CTE и EXISTS.', 'Потренируй оконную функцию и чтение JSONB.'],
  ['PostgreSQL: изменения', '/learn/sql/sql-transactions', 'Повтори ограничения и ACID.', 'Объясни ожидание блокировки.', 'Пройди UPDATE с RETURNING и ROLLBACK.', 'Сравни планы запроса до и после индекса.'],
  ['PostgreSQL: восстановление', '/learn/sql/postgres-recovery', 'Повтори роль и права схемы и таблицы.', 'Объясни RPO и RTO.', 'Сними дамп и восстанови его в отдельную базу.', 'Сверь строки и объясни различие между репликой и резервной копией.'],
  ['Сети: от IP к HTTP', '/learn/networks/networking', 'Проследи маршрут запроса по схеме.', 'Повтори IP, порт, CIDR и DNS.', 'Найди интерфейс и маршрут в VM, проверь имя через dig.', 'Проверь TLS и HTTP через curl, запиши признаки каждого этапа.'],
  ['Сети: диагностика', '/learn/networks/network-proxy-lab', 'Различи отказ подключения, таймаут и HTTP-ответ.', 'Повтори назначение nginx и upstream.', 'Подними стенд и получи 200, 404 и 502.', 'Восстанови upstream и проверь исходный запрос с клиента.'],
  ['Python: ООП', '/learn/python/python-oop', 'Объясни четыре принципа ООП.', 'Разложи пример HealthService по SOLID.', 'Напиши объект результата и тест с заглушкой.', 'Добавь альтернативный источник статуса без изменения сервиса.'],
  ['Python: доступ и API', '/learn/python/python-auth', 'Повтори AAA и 401/403.', 'Сравни REST, GraphQL и ABI.', 'Напиши клиент REST и обработай ошибку GraphQL в ответе с HTTP 200.', 'Собери C-библиотеку и проверь вызов из Python.'],
  ['Docker: образ и контейнер', '/learn/docker/docker', 'Повтори образ, контейнер и Dockerfile.', 'Разбери порты и слои.', 'Собери образ своего сервиса и опубликуй порт на loopback.', 'Повтори запуск через Compose и проверь данные в томе.'],
  ['GitLab: CI/CD', '/learn/gitlab/gitlab-pipeline', 'Разбери job, stage и runner.', 'Сравни cache и artifacts.', 'Сделай зелёный и красный запуск пайплайна.', 'Проверь версию после выкладки и опиши откат.'],
  ['Эксплуатация: доступ и метрики', '/learn/devops/13-observability', 'Повтори минимальные права и секреты.', 'Различи метрики, логи и трассы.', 'Собери запрос доли 5xx и посчитай бюджет ошибок.', 'Разбери инцидент и напиши короткий postmortem.'],
  ['Облако и IaC', '/learn/cloud/02-cloud', 'Объясни зоны доступности и IaaS.', 'Повтори план и state Terraform.', 'Сравни два локальных Terraform-плана.', 'Запусти учебный Ansible-playbook дважды и объясни idempotency.'],
  ['Kubernetes: основы', ['/learn/kubernetes/k8s-quick', '/learn/kubernetes/k8s-architecture', '/learn/kubernetes/k8s-objects', '/learn/kubernetes/k8s-kubectl'], 'Просмотри восемь схем и пройди следующий урок о том, зачем нужна оркестрация.', 'Раздели роли управляющих компонентов и узлов.', 'Объясни, кто заменит Pod и как его найдёт клиент.', 'Проверь контекст, версии и узлы.'],
  ['Kubernetes: запуск и сеть', ['/learn/kubernetes/k8s-control', '/learn/kubernetes/k8s-network', '/learn/kubernetes/k8s-service', '/learn/kubernetes/k8s-minikube'], 'Проследи путь от Deployment до контейнера.', 'Сравни localhost и IP Pod.', 'Объясни port и targetPort на двух примерах.', 'Открой сайт и найди запрос в логах.'],
  ['Итоговый проект', '/interview/16-capstone', 'Запиши схему стенда и критерии успеха.', 'Выбери сбой, который будешь демонстрировать.', 'Собери непрерывный сценарий от коммита до HTTP-проверки.', 'Проведи сбой и восстановление, затем повтори запуск из чистого checkout.'],
  ['Подготовка к интервью', '/interview', 'Подготовь самопрезентацию.', 'Проговори пять вопросов про Python и API.', 'Пройди пробный техскрининг по Linux, SQL, сетям и Docker.', 'Оцени слабые темы и повтори сложную лабораторную.'],
]

const modes = ['Рабочий · 15–25 мин', 'Рабочий · 15–25 мин', 'Выходной · 60–90 мин', 'Выходной · 60–90 мин']

export const planDays = cycles.flatMap(([topic, to, ...tasks]) =>
  tasks.map((task, index) => ({ topic, to: Array.isArray(to) ? to[index] : to, task, mode: modes[index] })),
).concat([
  { topic: 'HR-скрининг', to: '/hr-screening', task: 'Отрепетируй рассказ о своём стенде за 90 секунд и подготовь три вопроса к рекрутеру.', mode: modes[0] },
  { topic: 'Следующий цикл', to: '/roadmap', task: 'Посмотри на результаты проекта и пробного интервью. Выбери три навыка на следующий цикл, укажи конкретную проверку для каждого.', mode: modes[1] },
])
