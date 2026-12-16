import { Link, useParams } from 'react-router'
import { courses } from '../content/courses.js'
import { getModule } from '../content/content.js'
import ModulePage from './ModulePage.jsx'
import NotFound from './NotFound.jsx'
import styles from './StudyPage.module.css'

const do10 = {
  "k8s-minikube": "Уроки 1–4 → Часть 1, пункты 1–5. Если можешь проследить путь запроса до Pod, открой DO10. Запусти кластер с 4 ГБ памяти, примени готовый пример, проверь Dashboard, туннели и страницу Apache. Сохрани доказательства в отчёте.",
  "k8s-images": "Уроки 5–6 → Часть 2, пункты 1–2. Если умеешь передать настройку и секрет в учебный Pod и проверить его образ, составь свои манифесты для девяти компонентов по одной реплике. Применяй их последовательно.",
  "k8s-inspection": "Уроки 7–8 → Часть 2, пункты 3–5. Объясни, как отличить ошибку селектора от сбоя приложения. Проверь объекты через get и describe, значения секретов и логи. Скрой чувствительные данные в отчёте.",
  "k8s-release": "Уроки 9–10 → Часть 2, пункты 6–9. Проверь туннели gateway и session, прогони коллекцию Postman и собери скриншоты Dashboard. Затем измени зависимость в pom, пересобери приложение и сравни время Recreate и RollingUpdate.",
  "12-kubernetes": "Урок 11 → Защита. Без подсказок объясни путь запроса, восстановление Pod и разницу между длительностью обновления и простоем. Покажи доказательства в REPORT.MD."
}

const stages = [
  { title: 'Основы', from: 0, to: 4 },
  { title: 'Автоматизация и доставка', from: 4, to: 7 },
  { title: 'Эксплуатация и инфраструктура', from: 7, to: courses.length },
]

export function StudyIndex() {
  return (
    <>
      <header className={styles.routeHero}>
        <div>
          <h1>Маршрут Junior DevOps</h1>
          <p>От Linux и сетей до доставки и эксплуатации сервиса. В каждом уроке — теория, вопросы и практика.</p>
          <div className={`actionGroup ${styles.actions}`}>
            <Link className="action primary" to="/learn/linux">Начать с Linux <span aria-hidden="true">→</span></Link>
            <Link to="/study-plan">План на 90 дней</Link>
            <Link to="/roadmap/review-exams">Повторить перед экзаменом</Link>
          </div>
        </div>
        <ol className={styles.routeMap} aria-label="Этапы маршрута">
          {stages.map((stage, index) => (
            <li key={stage.title}>
              <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <strong>{stage.title}</strong>
            </li>
          ))}
        </ol>
      </header>
      {stages.map((stage) => (
        <section key={stage.title} className={styles.stage}>
          <h2>{stage.title}</h2>
          <ol className={styles.courseList} start={stage.from + 1}>
            {courses.slice(stage.from, stage.to).map((course, index) => (
              <li key={course.id}>
                <Link className={styles.courseRow} to={`/learn/${course.id}`}>
                  <span className={styles.stepNumber} aria-hidden="true">{String(stage.from + index + 1).padStart(2, '0')}</span>
                  <div>
                    <h3>{course.title}</h3>
                    <p>{course.outcome}</p>
                  </div>
                  <span className={styles.lessonCount}>Уроков: {course.lessons.length}</span>
                  <span className={styles.forward} aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <footer className={`actionGroup ${styles.next}`}>
        <Link to="/hr-screening">HR-скрининг</Link>
        <Link to="/interview">Техническое собеседование →</Link>
      </footer>
    </>
  )
}

export default function StudyPage() {
  const { courseId, moduleId } = useParams()
  const index = courses.findIndex((course) => course.id === courseId)
  if (index < 0) return <NotFound />
  const course = courses[index]
  const basePath = `/learn/${courseId}`
  const nextCourse = courses[index + 1]
  const next = nextCourse
    ? { title: nextCourse.title, to: `/learn/${nextCourse.id}` }
    : { title: 'Техническое собеседование', to: '/interview' }
  const lessons = course.lessons.map(([projectId, id]) => ({
    ...getModule(projectId, id)?.meta, id, projectId,
  }))

  if (moduleId) {
    const lessonIndex = lessons.findIndex((lesson) => lesson.id === moduleId)
    if (lessonIndex < 0) return <NotFound />
    return <ModulePage sectionId={lessons[lessonIndex].projectId} basePath={basePath} course={{
      title: course.title,
      order: lessonIndex + 1,
      prev: lessons[lessonIndex - 1],
      next: lessons[lessonIndex + 1] ?? next,
    }} />
  }

  return (
    <>
      <Link to="/roadmap">← Все навыки</Link>
      <header className={styles.hero}>
        <h1>{course.title}</h1>
        <p>{course.outcome}</p>
      </header>
      <ol className={styles.lessons}>
        {lessons.map(({ id, title, topics }, index) => (
          <li key={id}>
            <Link to={`${basePath}/${id}`}>
              <span className={styles.stepNumber} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <div><strong>{title}</strong><span>{topics?.join(' · ')}</span></div>
              <span className={styles.forward} aria-hidden="true">→</span>
            </Link>
            {courseId === 'kubernetes' && do10[id] && <p className={styles.checkpoint}>{do10[id]}</p>}
          </li>
        ))}
      </ol>
      <footer className={`actionGroup ${styles.next}`}>
        {course.project && <Link to={`/p/${course.project[0]}`}>{course.project[1]}</Link>}
        <Link to={next.to}>Дальше — {next.title} →</Link>
      </footer>
    </>
  )
}
