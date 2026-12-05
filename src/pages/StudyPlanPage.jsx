import { Link } from 'react-router'
import { planDays, resources } from '../content/studyPlan.js'
import useLocalStorage from '../hooks/useLocalStorage.js'
import styles from './StudyPage.module.css'

export default function StudyPlanPage() {
  const [completed, setCompleted] = useLocalStorage('study-plan:90-days', [])
  const [workDays, setWorkDays] = useLocalStorage('study-plan:work-days', true)

  return (
    <>
      <Link to="/roadmap">← Маршрут Junior DevOps</Link>
      <header className={styles.hero}>
        <h1>90 дней DevOps</h1>
        <p>Начни с первого рабочего дня смены. Два дня повторяй теорию по 15–25 минут, в два выходных выделяй по 60–90 минут на практику. Если пропустил день, продолжи с первого незакрытого шага.</p>
      </header>
      <p aria-live="polite">Выполнено {completed.length} из {planDays.length}</p>
      <label>
        <input type="checkbox" checked={workDays} onChange={(event) => setWorkDays(event.target.checked)} />
        {' '}Показывать задания для рабочих дней
      </label>
      {[0, 30, 60].map((offset, index) => (
        <section key={offset}>
          <h2>Месяц {index + 1}</h2>
          <ol className={styles.planDays} start={offset + 1}>
            {planDays.slice(offset, offset + 30).map(({ topic, to, task, mode }, item) => {
              const day = offset + item + 1
              if (!workDays && mode.startsWith('Рабочий')) return null
              return (
                <li key={day} value={day}>
                  <label>
                    <input type="checkbox" checked={completed.includes(day)} onChange={(event) => {
                      const checked = event.target.checked
                      setCompleted((days) => checked ? [...days, day] : days.filter((entry) => entry !== day))
                    }} />
                    {' '}{task}
                  </label>
                  <small>{mode} · <Link to={to}>{topic}</Link></small>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
      <section>
        <h2>Репозитории для практики</h2>
        <ul>
          {resources.map(([title, url, description]) => (
            <li key={url}><a href={url} target="_blank" rel="noreferrer">{title}</a> — {description}</li>
          ))}
        </ul>
      </section>
    </>
  )
}
