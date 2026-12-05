import { Link, useParams } from 'react-router'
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

export default function ProjectPage({ sectionId, basePath }) {
  const { projectId } = useParams()
  const project = getProject(sectionId ?? projectId)

  if (!project) return <NotFound />

  const path = basePath ?? `/p/${project.id}`
  const featured = project.modules.filter((module) => project.featuredModules?.includes(module.id))
  const remaining = project.modules.filter((module) => !project.featuredModules?.includes(module.id))

  return (
    <>
      {!sectionId && <Link to="/" className={styles.back}>
        ← Все проекты
      </Link>}

      <header className={styles.header}>
        <h1>{project.title}</h1>
        <p className={styles.lead}>{project.description}</p>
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
        {remaining.map((module) => (
          <ModuleRow key={module.id} basePath={path} module={module} />
        ))}
      </div>
    </>
  )
}
