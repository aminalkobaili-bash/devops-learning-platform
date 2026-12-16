import { useLocaleState } from '../hooks/useLocaleState.js'
import { useEffect, useState } from 'react'
import { Link, NavLink, useParams, useSearchParams } from 'react-router'
import { topics, sources, lessons, cases, bank, allCards, read, record, shuffle, summarize, planProgress } from '../content/training.js'
import styles from './Training.module.css'

const modes = { dashboard: 'Мой прогресс', review: 'Повторение ошибок', session: 'Собеседование', cases: 'Инциденты' }
const counts = (n, total) => n + ' из ' + total

export function PlanCard() {
  const { done, total, next, day } = planProgress()
  const completed = new Set(read('study-plan:90-days', []))
  return <section className={styles.plan}>
    <div className={styles.ring} style={{ '--angle': (done / total * 360) + 'deg' }}>
      <div><b>{Math.round(done / total * 100)}%</b><span>{done} / {total}</span></div>
    </div>
    <div className={styles.currentDay}>
      <small>{next ? 'День ' + day + ' · ' + next.mode : 'Маршрут завершён'}</small>
      <h2>{next?.topic ?? 'Все 90 дней пройдены'}</h2>
      <p>{next?.task ?? 'Закрепи материал на пробном собеседовании.'}</p>
      <div className={`actionGroup ${styles.links}`}>
        <Link className="action primary" to={next?.to ?? '/training/session'}>{next ? 'Открыть занятие' : 'К вопросам'} →</Link>
        <Link to="/study-plan">Весь план</Link>
      </div>
    </div>
    <Link to="/study-plan" className={styles.calendar} aria-label="Посмотреть все 90 дней плана">
      <small>План на 90 дней</small>
      <span aria-hidden="true">{Array.from({ length: total }, (_, i) =>
        <i key={i} title={'День ' + (i + 1)} className={completed.has(i + 1) ? styles.done : i + 1 === day ? styles.today : undefined} />
      )}</span>
    </Link>
  </section>
}

function Dashboard({ log }) {
  const stats = summarize(allCards, log)
  const solved = lessons.reduce((n, l) => {
    const ids = read('practice:' + l.key, [])
    return n + l.tasks.filter(t => ids.includes(t.id)).length
  }, 0)
  const best = lessons.filter(l => l.quizCount && read('quiz:' + l.key, 0) === l.quizCount).length
  const rows = Object.entries(topics).map(([id, name]) => ({
    id, name, ...summarize(allCards.filter(c => c.topic === id), log),
  })).sort((a,b) => b.errors.length - a.errors.length)
  const history = read('training:history', [])
  const focus = rows.find(row => row.errors.length)
  return <>
    <PlanCard />
    <div className={styles.metrics}>
      {[
        ['Решено задач', counts(solved, lessons.flatMap(l => l.tasks).length)],
        ['Квизы без ошибок', counts(best, lessons.filter(l => l.quizCount).length)],
        ['Проверено вопросов и шагов', counts(stats.seen, stats.total)],
        ['Нужно повторить', stats.errors.length],
      ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    {focus && <div className={styles.suggestion}>
      <div><strong>Начни повторение с темы «{focus.name}»</strong>
        <div>Осталось исправить {focus.errors.length} из {focus.seen} проверенных ответов.</div>
      </div>
      <Link className="action primary" to={'/training/review?topic=' + focus.id}>К ошибкам →</Link>
    </div>}
    <section className={styles.panel}>
      <h2>Прогресс по темам</h2>
      <p>Сверху темы с наибольшим числом ошибок. Полоса показывает долю верных последних ответов среди всех вопросов и шагов темы.</p>
      {rows.map(row => <div key={row.id} className={styles.row}>
        <strong>{row.name}</strong>
        <div>
          <progress aria-label={row.name} value={row.correct} max={row.total} />
          <small>Верно {counts(row.correct, row.total)} · {row.seen ? 'проверено ' + row.seen : 'ещё нет ответов'}</small>
        </div>
        <Link to={'/training/' + (row.errors.length ? 'review' : 'session') + '?topic=' + row.id}>
          {row.errors.length ? 'Повторить (' + row.errors.length + ')' : 'Тренироваться'} →
        </Link>
      </div>)}
    </section>
    {history.length > 0 && <section className={styles.panel}>
      <h2>Последние тренировки</h2>
      {history.map(h => <p key={h.at}>{new Date(h.at).toLocaleString('ru-RU')} · {h.name} · Верно {counts(h.score, h.total)}</p>)}
    </section>}
    <p>Прогресс хранится в этом браузере. Старые результаты квизов и отметки задач сохранены. По отдельным вопросам учитываются ответы с момента обновления, включая самооценку.</p>
  </>
}

function Round({ round, onClose }) {
  const [index, setIndex] = useLocaleState('Training.jsx.index', 0)
  const [score, setScore] = useLocaleState('Training.jsx.score', 0)
  const [feedback, setFeedback] = useLocaleState('Training.jsx.feedback', null)
  const [draft, setDraft] = useLocaleState('Training.jsx.draft', '')
  const [revealed, setRevealed] = useLocaleState('Training.jsx.revealed', false)
  const [remaining, setRemaining] = useLocaleState('Training.jsx.remaining', round.seconds)
  const [deadline, setDeadline] = useLocaleState("training.deadline", () => Date.now() + round.seconds * 1000)
  const [warning, setWarning] = useState(false)
  const card = round.cards[index]
  const expired = round.seconds > 0 && remaining === 0

  useEffect(() => {
    if (!card || !round.seconds || feedback || revealed) return
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemaining(left)
      if (!left) {
        clearInterval(timer)
        if (!record(card.uid, false)) setWarning(true)
        setFeedback({ ok: false, timeout: true })
      }
    }, 200)
    return () => clearInterval(timer)
  }, [card, round.seconds, feedback, revealed, deadline, setRemaining, setFeedback])

  function grade(ok, choice) {
    if (feedback) return
    if (!record(card.uid, ok)) setWarning(true)
    setFeedback({ ok, choice })
    if (ok) setScore(s => s + 1)
  }

  function next() {
    if (index + 1 === round.cards.length) {
      const item = { name: round.name, score, total: round.cards.length, at: Date.now() }
      try { localStorage.setItem('training:history', JSON.stringify([item, ...read('training:history', [])].slice(0, 10))) }
      catch { setWarning(true) }
    }
    setDeadline(Date.now() + round.seconds * 1000)
    setRemaining(round.seconds)
    setFeedback(null)
    setRevealed(false)
    setDraft('')
    setIndex(i => i + 1)
    window.scrollTo(0, 0)
  }

  return <section className={styles.panel}>
    {warning && <p role="alert">Не удалось сохранить прогресс в браузере.</p>}
    {!card ? <>
      <h2>Верно {counts(score, round.cards.length)}</h2>
      <p>{score === round.cards.length ? 'Все ответы верны.' : 'Ошибки и пропуски доступны для повторения.'}</p>
      <div className={`actionGroup ${styles.links}`}>
        <button className="action primary" onClick={onClose}>К выбору заданий</button>
        <Link to="/training/review" onClick={onClose}>Мои ошибки</Link>
        {round.cards[0]?.report && <Link to={'/learn/kubernetes/' + round.cards[0].report}>Свериться с командами и схемой отчёта →</Link>}
        <Link to="/training">Мой прогресс</Link>
      </div>
    </> : <>
      <div className={styles.top}>
        <strong>{round.name} · {counts(index + 1, round.cards.length)}</strong>
        {!!round.seconds && <b role="timer">{remaining} с</b>}
        <button className="action" onClick={onClose}>Завершить</button>
      </div>
      <progress value={index + Number(!!feedback)} max={round.cards.length} aria-label="Ход тренировки" />
      <p>{topics[card.topic]} · {card.incident && round.cards.length === 3 ? ['Диагностика', 'Исправление', 'Проверка результата'][index] : card.title}</p>
      <h2 tabIndex={-1} key={card.uid} ref={el => { if (el && document.activeElement === document.body) el.focus({ preventScroll: true }) }}>{card.question}</h2>
      {card.accepted ? <form onSubmit={e => { e.preventDefault(); grade(card.accepted.includes(draft.trim())) }}>
        <textarea required rows={2} aria-label="Твой ответ" disabled={!!feedback} value={draft} onChange={e => setDraft(e.target.value)} />
        {!feedback && <button className="action primary">Проверить</button>}
      </form> : card.options ? card.order.map(i => <button key={i} className={`choice ${styles.option}`}
        data-result={feedback ? i === card.correctIndex ? "correct" : i === feedback.choice ? "wrong" : undefined : undefined}
        disabled={!!feedback || expired} onClick={() => grade(i === card.correctIndex, i)}>
        {feedback && (i === card.correctIndex ? 'Верно · ' : i === feedback.choice ? 'Твой ответ · ' : '')}{card.options[i]}
      </button>) : <>
        <textarea aria-label="Твой ответ" rows={4} value={draft} disabled={revealed || !!feedback}
          placeholder="Ответь вслух или запиши свой вариант…" onChange={e => setDraft(e.target.value)} />
        {!revealed && !feedback && <button className="action primary" onClick={() => setRevealed(true)}>Сравнить с примером</button>}
        {(revealed || feedback) && <blockquote>{card.answer}</blockquote>}
        {revealed && !feedback && <div className={`actionGroup ${styles.links}`}>
          <button className="action primary" onClick={() => grade(true)}>Ответил верно</button>
          <button className="action" onClick={() => grade(false)}>Нужно повторить</button>
        </div>}
      </>}
      {!feedback && !revealed && <button className="action" onClick={() => grade(false)}>Пропустить и повторить</button>}
      {feedback && <div className={styles.feedback} role="status">
        <strong>{feedback.ok ? 'Верно' : (feedback.timeout ? 'Время вышло. ' : '') + 'Добавлено в повторение'}</strong>
        {card.command && <pre style={{overflowX: "auto"}}><code>{card.command}</code></pre>}
        {card.explanation && <p>{card.explanation}</p>}
        <div className={`actionGroup ${styles.links}`}>
          <button className="action primary" onClick={next}>{index + 1 === round.cards.length ? 'Итоги' : card.incident ? 'Следующий шаг' : 'Дальше'} →</button>
          {card.to && <Link target="_blank" rel="noreferrer" to={card.to}>Открыть урок ↗</Link>}
        </div>
      </div>}
    </>}
  </section>
}

function Trainer({ mode, log, params, setParams, start }) {
  const [size, setSize] = useLocaleState('Training.jsx.size', 10)
  const [seconds, setSeconds] = useLocaleState('Training.jsx.seconds', mode === 'session' ? 60 : 0)
  const topic = params.get('topic') || ''
  const source = params.get('source') || ''
  const lesson = params.get('lesson') || ''
  const review = mode === 'review'
  const incident = mode === 'cases'
  const eligible = (review ? allCards.filter(c => log[c.uid]?.ok === false) : bank)
    .filter(c => (!topic || c.topic === topic) && (!source || source === c.source) && (!lesson || c.key === lesson))
  const list = cases.filter(c => !topic || c.topic === topic)
  const selected = lessons.find(l => l.key === lesson)
  const filter = (name, value) => {
    const next = new URLSearchParams(params)
    next.delete('lesson')
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, { replace: true })
  }

  return <>
    <section className={styles.panel}>
      <h2>{incident ? 'Дежурство на стенде' : review ? 'Разбор ошибок' : 'Пробное собеседование'}</h2>
      <p>{incident ? 'Выбери ситуацию. Пройди шаги от симптома до проверки исправления. Все действия происходят в симуляторе.' : review
        ? 'Здесь остаются ошибки, пропуски и вопросы с отметкой «Нужно повторить». Верный ответ убирает вопрос из списка.'
        : 'Случайные вопросы без повторов в одном раунде. Для открытых ответов сравни себя с примером. Когда время выходит, вопрос попадает в повторение.'}</p>
      {selected && <p>Урок · {selected.title}</p>}
      <div className={styles.filters}>
        <label>Тема<select value={topic} onChange={e => filter('topic', e.target.value)}>
          <option value="">Все темы</option>
          {Object.entries(topics).map(([id,name]) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        {!incident && <>
          <label>Раздел<select value={source} onChange={e => filter('source', e.target.value)}>
            <option value="">Все разделы</option>
            {Object.entries(sources).map(([id,name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>Вопросов<select value={size} onChange={e => setSize(+e.target.value)}>
            {[5,10,20,50].map(n => <option key={n}>{n}</option>)}
            {review && <option value={allCards.length}>Все ошибки</option>}
          </select></label>
          <label>На вопрос<select value={seconds} onChange={e => setSeconds(+e.target.value)}>
            <option value={0}>Без таймера</option>
            {[15,30,60,120].map(n => <option key={n} value={n}>{n} с</option>)}
          </select></label>
        </>}
      </div>
      <div className={`actionGroup ${styles.links}`}>
        {!incident && (eligible.length ? <button className="action primary"
          onClick={() => start((review ? shuffle(eligible) : [...new Map(shuffle(eligible).map(c => [c.question, c])).values()]).slice(0, size), seconds, modes[mode] + ' · ' + (selected?.title ?? topics[topic] ?? sources[source] ?? 'Все темы'))}>
          Начать · {Math.min(review ? eligible.length : new Set(eligible.map(c => c.question)).size, size)} из {eligible.length}
        </button> : <span role="status">{review ? 'Нет ошибок в этой выборке.' : 'Здесь нет вопросов. Измени фильтры.'}</span>)}
        {params.size > 0 && <button className="action" onClick={() => setParams({})}>Сбросить фильтры</button>}
        {review && !eligible.length && <Link to="/training/session">К собеседованию →</Link>}
      </div>
    </section>
    {incident && <div className={styles.grid}>{list.map(c => {
      const stats = summarize(c.cards, log)
      return <section key={c.id} className={styles.panel}>
        <small>{topics[c.topic]} · Верно {stats.correct} / {c.cards.length}</small>
        <h2>{c.title}</h2>
        <p>{c.symptom}</p>
        {c.id === 'kubernetes-context' ? <Link className="action primary" to="/training/cases/kubernetes-context">Разобрать инцидент →</Link> : <button className="action primary" onClick={() => start(c.cards, 0, c.title)}>Разобрать инцидент →</button>}
      </section>
    })}</div>}
    {review && eligible.map(c => <div className={styles.row} key={c.uid}>
      <small>{topics[c.topic]} · Ошибок {log[c.uid].misses}</small>
      <span>{c.question}</span>
      <button className="action" onClick={() => start([c], seconds, 'Повторение')}>Ответить →</button>
    </div>)}
  </>
}

export default function Training() {
  const { mode = 'dashboard' } = useParams()
  return <TrainingMode key={mode} mode={mode} />
}

function TrainingMode({ mode }) {
  const [params, setParams] = useSearchParams()
  const [round, setRound] = useLocaleState('training.round', null, saved => {
    if (!saved) return null
    const lookup = new Map(allCards.map(card => [card.uid,card]))
    const cards = saved.cards.map(({uid,order}) => ({...lookup.get(uid),order}))
    return {...saved, cards, name: mode === 'cases' ? cards[0].title : modes[mode]}
  })
  const [log, setLog] = useState(() => read('training:answers', {}))
  useEffect(() => {
    const update = () => setLog(read('training:answers', {}))
    window.addEventListener('training-update', update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener('training-update', update)
      window.removeEventListener('storage', update)
    }
  }, [])
  const start = (cards, seconds, name) => {
    setRound({ mode, cards: cards.map(c => ({ ...c, order: shuffle(Object.keys(c.options ?? []).map(Number)) })), seconds, name })
    window.scrollTo(0, 0)
  }
  return <div className={styles.wrap}>
    <h1>Тренировки</h1>
    <nav className={`actionGroup ${styles.tabs}`} aria-label="Тренировки">
      {Object.entries(modes).map(([id,name]) => <NavLink key={id} end onClick={() => setRound(null)}
        to={id === 'dashboard' ? '/training' : '/training/' + id}>
        {name}{id === 'review' && ' · ' + summarize(allCards, log).errors.length}
      </NavLink>)}
    </nav>
    {round?.mode === mode ? <Round round={round} onClose={() => setRound(null)} />
      : mode === 'dashboard' ? <Dashboard log={log} />
      : <Trainer key={mode} mode={mode} log={log} params={params} setParams={setParams} start={start} />}
  </div>
}
