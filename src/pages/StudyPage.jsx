import { Link, useParams } from 'react-router'
import { courses } from '../content/courses.js'
import { getModule } from '../content/content.js'
import ModulePage from './ModulePage.jsx'
import NotFound from './NotFound.jsx'
import styles from './StudyPage.module.css'

const kubernetesChapters = {
  "k8s-quick": "Коротко о главном",
  "k8s-overview": "Как устроен Kubernetes",
  "k8s-kubectl": "Связь с кластером и запуск приложения",
  "k8s-network": "Сеть и доступ к приложению",
  "k8s-config": "Описание и хранение данных",
  "k8s-resources": "Ресурсы, готовность и диагностика",
  "k8s-routing": "Публикация, доступ и эксплуатация",
  "k8s-lab-00": "Практикум · Приложение и его настройки",
  "k8s-lab-04": "Практикум · Запуск компонентов",
  "k8s-lab-08": "Практикум · Диагностика и проверка запросов",
  "k8s-lab-13": "Практикум · Сборка и обновление",
  "12-kubernetes": "Подготовка к собеседованию"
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
            {courseId === 'kubernetes' && kubernetesChapters[id] && <h2 className={styles.chapter}>{kubernetesChapters[id]}</h2>}
            <Link to={`${basePath}/${id}`}>
              <span className={styles.stepNumber} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <div><strong>{title}</strong><span>{topics?.join(' · ')}</span></div>
              <span className={styles.forward} aria-hidden="true">→</span>
            </Link>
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
