import { useLocaleState } from '../hooks/useLocaleState.js'
import { Link } from 'react-router'
import { cases, record, shuffle } from '../content/training.js'
import { steps, caseTitle, symptom } from '../content/healthArabic.js'
import { useLanguage } from '../language.jsx'
import CodeBlock from '../components/CodeBlock.jsx'
import styles from './Training.module.css'

const incident = cases.find(c => c.id === 'kubernetes-context')
export const incidentPath = '/training/cases/kubernetes-context'
const report = '/learn/kubernetes/k8s-health-challenge'
export default function ContextIncident() {
  const ar = useLanguage().lang === 'ar'
  const [order] = useLocaleState('ContextIncident.jsx.order', () => steps.map(() => shuffle([0,1])))
  const [answers,setAnswers] = useLocaleState('ContextIncident.jsx.answers', [])
  const [index,setIndex] = useLocaleState('ContextIncident.jsx.index', 0)
  const card = incident.cards[index]
  const answered = answers.length > index
  const mixed = value => ar ? value.split(/([A-Za-z][A-Za-z0-9_=-]*)/g).map((part,i)=>i%2 ? <bdi dir="ltr" key={i}>{part}</bdi> : part) : value
  const text = (ru,arabic) => ar ? arabic : ru
  return <article className={styles.wrap} dir={ar?'rtl':'ltr'} lang={ar?'ar':'ru'}>
    <h1>{mixed(ar ? caseTitle : incident.title)}</h1>
    <p>{mixed(ar ? symptom : incident.symptom)}</p>
    {card ? <section className={styles.panel}>
      <progress max={steps.length} value={index + Number(answered)} aria-label={text('Прогресс','التقدّم')} />
      <small>{text('Шаг','الخطوة')} {index+1} / {steps.length}</small>
      <h2>{mixed(ar ? steps[index][0] : card.question.split('\n\n').at(-1))}</h2>
      {order[index].map(i=><button key={i} className={`choice ${styles.option}`} data-result={answered ? i === 0 ? "correct" : i === answers[index] ? "wrong" : undefined : undefined} disabled={answered} onClick={()=>{
        record(card.uid,i===0)
        setAnswers([...answers,i])
      }}>{mixed(ar ? steps[index][i+1] : card.options[i])}</button>)}
      {answered && <div role="status">
        <strong>{answers[index]===0 ? text('Верно','إجابة صحيحة') : text('Нужно повторить','تحتاج هذه الخطوة إلى مراجعة')}</strong>
        <p>{mixed(ar ? steps[index][3] : card.explanation)}</p>
        <CodeBlock code={card.command} language="bash" />
        <button className="action primary" onClick={()=>setIndex(index+1)}>{index===6 ? text('Итоги','عرض النتيجة') : text('Следующий шаг','الخطوة التالية')}</button>
      </div>}
    </section> : <h2>{text('Верно','الإجابات الصحيحة')} {answers.filter(i=>i===0).length} / 7</h2>}
    <Link to={report}>{text('Свериться с отчётом и схемой','مراجعة التقرير والمخطط')}</Link>
  </article>
}
