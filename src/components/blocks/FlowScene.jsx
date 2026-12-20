import { useLanguage } from '../../language.jsx'
import { useLayoutEffect, useRef, useState } from 'react'
import { modelKind, sprite, colors } from './isoModels.js'
import css from './FlowScene.module.css'
import PodLab from './PodLab.jsx'

const ns = 'http://www.w3.org/2000/svg'
function svgPart(name, attrs) {
  const el = document.createElementNS(ns, name)
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
  return el
}

// Keep Mermaid's layout, edge routing, labels and subgraphs. Use the text of
// each node to choose its model, and keep the source order for keyboard focus.
function scene(host, markup, caption) {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml')
  const svg = document.importNode(doc.documentElement, true)
  if (svg.localName !== 'svg') throw new Error('Invalid SVG')
  svg
    .querySelectorAll('script,foreignObject,iframe,object,embed,a')
    .forEach((n) => n.remove())
  for (const node of [svg, ...svg.querySelectorAll('*')]) {
    for (const a of [...node.attributes]) {
      if (
        /^on/i.test(a.name) ||
        (/href$/i.test(a.name) && !a.value.startsWith('#'))
      )
        node.removeAttribute(a.name)
    }
  }
  host.replaceChildren(svg)
  svg.setAttribute('role', 'group')
  svg.setAttribute('aria-label', caption)
  svg.style.display = 'block'
  // Compact horizontal gutters in flat flows without squeezing the model or text.
  // Nested layouts keep the original coordinates of their group boundaries.
  const compact =
    !svg.querySelector('.cluster') && svg.viewBox.baseVal.width > 670
  if (compact) {
    const root = svg.querySelector(':scope > g')
    const bounds = svg.viewBox.baseVal
    root.setAttribute(
      'transform',
      'scale(.8 1) ' + (root.getAttribute('transform') || ''),
    )
    svg.setAttribute(
      'viewBox',
      [bounds.x * 0.8, bounds.y, bounds.width * 0.8, bounds.height].join(' '),
    )
  }
  const nodes = [...svg.querySelectorAll('g.node')]
    .map((g, i) => {
      const text = g.querySelector(':scope > g.label'),
        name = text?.textContent.trim() || ''
      if (!text) return null
      const box = text.getBBox()
      if (compact)
        g.setAttribute(
          'transform',
          g.getAttribute('transform') + ' scale(1.25 1)',
        )
      const kind = modelKind(name, !!g.querySelector(':scope > polygon'))
      const icon = svgPart('image', {
        x: -41,
        y: -box.height / 2 - 41,
        width: 82,
        height: 75,
        'aria-hidden': true,
      })
      const focus = svgPart('rect', {
        x: -Math.max(43, box.width / 2 + 7),
        y: -box.height / 2 - 35,
        width: Math.max(86, box.width + 14),
        height: box.height + 66,
        rx: 12,
        fill: 'transparent',
        stroke: 'none',
      })
      for (const n of [...g.children]) if (n !== text) n.remove()
      text.setAttribute(
        'transform',
        'translate(0,' + (27 - box.y - box.height / 2) + ')',
      )
      for (const t of text.querySelectorAll('text,tspan')) {
        t.style.setProperty('fill', '#19304a', 'important')
        t.style.fontWeight = '550'
      }
      g.style.cursor = 'pointer'
      focus.style.setProperty('fill', 'transparent', 'important')
      focus.style.setProperty('stroke', 'none', 'important')
      g.prepend(focus, icon)
      g.setAttribute('tabindex', '0')
      g.setAttribute('role', 'button')
      g.setAttribute('aria-label', name)
      g.setAttribute('aria-pressed', 'false')
      return {
        g,
        focus,
        icon,
        kind,
        name,
        id: g.id.split('flowchart-').at(-1).replace(/-\d+$/, '') || String(i),
      }
    })
    .filter(Boolean)
  if (!nodes.length) throw new Error('Missing nodes')
  for (const label of svg.querySelectorAll('g.edgeLabel text')) {
    label.style.paintOrder = 'stroke'
    label.style.setProperty('stroke', '#fcfdff', 'important')
    label.style.setProperty('stroke-width', '6px', 'important')
    label.style.strokeLinejoin = 'round'
    label.style.fontSize = '13px'
    if (compact) label.setAttribute('transform', 'scale(1.15 1)')
  }
  const edges = [...svg.querySelectorAll('path.flowchart-link')].map((path) => {
    const id = path.getAttribute('data-id') || ''
    const from = nodes.find((n) => id.startsWith('L_' + n.id + '_'))
    const to = nodes.find((n) => id.replace(/_\d+$/, '').endsWith('_' + n.id))
    const tone = from ? colors[from.kind] : '#5285c3'
    path.style.stroke = tone
    path.style.strokeWidth = '2px'
    return { path, from, to, tone }
  })
  function rotate(angle) {
    nodes.forEach((n) => n.icon.setAttribute('href', sprite(n.kind, angle)))
  }
  rotate(0.56)
  let current = null
  function select(active) {
    svg.querySelectorAll('[data-pulse]').forEach((n) => n.remove())
    current = current === active ? null : active
    const linked = new Set([current])
    for (const e of edges) {
      const hit = !current || e.from === current || e.to === current
      if (hit) {
        linked.add(e.from)
        linked.add(e.to)
      }
      e.path.style.opacity = hit ? '1' : '.2'
      e.path.style.strokeWidth = current && hit ? '3px' : '2px'
    }
    for (const n of nodes) {
      n.g.style.opacity = !current || linked.has(n) ? '1' : '.42'
      n.g.setAttribute('aria-pressed', String(n === current))
      n.focus.style.setProperty(
        'stroke',
        n === current ? colors[n.kind] : 'none',
        'important',
      )
      n.focus.setAttribute('stroke-width', '2')
    }
  }
  for (const n of nodes) {
    n.g.onclick = () => {
      select(n)
      if (current) pulse()
    }
    n.g.onkeydown = (e) => {
      if (['Enter', ' '].includes(e.key)) {
        e.preventDefault()
        select(n)
        if (current) pulse()
      }
    }
  }
  function pulse() {
    svg.querySelectorAll('[data-pulse]').forEach((n) => n.remove())
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const e of edges)
        if (!current || e.from === current || e.to === current)
          e.path.animate([{ strokeWidth: 5 }, { strokeWidth: 2 }], {
            duration: 900,
          })
      return
    }
    for (const { path, from, to, tone } of edges) {
      if (current && from !== current && to !== current) continue
      const bead = svgPart('circle', {
        r: 5,
        fill: tone,
        stroke: 'white',
        'stroke-width': 1.6,
        'data-pulse': '',
        'pointer-events': 'none',
      })
      const motion = svgPart('animateMotion', {
        path: path.getAttribute('d'),
        dur: '1.65s',
        begin: 'indefinite',
        repeatCount: 2,
      })
      bead.append(motion)
      path.after(bead)
      motion.addEventListener('endEvent', () => bead.remove(), { once: true })
      motion.beginElement()
    }
  }
  return {
    rotate,
    pulse,
    width: svg.viewBox.baseVal.width,
    height: svg.viewBox.baseVal.height,
    svg,
  }
}

function Model({ source, caption, fallback }) {
  const ar = useLanguage().lang === 'ar'
  const host = useRef(null),
    model = useRef(null),
    drag = useRef(null),
    viewport = useRef(null)
  const actualScale = useRef(1)
  const [broken, fail] = useState(false),
    [zoom, setZoom] = useState(null),
    [angle, setAngle] = useState(0.56)
  useLayoutEffect(() => {
    const root = host.current
    try {
      model.current = scene(root, source, caption)
    } catch {
      const timer = setTimeout(() => fail(true), 0)
      return () => clearTimeout(timer)
    }
    return () => {
      model.current = null
      root?.replaceChildren()
    }
  }, [source, caption])
  useLayoutEffect(() => {
    model.current?.rotate(angle)
  }, [angle, source])
  useLayoutEffect(() => {
    const el = viewport.current,
      graph = model.current
    if (!el || !graph) return
    const resize = () => {
      const ratio =
        zoom === 0
          ? Math.min(1, (el.clientWidth - 24) / graph.width)
          : (zoom ??
            Math.max(0.735, Math.min(1, (el.clientWidth - 24) / graph.width)))
      actualScale.current = ratio
      graph.svg.setAttribute('width', graph.width * ratio)
      graph.svg.setAttribute('height', graph.height * ratio)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [zoom, source])
  if (broken) return fallback
  return (
    <>
      <div className={css.tools}>
        <button onClick={() => model.current?.pulse()}>
          {ar ? 'عرض الروابط' : 'Показать связи'}
        </button>
        <button
          aria-label={ar ? 'تصغير' : 'Уменьшить'}
          disabled={zoom !== null && zoom <= 0.55}
          onClick={() => setZoom(Math.max(0.55, actualScale.current - 0.15))}
        >
          −
        </button>
        <button onClick={() => setZoom(zoom === 0 ? 1 : 0)}>
          {zoom === 0 ? '100%' : ar ? 'احتواء' : 'Вместить'}
        </button>
        <button
          aria-label={ar ? 'تكبير' : 'Увеличить'}
          disabled={zoom >= 1.6}
          onClick={() => setZoom(Math.min(1.6, actualScale.current + 0.15))}
        >
          +
        </button>
        <button onClick={() => setAngle((v) => (v >= 1.12 ? 0.14 : v + 0.28))}>
          {ar ? 'تدوير' : 'Повернуть'}
        </button>
      </div>
      <div
        className={css.field}
        tabIndex={0}
        role="region"
        aria-label={caption}
        ref={viewport}
        dir="ltr"
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.target.closest('.node')) return
          drag.current = [e.clientX, e.currentTarget.scrollLeft, angle]
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const [x, left, start] = drag.current
          if (e.currentTarget.scrollWidth > e.currentTarget.clientWidth)
            e.currentTarget.scrollLeft = left + x - e.clientX
          else
            setAngle(
              Math.max(
                0.12,
                Math.min(
                  1.26,
                  Math.round((start + (e.clientX - x) * 0.009) * 25) / 25,
                ),
              ),
            )
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
      >
        <div ref={host} className={css.layer} />
      </div>
      <div className={css.hint}>
        {ar
          ? 'اختر عنصراً لإبراز روابطه. اضغط مرة أخرى لعرض كل الروابط.'
          : 'Выбери объект, чтобы выделить его связи. Нажми ещё раз, чтобы увидеть всю схему.'}
      </div>
    </>
  )
}

export default function FlowScene({ source, caption, lab, fallback }) {
  const ar = useLanguage().lang === 'ar'
  const [simulation, setSimulation] = useState(lab)
  return (
    <>
      {lab && (
        <div className={css.tools}>
          <button aria-pressed={simulation} onClick={() => setSimulation(true)}>
            {ar ? 'نموذج العنقود' : 'Модель кластера'}
          </button>
          <button
            aria-pressed={!simulation}
            onClick={() => setSimulation(false)}
          >
            {ar ? 'جميع المكونات' : 'Все компоненты'}
          </button>
        </div>
      )}
      {simulation ? (
        <PodLab />
      ) : (
        <Model source={source} caption={caption} fallback={fallback} />
      )}
    </>
  )
}
