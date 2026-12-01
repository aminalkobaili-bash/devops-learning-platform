import useLocalStorage from '../../hooks/useLocalStorage.js'
import styles from './QuizBlock.module.css'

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
          </details>
        </fieldset>
      ))}
    </div>
  )
}
