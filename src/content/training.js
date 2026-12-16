import { courses } from './courses.js'
import { getProject, getModule } from './content.js'
import projects from './index.json'
import incidents from './incidents.json'
import { planDays } from './studyPlan.js'

export const topics = Object.fromEntries([...courses.map(c => [c.id, c.title]), ['hr', 'HR-скрининг'], ['mock', 'Смешанные задачи']])
const aliases = { cicd: 'gitlab', operations: 'devops' }
const topicMap = {
  'linux-admin': 'linux', 'linux-monitoring': 'devops', 'linux-networking': 'networks',
  'flask-api': 'python', 'docker-nginx': 'docker', 'docker-swarm': 'docker',
  'gitlab-cicd': 'gitlab', sql: 'sql', 'general-interview': 'hr',
}
const routes = {
  'junior-roadmap': '/roadmap', 'devops-interview': '/interview', 'general-interview': '/hr-screening',
  ...Object.fromEntries(projects.filter(p => p.ready).map(p => [p.id, '/p/' + p.id])),
}

export const sources = Object.fromEntries(Object.keys(routes).map(id => [id, getProject(id).title]))
const courseMap = new Map(courses.flatMap(c => c.lessons.map(pair => [pair.join('/'), c.id])))
export const lessons = Object.keys(routes).flatMap(source => {
  const project = getProject(source)
  return project.modules.filter(m => m.ready).map(({ id, title }) => {
    const key = source + '/' + id
    const course = courseMap.get(key)
    const group = project.topicGroups?.find(g => g.moduleIds.includes(id))?.id
    const topic = course ?? aliases[group] ?? group ?? topicMap[source] ?? (id === 'python-start' ? 'python' : 'mock')
    const to = (course ? '/learn/' + course : routes[source]) + '/' + id
    const { data } = getModule(source, id)
    const meta = { key, source, title, topic, to }
    const cards = [
      ...(data.quiz ?? []).map(q => ({ ...meta, ...q, uid: 'quiz:' + key + '/' + q.id })),
      ...(data.writtenQuestions ?? []).map(q => ({ ...meta, ...q, uid: 'written:' + key + '/' + q.id })),
    ]
    return { ...meta, cards, tasks: data.practice ?? [], quizCount: data.quiz?.length ?? 0 }
  })
})

export const cases = incidents.map(({ topic, id = topic, title, symptom, steps, report }) => ({
  id, topic, title, symptom,
  cards: steps.map(({ question, right, wrong, explanation, command }, i) => ({
    uid: 'incident:' + id + '/' + i, topic, title, explanation, command, report, incident: true,
    question: symptom + '\n\n' + question, options: [right, wrong], correctIndex: 0,
  })),
}))
export const bank = lessons.flatMap(l => l.cards)
const checks = lessons.flatMap(({ tasks, key, topic, source, title, to }) =>
  tasks.filter(t => t.check).map(t => ({
    key, topic, source, title, to, uid: 'practice:' + key + '/' + t.id,
    question: t.task + '\n\n' + t.check.prompt, accepted: t.check.accepted,
    explanation: 'Пример ответа — ' + t.check.accepted[0],
  })))
export const allCards = [...bank, ...checks, ...cases.flatMap(c => c.cards)]

export function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

export function record(uid, ok) {
  const log = read('training:answers', {})
  const old = log[uid]
  log[uid] = { ok, attempts: (old?.attempts ?? 0) + 1, misses: (old?.misses ?? 0) + Number(!ok), at: Date.now() }
  try { localStorage.setItem('training:answers', JSON.stringify(log)) } catch { return false }
  if (ok && uid.startsWith('practice:')) {
    const key = uid.slice(0, uid.lastIndexOf('/'))
    const task = uid.slice(uid.lastIndexOf('/') + 1)
    const solved = read(key, [])
    if (!solved.includes(task)) {
      try { localStorage.setItem(key, JSON.stringify([...solved, task])) } catch { return false }
    }
  }
  window.dispatchEvent(new Event('training-update'))
  return true
}

export function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = result[i]
    result[i] = result[j]
    result[j] = tmp
  }
  return result
}

export function planProgress() {
  const done = read('study-plan:90-days', [])
  const index = planDays.findIndex((_, i) => !done.includes(i + 1))
  return { total: planDays.length, done: planDays.filter((_, i) => done.includes(i + 1)).length, next: planDays[index], day: index + 1 }
}

export function summarize(cards, log) {
  const seen = cards.filter(c => log[c.uid])
  const errors = seen.filter(c => !log[c.uid].ok)
  return { seen: seen.length, errors, correct: seen.length - errors.length, total: cards.length }
}
