import { useLanguage } from '../../language.jsx'
import { useState } from 'react'
import CodeBlock from '../CodeBlock.jsx'
import useLocalStorage from '../../hooks/useLocalStorage.js'
import styles from './PracticeBlock.module.css'

import { record } from '../../content/training.js'

function PracticeCheck({ check, markSolved, uid }) {
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState('')

  function verify(event) {
    event.preventDefault()
    const matches = check.accepted.includes(answer.trim())
    record(uid, matches)
    setFeedback(matches ? 'Верно.' : 'Этот вариант не совпал с образцом. Сверься с решением или проверь в терминале.')
    if (matches) markSolved()
  }

  return (
    <form className={styles.checkForm} onSubmit={verify}>
      <label>
        {check.prompt}
        <input required value={answer} onChange={(event) => {
          setAnswer(event.target.value)
          setFeedback('')
        }} />
      </label>
      <button type="submit" className={styles.btn}>Проверить</button>
      <p role="status">{feedback}</p>
    </form>
  )
}

function TaskCard({ task, index, solved, onToggleSolved, draft, onDraft, uid }) {
  const ar = useLanguage().lang === "ar"
  const [showHint, setShowHint] = useState(false)
  const [showSolution, setShowSolution] = useState(false)

  return (
    <article className={`${styles.card} ${solved ? styles.solved : ''}`}>
      <header className={styles.head}>
        <span className={styles.num}>{ar ? 'المهمة' : 'Задание'} {index + 1}</span>
        <label className={styles.check}>
          <input type="checkbox" checked={solved} onChange={onToggleSolved} />
          {ar ? 'تم الحل' : 'решено'}
        </label>
      </header>

      <p className={styles.task}>{task.task}</p>
      {onDraft && (
        <label className={styles.draft}>
          {ar ? 'خطوات الحل' : 'Твой ход решения'}
          <textarea rows={3} value={draft} onChange={(event) => onDraft(event.target.value)}
            placeholder={ar ? 'دوّن الأوامر وملاحظاتك أو تفسيرك' : 'Запиши команды, наблюдение или объяснение'} />
        </label>
      )}
      {task.check && <PracticeCheck uid={uid} check={task.check} markSolved={() => {
        if (!solved) onToggleSolved()
      }} />}

      <div className={styles.actions}>
        {task.hint && (
          <button type="button" className={styles.btnGhost} onClick={() => setShowHint((v) => !v)}>
            {showHint ? 'Скрыть подсказку' : 'Подсказка'}
          </button>
        )}
        <button
          type="button"
          className={styles.btn}
          aria-expanded={showSolution}
          onClick={() => setShowSolution((v) => !v)}
        >
          {showSolution ? (ar ? 'إخفاء الحل' : 'Скрыть ответ') : (ar ? 'عرض الحل' : 'Показать ответ')}
        </button>
      </div>

      {showHint && <p className={styles.hint}>💡 {task.hint}</p>}

      {showSolution && (
        <div className={styles.solution}>
          <CodeBlock code={task.solution} language={task.language} />
          {task.note && <p className={styles.note}>{task.note}</p>}
        </div>
      )}
    </article>
  )
}

export default function PracticeBlock({ tasks, storageKey, writeAnswers = false }) {
  const ar = useLanguage().lang === "ar"
  const [solvedIds, setSolvedIds] = useLocalStorage(storageKey, [])
  const [drafts, setDrafts] = useLocalStorage(`${storageKey}:drafts`, {})

  if (tasks.length === 0) {
    return <p className={styles.empty}>Задач пока нет.</p>
  }

  function toggle(id) {
    setSolvedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const solvedCount = tasks.filter((t) => solvedIds.includes(t.id)).length

  return (
    <>
      <p className={styles.progress}>
        Решено {solvedCount} {ar ? 'من' : 'из'} {tasks.length}
      </p>
      <div className={styles.list}>
        {tasks.map((task, i) => (
          <TaskCard
            key={task.id}
            uid={storageKey + '/' + task.id}
            task={task}
            index={i}
            solved={solvedIds.includes(task.id)}
            onToggleSolved={() => toggle(task.id)}
            draft={drafts[task.id] ?? ''}
            onDraft={writeAnswers ? (value) => setDrafts((previous) => ({ ...previous, [task.id]: value })) : undefined}
          />
        ))}
      </div>
    </>
  )
}
