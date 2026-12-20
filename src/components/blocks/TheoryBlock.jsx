import { useEffect, useId, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import CodeBlock from '../CodeBlock.jsx'
import styles from './TheoryBlock.module.css'

let mermaidLoader

function loadMermaid() {
  mermaidLoader ??= import('mermaid').then(({ default: mermaid }) => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'base',
      themeVariables: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '15px',
        primaryColor: '#e4f7f3',
        primaryTextColor: '#172b29',
        primaryBorderColor: '#36847a',
        secondaryColor: '#e9effa',
        tertiaryColor: '#f7f9fc',
        lineColor: '#3d5d67',
        edgeLabelBackground: '#f7f9fc',
      },
      htmlLabels: false,
      flowchart: { useMaxWidth: false, curve: 'monotoneX', padding: 14, nodeSpacing: 28, rankSpacing: 42 },
    })
    return mermaid
  })
  return mermaidLoader
}

function MermaidDiagram({ source }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const caption = source.match(/^\s*accTitle:\s*(.+)$/m)?.[1] ?? 'Диаграмма'
  const [result, setResult] = useState(null)

  useEffect(() => {
    let active = true
    loadMermaid()
      .then((mermaid) => mermaid.render(`diagram-${id}`, source))
      .then(({ svg }) => {
        if (!active) return
        const element = new DOMParser().parseFromString(svg, 'text/html').querySelector('svg')
        if (!element) throw new Error('Mermaid did not return an SVG')
        const image = new XMLSerializer().serializeToString(element)
        setResult(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(image)}`)
      })
      .catch(() => {
        if (active) setResult(false)
      })
    return () => { active = false }
  }, [id, source])

  return (
    <figure className={styles.diagram}>
      <figcaption>{caption}</figcaption>
      {result
        ? <div className={styles.diagramViewport} tabIndex={0} role="region" aria-label={caption}>
            <img src={result} alt={caption} />
          </div>
        : <p role="status">{result === false ? 'Диаграмму не удалось отобразить.' : 'Загружается диаграмма…'}</p>}
    </figure>
  )
}

// Блок кода в Markdown приходит как <pre><code class="language-sql">…</code></pre>.
// Перехватываем <pre> и рендерим свой CodeBlock с кнопкой копирования.
function Pre({ node }) {
  const codeEl = node?.children?.[0]
  const className = codeEl?.properties?.className?.[0] ?? ''
  const language = className.replace('language-', '')
  const code = (codeEl?.children ?? [])
    .map((child) => child.value ?? '')
    .join('')
    .replace(/\n$/, '')

  if (language === 'mermaid') return <MermaidDiagram key={code} source={code} />

  return <CodeBlock code={code} language={language} />
}

function ExternalLink({ href, children }) {
  const isExternal = /^https?:\/\//.test(href ?? '')
  return (
    <a href={href} {...(isExternal && { target: '_blank', rel: 'noreferrer' })}>
      {children}
    </a>
  )
}

const components = { pre: Pre, a: ExternalLink }

export default function TheoryBlock({ markdown }) {
  const marker = '<!-- deeper -->'
  const boundary = markdown.indexOf(marker)
  if (boundary >= 0) {
    return (
      <>
        <TheoryBlock markdown={markdown.slice(0, boundary)} />
        <details>
          <summary style={{ cursor: 'pointer', paddingBlock: '1rem' }}>Дополнительно · примеры и подробный разбор</summary>
          <TheoryBlock markdown={markdown.slice(boundary + marker.length)} />
        </details>
      </>
    )
  }
  if (!markdown.trim()) {
    return <p className={styles.empty}>Теория ещё не написана.</p>
  }

  return (
    <div className={styles.prose}>
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </Markdown>
    </div>
  )
}
