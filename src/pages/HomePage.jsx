import { Link, useSearchParams } from 'react-router'
import { searchLessons } from '../content/search.js'
import projects from '../content/index.json'
import styles from './HomePage.module.css'
import { PlanCard } from './Training.jsx'
import { allCards, bank, cases, read, summarize } from '../content/training.js'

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
  const mistakes = summarize(allCards, read('training:answers', {})).errors.length

  return (
    <>
      <section className={styles.hero}>
        <h1>DevOps <span>·</span> Моя подготовка</h1>
        <label className={styles.lead} htmlFor="lesson-search">Поиск по урокам, проектам и вопросам собеседования</label>
        <input id="lesson-search" className={styles.search} type="search"
          placeholder="kubectl, git rebase, DNS…" value={query}
          onChange={({ target }) => setParams(target.value ? { q: target.value } : {}, { replace: true })} />
        <div className={`actionGroup ${styles.shortcuts}`}>
          <Link to="/roadmap" className="action primary">Маршрут Junior DevOps <span aria-hidden="true">→</span></Link>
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
      <PlanCard />
      <div className={styles.tools}>
        {[
          ['/training', 'Мой прогресс', 'Сильные и слабые темы', 'M4 19h16M6 15v-4m6 4V5m6 10V8'],
          ['/training/review', 'Повторить ошибки', 'К повторению · ' + mistakes, 'M4 4v6h6M4 10a8 8 0 1 1 1 7'],
          ['/training/session', 'Собеседование', 'Вопросов · ' + bank.length, 'M9 2h6M12 2v3M12 10v4l3 1M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0'],
          ['/training/cases', 'Инциденты', 'Сценариев · ' + cases.length, 'M2 12h5l3-8 4 16 3-8h5'],
        ].map(([to, label, hint, path]) => <Link key={to} to={to}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
          <strong>{label}</strong><small>{hint}</small>
        </Link>)}
      </div>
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
