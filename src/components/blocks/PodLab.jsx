import { useLanguage } from '../../language.jsx'
import { useState, useRef, useEffect } from 'react'
import { painter } from './isoModels.js'
import css from './FlowScene.module.css'

function animate(
  ar,
  cv,
  { mode, phase, version, selected, angle, started },
  onFinish,
) {
  const ctx = cv.getContext('2d'),
    { unit, path, dot, mix } = painter(ctx)
  const bg = '#ffffff',
    fg = '#19304a',
    blue = '#3596ff',
    orange = '#f18a38',
    red = '#d95646'
  let w, h, scale, frame, small
  function label(x, y, t, sub = false) {
    ctx.font =
      (sub ? '400 ' : '600 ') + (small ? 11.5 : sub ? 12 : 14) + 'px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = sub ? mix(fg, bg, 0.24) : fg
    ctx.fillText(t, x, y)
  }
  function draw() {
    if (!w) return

    ctx.clearRect(0, 0, w, h)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (let x = 8; x < w; x += 18)
      for (let y = 12; y < h - 8; y += 18)
        dot(x, y, 0.7, mix(fg, 'transparent', 0.88))
    let x1 = w * 0.158,
      x2 = w * 0.466,
      x3 = w * 0.829,
      top = h * 0.29,
      low = h * 0.754,
      mid = h * 0.5 + 7,
      pods = [h * 0.186, mid, h * 0.85],
      col = mode ? blue : orange
    const now = performance.now(),
      progress = started ? Math.min(1, (now - started) / 1750) : -1
    function wire(x, y, X, Y, c, on, start, stop) {
      const ctrl = (x + X) / 2,
        pts = Array.from({ length: 51 }, (_, i) => {
          let t = i / 50,
            u = 1 - t
          return [
            x * u * u * u + 3 * ctrl * u * t + X * t * t * t,
            y + (Y - y) * t * t * (3 - 2 * t),
          ]
        })
      ctx.setLineDash(on ? [] : [4, 5])
      path(pts, null, on ? c : mix(fg, bg, 0.77), on ? 2.5 : 1.2, false)
      ctx.setLineDash([])
      let [ax, ay] = pts[33],
        [bx, by] = pts[32],
        d = Math.atan2(ay - by, ax - bx)
      if (on) {
        ctx.save()
        ctx.translate(ax, ay)
        ctx.rotate(d)
        path(
          [
            [-5, -4],
            [1, 0],
            [-5, 4],
          ],
          null,
          c,
          2,
          false,
        )
        ctx.restore()
      }
      if (on && progress >= start && progress <= stop) {
        let [a, b] =
          pts[
            Math.min(50, Math.floor((50 * (progress - start)) / (stop - start)))
          ]
        dot(a, b, 9, mix(c, 'transparent', 0.72))
        dot(a, b, 5, c)
        dot(a, b, 2, bg)
      }
    }
    for (let j = 0; j < 2; j++) {
      let y = j ? top : low,
        c = j ? blue : orange,
        on = mode === j
      wire(
        x1 + 32 * scale,
        y - 10 * scale,
        x2 - 31 * scale,
        y - 10 * scale,
        c,
        on,
        0,
        0.43,
      )
      pods.forEach((v, i) => {
        if (on && (j || i === selected) && !(i === 1 && phase === 1 && !j))
          wire(
            x2 + 28 * scale,
            y - 10 * scale,
            x3 - 31 * scale,
            v - 6 * scale,
            c,
            true,
            0.43,
            1,
          )
      })
    }
    function item(x, y, kind, c, title, sub) {
      unit(
        x,
        y,
        kind,
        c,
        scale,
        angle,
        kind === 'pod' && phase === 1 && y === mid,
      )
      label(x, y + 36 * scale, title)
      if (sub && !small) label(x, y + 36 * scale + 16, sub, true)
    }
    let upper = mode ? blue : mix(blue, bg, 0.48),
      lower = mode ? mix(orange, bg, 0.54) : orange
    item(
      x1,
      top,
      'rack',
      upper,
      small ? (ar ? 'التحكم' : 'Управление') : 'Control Plane',
      ar ? 'التحكم' : 'Управление',
    )
    item(
      x2,
      top,
      'rep',
      upper,
      'ReplicaSet',
      ar ? 'الهدف · 3 نسخ' : 'Цель · 3 копии',
    )
    item(
      x1,
      low,
      'client',
      lower,
      ar ? 'العميل' : 'Клиент',
      ar ? 'المتصفح' : 'Браузер',
    )
    item(
      x2,
      low,
      'svc',
      lower,
      'Service',
      ar ? 'مدخل التطبيق' : 'Вход в приложение',
    )
    pods.forEach((y, i) =>
      item(
        x3,
        y,
        'pod',
        i === 1 && phase
          ? red
          : mode || i === selected
            ? col
            : mix(col, bg, 0.5),
        'Pod ' + (i === 1 ? version : i + 1),
        i === 1 && phase
          ? phase === 1
            ? ar
              ? 'حُذف'
              : 'Удалён'
            : ar
              ? 'قيد التشغيل'
              : 'Запускается'
          : 'Nginx',
      ),
    )
    if (progress >= 0 && progress < 1) frame = requestAnimationFrame(draw)
    else if (progress >= 1) onFinish()
  }

  function resize() {
    cancelAnimationFrame(frame)
    w = Math.floor(cv.clientWidth)
    small = w < 535
    h = small ? 338 : Math.min(470, Math.max(390, w * 0.62))
    scale = Math.min(1.17, w / 590, h / 390)
    const d = Math.min(devicePixelRatio, 2)
    cv.width = w * d
    cv.height = h * d
    cv.style.height = h + 'px'
    ctx.setTransform(d, 0, 0, d, 0, 0)
    draw()
  }
  let prevWidth = 0
  const obs = new ResizeObserver(() => {
    if (cv.clientWidth !== prevWidth) {
      prevWidth = cv.clientWidth
      resize()
    }
  })
  obs.observe(cv)
  return () => {
    obs.disconnect()
    cancelAnimationFrame(frame)
  }
}
export default function PodLab() {
  const ar = useLanguage().lang === 'ar'
  const ref = useRef(null),
    drag = useRef(null)
  const [state, set] = useState({
    mode: 0,
    phase: 0,
    version: 2,
    selected: 1,
    angle: 0.56,
    started: 0,
  })
  const { mode, phase, version, selected, started } = state
  const [message, say] = useState(
    ar
      ? 'توجّه الخدمة الاتصال إلى إحدى وحدات Pod الجاهزة.'
      : 'Service направляет соединение к одному из готовых Pod.',
  )
  const change = (patch) => set((old) => ({ ...old, ...patch }))
  useEffect(
    () =>
      animate(ar, ref.current, state, () => {
        say(
          mode
            ? ar
              ? 'تحقّق ReplicaSet من النسخ الثلاث. كلها موجودة.'
              : 'ReplicaSet проверил количество копий. Все три Pod на месте.'
            : 'Pod ' +
                (selected === 1 ? version : selected + 1) +
                (ar
                  ? ' أرسل الصفحة عبر الخدمة.'
                  : ' отдал страницу через Service.'),
        )
        change({ started: 0 })
      }),
    [ar, state, mode, version, selected],
  )
  useEffect(() => {
    if (!phase) return
    const next = version === 2 ? 4 : version + 1
    const timer = setTimeout(
      () => {
        if (phase === 1) {
          change({ phase: 2, version: next })
          say(
            (ar ? 'أُنشئ Pod ' : 'Создан Pod ') +
              next +
              (ar
                ? '. بعد تعيين العقدة يبدأ kubelet تشغيل الحاوية.'
                : '. После назначения узла kubelet запускает контейнер.'),
          )
        } else {
          change({ phase: 0 })
          say(
            'Pod ' +
              version +
              (ar
                ? ' جاهز. تستطيع الخدمة الآن الاختيار بين ثلاث نسخ.'
                : ' готов. Service снова может выбирать из трёх копий.'),
          )
        }
      },
      phase === 1 ? 1900 : 2400,
    )
    return () => clearTimeout(timer)
  }, [ar, phase, version])
  function launch() {
    const target = mode ? selected : (selected + 1) % 3
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    change({ selected: target, started: reduced ? 0 : performance.now() })
    say(
      reduced
        ? mode
          ? ar
            ? 'النسخ الثلاث موجودة.'
            : 'Все три Pod на месте.'
          : (ar ? 'ردّ Pod ' : 'Ответил Pod ') +
            (target === 1 ? version : target + 1)
        : mode
          ? ar
            ? 'نقارن العدد الحالي بالعدد المطلوب…'
            : 'Сверяем число Pod с заданным количеством…'
          : ar
            ? 'أرسل العميل طلب HTTP…'
            : 'Клиент отправил HTTP-запрос…',
    )
  }
  return (
    <div>
      <div className={css.tools}>
        {[
          ar ? 'طلب للموقع' : 'Запрос к сайту',
          ar ? 'التحكم' : 'Управление',
        ].map((text, i) => (
          <button
            key={i}
            disabled={!!phase}
            aria-pressed={mode === i}
            onClick={() => {
              change({ mode: i, started: 0 })
              say(
                i
                  ? ar
                    ? 'يحافظ ReplicaSet على ثلاث نسخ من التطبيق.'
                    : 'ReplicaSet поддерживает три копии приложения.'
                  : ar
                    ? 'تختار الخدمة Pod جاهزاً.'
                    : 'Service выбирает готовый Pod.',
              )
            }}
          >
            {text}
          </button>
        ))}
      </div>
      <canvas
        ref={ref}
        className={css.lab}
        role="img"
        aria-label={
          mode
            ? ar
              ? 'إدارة ثلاث نسخ'
              : 'Управление тремя репликами'
            : ar
              ? 'العميل والخدمة وحاويات Nginx'
              : 'Клиент, Service и контейнеры Nginx'
        }
        onPointerDown={(e) => {
          drag.current = [e.clientX, state.angle]
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (d)
            change({
              angle: Math.max(
                0.12,
                Math.min(1.26, d[1] + (e.clientX - d[0]) * 0.008),
              ),
            })
        }}
      />
      <div className={css.tools}>
        <button
          className="primary"
          disabled={!!phase || !!started}
          onClick={launch}
        >
          {mode
            ? ar
              ? 'فحص النسخ'
              : 'Проверить реплики'
            : ar
              ? 'إرسال الطلب'
              : 'Отправить запрос'}
        </button>
        <button
          disabled={!!phase}
          onClick={() => {
            change({ mode: 1, selected: 1, phase: 1, started: 0 })
            say(
              'Pod ' +
                version +
                (ar
                  ? ' حُذف. اكتشف ReplicaSet نقص نسخة.'
                  : ' удалён. ReplicaSet обнаружил нехватку копии.'),
            )
          }}
        >
          {ar ? 'حذف Pod' : 'Удалить Pod'} {version}
        </button>
        <span>
          {ar ? 'جاهز' : 'Готовы'} {phase ? 2 : 3} {ar ? 'من' : 'из'} 3
        </span>
      </div>
      <div className={css.status} aria-live="polite">
        {message}
      </div>
    </div>
  )
}
