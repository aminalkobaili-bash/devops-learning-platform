import { Fragment, lazy, Suspense } from 'react'
import { Link, useParams } from 'react-router'
import { formatInterviewCounts, getModule } from '../content/content.js'
import LevelBadge from '../components/LevelBadge.jsx'
import TheoryBlock from '../components/blocks/TheoryBlock.jsx'
import PracticeBlock from '../components/blocks/PracticeBlock.jsx'
import QuizBlock from '../components/blocks/QuizBlock.jsx'
import WrittenQuestions from '../components/blocks/WrittenQuestions.jsx'
import NotFound from './NotFound.jsx'
import styles from './ModulePage.module.css'
import { lessons } from '../content/training.js'

const DockerTopology = lazy(() => import('../components/DockerTopology.jsx'))

const SECTIONS = [
  { id: 'theory', title: 'Теория' },
  { id: 'practice', title: 'Практика' },
  { id: 'quiz', title: 'Квиз' },
]

function Section({ id, title, children }) {
  return (
    <section id={id} className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {children}
    </section>
  )
}

function ModuleNav({ basePath, prev, next }) {
  return (
    <nav className={styles.pager}>
      {prev ? (
        <Link to={`${basePath}/${prev.id}`}>← {prev.title}</Link>
      ) : (
        <span />
      )}
      {next && <Link to={next.to ?? `${basePath}/${next.id}`}>{next.title} →</Link>}
    </nav>
  )
}

import { useLanguage } from '../language.jsx'
import { arabicReport, titles } from '../content/healthArabic.js'
import { incidentPath } from './ContextIncident.jsx'

export default function ModulePage({ sectionId, basePath: sectionPath, course }) {
  const { projectId, moduleId } = useParams()
  const ar = useLanguage().lang === "ar"
  const result = getModule(sectionId ?? projectId, moduleId)

  if (!result) return <NotFound />

  const { project, meta, data, theory, prev, next } = result
  const basePath = sectionPath ?? `/p/${project.id}`
  const lesson = lessons.find(l => l.key === project.id + '/' + meta.id)
  const topic = course ? undefined : project.topicGroups?.find(({ moduleIds }) => moduleIds.includes(meta.id))
  const topicIndex = topic?.moduleIds.indexOf(meta.id)
  const topicModules = topic && topic.moduleIds.map((id) => project.modules.find((module) => module.id === id))
  const backPath = topic ? { pathname: basePath, search: `?topic=${topic.id}` } : basePath
  const previousModule = course ? course.prev : topicModules ? topicModules[topicIndex - 1] : prev
  const nextModule = course ? course.next : topicModules ? topicModules[topicIndex + 1] : next
  const quizTitle = sectionId ? 'Вопросы для самопроверки' : 'Квиз'
  const sections = sectionId
    ? [SECTIONS[0], { id: 'quiz', title: quizTitle }, SECTIONS[1]]
    : SECTIONS
  const practice = data && (
    <Section id="practice" title="Практика">
      {data.practiceIntro && <p>{data.practiceIntro}</p>}
      <PracticeBlock tasks={data.practice} storageKey={`practice:${project.id}/${meta.id}`} writeAnswers={Boolean(sectionId)} />
    </Section>
  )

  const challenge = meta.id === 'k8s-health-challenge'
  const launch = <Link className={styles.launch} to={incidentPath}>{ar ? 'بدء محاكاة الحادثة' : 'Пройти этот инцидент'}</Link>
  if (ar && challenge) return <article className={styles.page} lang="ar" dir="rtl">
    <Link to={basePath}>دورة Kubernetes</Link>
    <h1>تمرين عملي لفحص حالة عنقود Kubernetes</h1>
    {launch}<TheoryBlock markdown={arabicReport(theory)} />{launch}
    <section><h2>اختبر فهمك</h2>
      <WrittenQuestions questions={[{...data.writtenQuestions[0],question:'ما الذي تثبته استجابة خادم API وظهور Ready=True؟',answer:'استجاب خادم API وتعلن العُقدة جاهزيتها. اختبر التطبيق بطلب مباشر، وتحقق من DNS باستعلام من داخل Pod.'}]} storageKey={'written:' + project.id + '/' + meta.id} />
    </section>
    <section><h2>التطبيق العملي</h2>
      <PracticeBlock tasks={data.practice.map((task,i)=>({...task,task:titles[i]+' — دوّن الأمر والنتيجة التي لاحظتها في المختبر.'}))} storageKey={'practice:' + project.id + '/' + meta.id} writeAnswers />
    </section>
  </article>
  return (
    <article className={styles.page}>
      <Link to={backPath} className={styles.back}>
        ← {course?.title ?? topic?.title ?? project.title}
      </Link>

      <header className={styles.header}>
        <div className={styles.meta}>
          <span className={styles.num}>{topic
            ? formatInterviewCounts(meta)
            : `Модуль ${String(course?.order ?? meta.order).padStart(2, '0')}`}</span>
          <LevelBadge level={meta.level} />
        </div>
        <h1>{meta.title}</h1>{challenge && launch}
        {data && (
          <nav className={styles.toc}>
            {/* Кнопки, а не <a href="#id">: в HashRouter часть URL после # занята маршрутом */}
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => document.getElementById(s.id)?.scrollIntoView()}
              >
                {s.title}
              </button>
            ))}
          </nav>
        )}
        {lesson && <nav className={styles.actions} aria-label="Тренировка по уроку">
          <Link to={'/training/session?lesson=' + lesson.key}>Собеседование по уроку</Link>
          <Link to={'/training/review?lesson=' + lesson.key}>Мои ошибки</Link>
          <Link to={'/training/cases?topic=' + lesson.topic}>Инцидент по теме</Link>
        </nav>}
      </header>

      {data ? (
        // key пересоздаёт блоки при переходе на другой модуль: сбрасываются
        // открытые ответы, а прогресс читается из своего ключа localStorage
        <Fragment key={`${project.id}/${meta.id}`}>
          <Section id="theory" title="Теория">
            {data.diagram === 'docker-compose' && (
              <Suspense fallback={<p>Загружается 3D-схема…</p>}>
                <DockerTopology />
              </Suspense>
            )}
            <TheoryBlock markdown={theory} />{challenge && launch}
          </Section>
          {!sectionId && practice}
          <Section id="quiz" title={quizTitle}>
            {data.writtenQuestions && <WrittenQuestions questions={data.writtenQuestions} storageKey={`written:${project.id}/${meta.id}`} />}
            {(data.quiz?.length > 0 || !data.writtenQuestions?.length) && (
              <QuizBlock questions={data.quiz ?? []} storageKey={`quiz:${project.id}/${meta.id}`} />
            )}
          </Section>
          {sectionId && practice}
        </Fragment>
      ) : (
        <p className={styles.empty}>Модуль ещё не заполнен.</p>
      )}

      <ModuleNav basePath={basePath} prev={course || previousModule?.ready ? previousModule : null} next={course || nextModule?.ready ? nextModule : null} />
    </article>
  )
}
