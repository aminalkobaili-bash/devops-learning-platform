import { Link, useSearchParams } from 'react-router'
import { searchLessons } from '../content/search.js'
import projects from '../content/index.json'
import styles from './HomePage.module.css'

const sorted = [...projects].sort((a, b) => a.order - b.order)

function ProjectCard({ project }) {
  const body = (
    <>
      {!project.ready && <span className={styles.badge}>Скоро</span>}
      <h2 className={styles.cardTitle}>{project.title}</h2>
      <p className={styles.cardText}>{project.description}</p>
      <ul className={styles.tags}>
        {project.tags.map((tag) => (
          <li key={tag}>{tag}</li>
        ))}
      </ul>
    </>
  )

  return project.ready ? (
    <Link to={`/p/${project.id}`} className={styles.card}>
      {body}
    </Link>
  ) : (
    <div className={`${styles.card} ${styles.disabled}`} aria-disabled="true">
      {body}
    </div>
  )
}

export default function HomePage() {
  const readyCount = sorted.filter((p) => p.ready).length
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const results = query.trim() ? searchLessons(query) : []

  return (
    <>
      <section className={styles.hero}>
        <h1>База знаний DevOps</h1>
        <label className={styles.lead} htmlFor="lesson-search">Поиск по урокам, проектам и вопросам собеседования</label>
        <input id="lesson-search" className={styles.search} type="search"
          placeholder="kubectl, git rebase, DNS…" value={query}
          onChange={({ target }) => setParams(target.value ? { q: target.value } : {}, { replace: true })} />
        <div className={styles.shortcuts}>
          <Link to="/roadmap" className={styles.primary}>Маршрут Junior DevOps <span aria-hidden="true">→</span></Link>
          <Link to="/learn/kubernetes">Kubernetes</Link>
          <Link to="/study-plan">План на 90 дней</Link>
        </div>
      </section>

      {query.trim() ? <section>
        <div className={styles.catalogHeader}>
          <h2 role="status">{results.length ? `Найдено уроков — ${results.length}` : 'Ничего не найдено. Попробуй другое слово.'}</h2>
          <Link to="/" replace>Сбросить поиск</Link>
        </div>
        {results.map(({ to, title, group, snippet }) => (
          <Link key={to} className={styles.result} to={to}>
            <span>{group}</span>
            <strong>{title}</strong>
            {snippet && <span>{snippet}</span>}
          </Link>
        ))}
      </section> : <>
      <div className={styles.catalogHeader}>
        <h2>Проекты для практики</h2>
        <span>{readyCount} доступно</span>
      </div>
      <div className={styles.grid}>
        {sorted.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
      </>}
    </>
  )
}
