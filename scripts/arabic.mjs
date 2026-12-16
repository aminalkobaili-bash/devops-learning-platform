import fs from 'node:fs'
import path from 'node:path'

const collect = process.argv.includes('--collect')
const dictionaryPath = 'translations/ar.json'
const dictionary = fs.existsSync(dictionaryPath) ? JSON.parse(fs.readFileSync(dictionaryPath,'utf8')) : {}
const phrases = new Set()
// Keep technical names, punctuation, Markdown and command syntax intact.
function prose(text) {
  if (dictionary[text]) return dictionary[text]
  return text.replace(/[А-Яа-яЁё]+(?:[ ,:;!?—–«»()-]+[А-Яа-яЁё]+)*/gu, phrase => {
    phrases.add(phrase)
    return dictionary[phrase] ?? phrase
  })
}
function markdown(source) {
  let fence = null
  return source.split('\n').map(line => {
    if (/^(?:~~~|```)/.test(line.trimStart())) {
      fence = fence === null ? line.trim().slice(3) : null
      return line
    }
    if (fence !== null && fence !== 'mermaid') return line
    return line.split(/(`[^`]*`|https?:\/\/[^\s)]+)/g).map((s,i) => i % 2 ? s : prose(s)).join('')
  }).join('\n')
}
function content(value, key, language) {
  if (Array.isArray(value)) {
    if (key === 'accepted') return [...new Set([...value,...value.map(v => prose(v))])]
    return value.map(v => content(v,key,language))
  }
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,content(v,k,value.language ?? language)]))
  if (typeof value !== 'string' || ['id','repo','theoryFile','command','accepted'].includes(key)) return value
  if (key === 'solution' && language && language !== 'text' && !/[А-Яа-яЁё]/.test(language)) return value
  return markdown(value)
}
function walk(dir) {
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    const file=path.join(dir,entry.name)
    if(entry.isDirectory()) { walk(file); continue }
    let body=fs.readFileSync(file,'utf8')
    if(file.endsWith('.md')) body=markdown(body)
    if(file.endsWith('.json')) body=JSON.stringify(content(JSON.parse(body)),null,2)
    if(/\.jsx?$/.test(file) && !['language.jsx','healthArabic.js','main.jsx'].includes(entry.name)) {
      body=body.split('\n').map(line => {
        if (line.trimStart().startsWith('//')) return line
        if (entry.name === 'studyPlan.js') return line.replace(/'([^']*)'/g, (_, phrase) => "'" + prose(phrase) + "'")
        return prose(line)
      }).join('\n')
      if(entry.name==='Training.jsx') body=body.replaceAll('} مع</', '} ثانية</').replaceAll('ru-RU','ar')
      if(entry.name==='Layout.jsx') body=body.replace('<main lang="ru" dir="ltr"', '<main lang="ar" dir="rtl"')
    }
    if(entry.name === 'language.jsx') body = "export * from '../src/language.jsx'\n"
    if(file.endsWith('.jsx')) body=body.replace(/[←→]/g, arrow => arrow === '→' ? '←' : '→')
    if(file.endsWith('useLocaleState.js')) body = "export * from '../../src/hooks/useLocaleState.js'\n"
    if(!collect) {
      const target=path.join('src-ar',path.relative('src',file))
      fs.mkdirSync(path.dirname(target),{recursive:true})
      fs.writeFileSync(target,body)
    }
  }
}
walk('src')
if(collect) fs.writeFileSync(process.argv.at(-1),JSON.stringify([...phrases]))
else {
  const missing=[...phrases].filter(key=>!dictionary[key])
  if(missing.length) console.warn('Missing Arabic translations:', missing.length)
}
