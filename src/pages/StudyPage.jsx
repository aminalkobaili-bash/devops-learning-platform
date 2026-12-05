import { Link, useParams } from 'react-router'
import { courses } from '../content/courses.js'
import { getModule } from '../content/content.js'
import ModulePage from './ModulePage.jsx'
import NotFound from './NotFound.jsx'
import styles from './StudyPage.module.css'

export function StudyIndex() {
  return (
    <>
      <header className={styles.hero}>
        <h1>Маршрут Junior DevOps</h1>
        <p>Изучай навыки по порядку. В каждом уроке сначала теория, затем вопросы и практическая проверка.</p>
        <Link to="/study-plan">План на 90 дней для графика 2/2 →</Link>
      </header>
      <ol className={styles.grid}>
        {courses.map((course) => (
          <li key={course.id}>
            <Link className={styles.card} to={`/learn/${course.id}`}>
              <h2>{course.title}</h2>
              <p>{course.outcome}</p>
              <span>Уроков: {course.lessons.length}</span>
            </Link>
          </li>
        ))}
      </ol>
      <footer className={styles.next}>
        <Link to="/general-interview">Общее собеседование</Link>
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
        {lessons.map(({ id, title, topics }) => (
          <li key={id}>
            <Link to={`${basePath}/${id}`}>
              <strong>{title}</strong>
              <span>{topics?.join(' · ')}</span>
            </Link>
          </li>
        ))}
      </ol>
      <footer className={styles.next}>
        {course.project && <Link to={`/p/${course.project[0]}`}>{course.project[1]}</Link>}
        <Link to={next.to}>Дальше — {next.title} →</Link>
      </footer>
    </>
  )
}
