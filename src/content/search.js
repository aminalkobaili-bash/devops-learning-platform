import { courses } from './courses.js'
import { getModule, getProject } from './content.js'
import projects from './index.json'

let index

function buildIndex() {
  const routes = new Map()
  for (const course of courses) {
    for (const [project, id] of course.lessons) {
      routes.set(project + '/' + id, { group: course.title, to: '/learn/' + course.id + '/' + id })
    }
  }
  const sections = {
    'junior-roadmap': '/roadmap',
    'devops-interview': '/interview',
    'general-interview': '/hr-screening',
    ...Object.fromEntries(projects.filter(p => p.ready).map(p => [p.id, '/p/' + p.id])),
  }
  return Object.entries(sections).flatMap(([projectId, path]) => {
    const project = getProject(projectId)
    return project.modules.filter(m => m.ready).map(({ id, title, topics = [] }) => {
      const { data, theory } = getModule(projectId, id)
      const route = routes.get(projectId + '/' + id) ?? { group: project.title, to: path + '/' + id }
      const heading = [title, ...topics, route.group, route.to.split('/').at(-1)].join(' ').toLowerCase()
      const body = [
        theory.replace(/```mermaid[\s\S]*?```/g, '').replace(/```\w*|[`#*]/g, ''),
        ...[...data.writtenQuestions ?? [], ...data.quiz ?? []].map(q => q.question),
        ...(data.practice ?? []).map(p => p.task),
      ].join(' ').replace(/\s+/g, ' ').trim()
      return { ...route, title, heading, body, lower: body.toLowerCase() }
    })
  })
}

export function searchLessons(query) {
  index ??= buildIndex()
  const phrase = query.trim().toLowerCase()
  const words = phrase.split(/\s+/)
  const matches = []
  for (const { heading, body, lower, title, group, to } of index) {
    if (!words.every(word => heading.includes(word) || lower.includes(word))) continue
    const exact = lower.indexOf(phrase)
    const position = exact >= 0 ? exact : lower.indexOf(words[0])
    const start = Math.max(0, position - 45)
    const snippet = (start ? '…' : '') + body.slice(start, start + 160) + (body.length > start + 160 ? '…' : '')
    const score = (heading.includes(phrase) ? 4 : 0) + (exact >= 0 ? 2 : 0) + Number(title.toLowerCase().includes(phrase))
    matches.push({ title, group, to, snippet, score })
  }
  return matches.sort((a, b) => b.score - a.score)
}
