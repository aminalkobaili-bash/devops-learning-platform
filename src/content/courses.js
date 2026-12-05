const roadmap = (ids) => ids.map((id) => ['junior-roadmap', id])
const interview = (ids) => ids.map((id) => ['devops-interview', id])

export const courses = [
  { id: 'linux', title: 'Linux и Bash', outcome: 'Управляй файлами, службами и доступом к серверу. Найди причину сбоя по журналу и состоянию системы.', lessons: roadmap(['linux', 'linux-terminal', 'linux-files', 'linux-permissions', 'linux-bash', 'linux-scripting', 'linux-processes', 'linux-disks', 'linux-services', 'linux-network', 'linux-ssh', 'linux-lab']) },
  { id: 'git', title: 'Git', outcome: 'Пройди путь от первого коммита до командной ветки, конфликта и отката.', lessons: roadmap(['git-basics', 'git-team']) },
  { id: 'sql', title: 'SQL и PostgreSQL', outcome: 'Выбери модель данных, пиши запросы, диагностируй задержки и проверь восстановление базы.', lessons: roadmap(['db-models', 'postgres-start', 'sql-start', 'sql-joins', 'sql-reporting', 'sql-transactions', 'postgres-diagnostics', 'postgres-recovery']), project: ['sql', 'Проект с задачами по PostgreSQL'] },
  { id: 'networks', title: 'Сети', outcome: 'Проследи запрос от DNS до ответа сайта и разберись, где он ломается.', lessons: [...roadmap(['networking']), ...interview(['04-networks']), ...roadmap(['network-dns-tls']), ...interview(['07-networks']), ...roadmap(['network-proxy-lab'])] },
  { id: 'python', title: 'Python для DevOps', outcome: 'Спроектируй клиент, разберись с AAA, REST и GraphQL и диагностируй несовместимость сборки.', lessons: roadmap(['python-oop', 'python-design', 'python-auth', 'python-rest-api', 'python-graphql', 'python-abi']) },
  { id: 'docker', title: 'Docker и Compose', outcome: 'Собери образ, свяжи сервисы в Compose и восстанови HTTP-доступ после сбоя.', lessons: [...roadmap(['docker-engine', 'docker-runtime', 'docker', 'docker-images', 'docker-storage', 'docker-network', 'docker-compose', 'docker-compose-lab']), ...interview(['11-containers'])], project: ['docker-nginx', 'Проект Docker: nginx + FastCGI'] },
  { id: 'gitlab', title: 'GitLab CI/CD', outcome: 'Проверяй изменения в пайплайне, собирай версионированный артефакт и проверяй релиз.', lessons: [...roadmap(['delivery', 'gitlab-pipeline']), ...interview(['10-git-ci'])], project: ['gitlab-cicd', 'Проект GitLab CI/CD Pipeline'] },
  { id: 'devops', title: 'DevOps и эксплуатация', outcome: 'Разбери роль инженера, доступы и наблюдаемость. Проведи диагностику и восстанови сервис.', lessons: [...interview(['01-devops-engineer', '17-access']), ...roadmap(['operations']), ...interview(['13-observability', '15-incidents'])] },
  { id: 'cloud', title: 'Облако и инфраструктура как код', outcome: 'Объясни границы ответственности и прочитай план изменений инфраструктуры.', lessons: interview(['02-cloud', '08-cloud-platform']) },
  { id: 'kubernetes', title: 'Kubernetes', outcome: 'Разверни уже знакомый сервис и проверь Pod, Deployment и Service.', lessons: interview(['12-kubernetes']) },
]
