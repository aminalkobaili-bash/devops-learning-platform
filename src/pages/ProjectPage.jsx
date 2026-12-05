import { Link, useParams, useSearchParams } from 'react-router'
import { getProject } from '../content/content.js'
import LevelBadge from '../components/LevelBadge.jsx'
import NotFound from './NotFound.jsx'
import styles from './ProjectPage.module.css'

function ModuleRow({ basePath, module }) {
  const body = (
    <>
      <span className={styles.num}>{String(module.order).padStart(2, '0')}</span>
      <div className={styles.info}>
        <span className={styles.title}>{module.title}</span>
        <span className={styles.topics}>{module.topics.join(' · ')}</span>
      </div>
      <LevelBadge level={module.level} />
    </>
  )

  return module.ready ? (
    <Link to={`${basePath}/${module.id}`} className={styles.row}>
      {body}
    </Link>
  ) : (
    <div className={`${styles.row} ${styles.disabled}`} aria-disabled="true">
      {body}
    </div>
  )
}

function InterviewTopics({ project, path }) {
  const [params] = useSearchParams()
  const selected = project.topicGroups.find(({ id }) => id === params.get('topic'))
  const topics = selected ? [selected] : project.topicGroups
  const modules = new Map(project.modules.map((module) => [module.id, module]))

  return (
    <>
      <nav className={styles.topicsNav} aria-label="Темы технического собеседования">
        <Link to={path} aria-current={!selected ? 'page' : undefined}>Все темы</Link>
        {project.topicGroups.map(({ id, title }) => (
          <Link key={id} to={{ pathname: path, search: `?topic=${id}` }}
            aria-current={selected?.id === id ? 'page' : undefined}>{title}</Link>
        ))}
      </nav>
      {topics.map(({ id, title, moduleIds }) => (
        <section key={id} aria-labelledby={`topic-${id}`}>
          <h2 id={`topic-${id}`} className={styles.sectionTitle}>{title}</h2>
          <div className={styles.list}>
            {moduleIds.map((moduleId) => (
              <ModuleRow key={moduleId} basePath={path} module={modules.get(moduleId)} />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

function ProjectModules({ project, path }) {
  const featured = project.modules.filter((module) => project.featuredModules?.includes(module.id))
  const remaining = project.modules.filter((module) => !project.featuredModules?.includes(module.id))

  return (
    <>
      {featured.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>{project.featuredTitle}</h2>
          <div className={styles.list}>
            {featured.map((module) => <ModuleRow key={module.id} basePath={path} module={module} />)}
          </div>
        </>
      )}
      <h2 className={styles.sectionTitle}>{featured.length ? 'Остальные темы' : 'Модули'}</h2>
      <div className={styles.list}>
        {remaining.map((module) => <ModuleRow key={module.id} basePath={path} module={module} />)}
      </div>
    </>
  )
}

export default function ProjectPage({ sectionId, basePath }) {
  const { projectId } = useParams()
  const project = getProject(sectionId ?? projectId)

  if (!project) return <NotFound />

  const path = basePath ?? `/p/${project.id}`

  return (
    <>
      {!sectionId && <Link to="/" className={styles.back}>
        ← Все проекты
      </Link>}

      <header className={styles.header}>
        <h1>{project.title}</h1>
        <p className={styles.lead}>{project.description}</p>
        {project.topicGroups && <p><Link to="/roadmap/review-exams">Быстрое повторение перед экзаменом</Link></p>}
        <ul className={styles.stack}>
          {project.stack.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {project.repo && (
          <a href={project.repo} target="_blank" rel="noreferrer">
            Репозиторий на GitHub ↗
          </a>
        )}
      </header>

      {project.topicGroups
        ? <InterviewTopics project={project} path={path} />
        : <ProjectModules project={project} path={path} />}
    </>
  )
}
