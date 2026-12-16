import useLocalStorage from '../../hooks/useLocalStorage.js'
import styles from './QuizBlock.module.css'
import { useState } from 'react'
import { read, record } from '../../content/training.js'

function SelfCheck({ uid }) {
  const [ok, setOk] = useState(() => read('training:answers', {})[uid]?.ok)
  function choose(value) {
    record(uid, value)
    setOk(value)
  }
  return <div className={styles.rating}>
    <button type="button" aria-pressed={ok === true} onClick={() => choose(true)}>Ответил верно</button>
    <button type="button" aria-pressed={ok === false} onClick={() => choose(false)}>Нужно повторить</button>
    <span role="status">{ok === false ? 'В списке ошибок' : ok ? 'Зачтено' : ''}</span>
  </div>
}

export default function WrittenQuestions({ questions, storageKey }) {
  const [answers, setAnswers] = useLocalStorage(storageKey, {})

  return (
    <div className={styles.list}>
      {questions.map(({ id, question, answer }) => (
        <fieldset key={id} className={styles.question}>
          <legend className={styles.legend}>{question}</legend>
          <textarea
            className={styles.writtenAnswer}
            aria-label={question}
            placeholder="Ответь своими словами"
            rows={3}
            value={answers[id] ?? ''}
            onChange={(event) => {
              const value = event.target.value
              setAnswers((previous) => ({ ...previous, [id]: value }))
            }}
          />
          <details>
            <summary>Сравнить с примером ответа</summary>
            <p>{answer}</p>
            <SelfCheck uid={storageKey + '/' + id} />
          </details>
        </fieldset>
      ))}
    </div>
  )
}
