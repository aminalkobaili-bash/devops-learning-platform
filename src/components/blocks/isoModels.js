export const colors = {
  rack: '#489af2',
  deploy: '#398eef',
  container: '#338eb9',
  rep: '#9572dd',
  pod: '#28b692',
  svc: '#ee913e',
  client: '#ef9950',
  db: '#588adf',
  doc: '#6299ec',
  terminal: '#557ba4',
  check: '#21af84',
  stop: '#e25e56',
  decision: '#d59228',
  folder: '#e9ae3b',
  chip: '#4da8bc',
  gear: '#916bd8',
}
export function modelKind(label, decision) {
  const s = label.toLowerCase()
  if (/^deployment/.test(s)) return 'deploy'
  if (/^(контейнер|container|حاوية)/.test(s)) return 'container'
  if (/^(service|сервис|خدمة|kube-proxy)/.test(s)) return 'svc'
  if (
    /^(kubelet|kube-scheduler|scheduler|планировщик|kube-controller|контроллер)/.test(
      s,
    )
  )
    return 'chip'
  if (/^(namespace|مساحة)/.test(s)) return 'folder'
  if (/^(kubectl|docker build|git |терминал)/.test(s)) return 'terminal'
  if (/^(сервер|خادم|عقدة|máquina|عنقود)/.test(s)) return 'rack'
  if (/قاعدة|جدول|تخزين/.test(s)) return 'db'
  if (/عميل|متصفح/.test(s)) return 'client'
  if (/ملف|سجل/.test(s)) return 'doc'
  if (/خطأ|رفض/.test(s)) return 'stop'
  if (decision || s.endsWith('?')) return 'decision'
  if (
    /удалён|удален|ошиб|отказ|недоступ|не совпад|не готов|сбой|запрет|нет адрес|отклон|failed|denied|mysql.*не/.test(
      s,
    )
  )
    return 'stop'
  if (/replica|deployment|реплик|шаблон|верси|image|образ|слои|стек/.test(s))
    return 'rep'
  if (
    /браузер|клиент|человек|пользователь|ноутбук|администратор|client|browser/.test(
      s,
    )
  )
    return 'client'
  if (
    /etcd|база|базы|базе|database|postgres|mysql|таблиц|индекс|хранил|диск|кеш|кэш|redis|volume|том:/.test(
      s,
    )
  )
    return 'db'
  if (
    /под |pod|nginx|контейнер|container|docker run|приложен|задач[аи]|runtime|процесс/.test(
      s,
    )
  )
    return 'pod'
  if (
    /api.server|api server|apiserver|узел|узлы|сервер|host|машин|хост|control plane|кластер|kubernetes|управлен|runner|linux|vm/.test(
      s,
    )
  )
    return 'rack'
  if (
    /service|сервис|трафик|запрос|http|порт|сеть|сетев|прокси|ip |proxy|маршрут|dns|шлюз|соедин|связ|dhcp|ingress|nat|api/.test(
      s,
    )
  )
    return 'svc'
  if (/готов|успех|успеш|исправ|прош|разреш|ready|ok\b|работает/.test(s))
    return 'check'
  if (/namespace|папк|каталог|директор|репозитор|registry|пространств/.test(s))
    return 'folder'
  if (
    /yaml|файл|отчёт|лог|данны|запис|журнал|манифест|строк|метк|label|текст|пакет|artifact|конфиг/.test(
      s,
    )
  )
    return 'doc'
  if (
    /планиров|scheduler|kubelet|контроллер|cpu|память|controller|ядро|выбор|управля/.test(
      s,
    )
  )
    return 'chip'
  if (
    /команд|kubectl|shell|git |bash|docker |терминал|curl|python|ssh|код|normal|insert|visual/.test(
      s,
    )
  )
    return 'terminal'
  return 'gear'
}
export function painter(ctx) {
  const bg = '#ffffff',
    fg = '#19304a',
    green = '#4bebb8'
  const mix = (a, b, t) =>
    'color-mix(in srgb, ' + a + ' ' + (100 - 100 * t) + '%, ' + b + ')'
  function path(points, fill, edge, width = 1, closed = true) {
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    if (closed) ctx.closePath()
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (edge) {
      ctx.lineWidth = width
      ctx.strokeStyle = edge
      ctx.stroke()
    }
  }
  function dot(x, y, r, c) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  function unit(x, y, kind, c, scale, angle, empty = false) {
    const a = Math.cos(angle),
      b = Math.sin(angle)
    function p(X, Y, Z) {
      return [
        x + (a * X - b * Z) * scale,
        y + ((b * X + a * Z) * 0.46 - Y * 0.888) * scale,
      ]
    }
    const face = (pts, color, border) =>
      path(
        pts.map((t) => p(...t)),
        color,
        border,
        0.75,
      )
    function box(X, Y, Z, W, H, D, tone) {
      let l = X - W / 2,
        r = X + W / 2,
        f = Z + D / 2,
        k = Z - D / 2,
        u = Y + H,
        edge = mix(tone, fg, 0.19)
      face(
        [
          [l, Y, f],
          [r, Y, f],
          [r, u, f],
          [l, u, f],
        ],
        tone,
        edge,
      )
      face(
        [
          [r, Y, k],
          [r, u, k],
          [r, u, f],
          [r, Y, f],
        ],
        mix(tone, fg, 0.23),
        edge,
      )
      face(
        [
          [l, u, k],
          [r, u, k],
          [r, u, f],
          [l, u, f],
        ],
        mix(tone, bg, 0.42),
        edge,
      )
    }
    function disk(Y, R, H, tone) {
      const ring = (z, r) =>
        Array.from({ length: 49 }, (_, i) =>
          p(
            Math.cos((i * Math.PI) / 24) * r,
            z,
            Math.sin((i * Math.PI) / 24) * r,
          ),
        )
      let [cx, cy] = p(0, Y, 0),
        grad = ctx.createLinearGradient(cx - R * scale, cy, cx + R * scale, cy)
      grad.addColorStop(0, mix(tone, fg, 0.28))
      grad.addColorStop(0.32, tone)
      grad.addColorStop(1, mix(tone, fg, 0.4))
      ctx.beginPath()
      ctx.ellipse(cx, cy, R * scale, R * 0.46 * scale, 0, 0, Math.PI * 2)
      ctx.fillStyle = grad
      ctx.fill()
      ctx.fillRect(
        cx - R * scale,
        cy - H * 0.888 * scale,
        2 * R * scale,
        H * 0.888 * scale,
      )
      path(ring(Y + H, R), mix(tone, bg, 0.37), mix(tone, fg, 0.16), 1)
    }
    const metal = mix(bg, fg, 0.12),
      dark = mix(fg, bg, 0.14)
    ctx.save()
    ctx.translate(x, y + 6 * scale)
    ctx.scale(1, 0.42)
    let glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 58 * scale)
    glow.addColorStop(0, mix(fg, 'transparent', 0.77))
    glow.addColorStop(1, 'transparent')
    dot(0, 0, 58 * scale, glow)
    ctx.restore()
    if (kind === 'deploy') {
      box(0, 0, 0, 72, 7, 58, c)
      for (let i = 0; i < 2; i++) {
        box(0, 8 + i * 12, 0, 56, 7, 46, metal)
        box(0, 16 + i * 12, 0, 50, 3, 38, c)
      }
      box(0, 31, 0, 34, 12, 28, c)
      path(
        [p(-9, 37, 15), p(0, 42, 15), p(9, 37, 15)],
        null,
        bg,
        2 * scale,
        false,
      )
    } else if (kind === 'container') {
      box(0, 1, 0, 72, 38, 36, c)
      for (let i = -30; i <= 30; i += 7)
        box(i, 4, 18, 2, 32, 2, mix(c, fg, 0.3))
      box(0, 39, 0, 74, 3, 38, mix(c, bg, 0.2))
      for (let i = -12; i <= 12; i += 6) box(0, 42, i, 66, 1, 1.3, metal)
    } else if (kind === 'pod') {
      box(0, 0, 0, 69, 7, 58, metal)
      box(0, 7, 0, 58, 4, 48, c)
      if (empty) {
        return
      }
      box(0, 11, 0, 48, 37, 40, c)
      for (let i = -16; i <= 16; i += 8)
        box(i, 15, 20, 2, 28, 1, mix(c, fg, 0.25))
      box(0, 48, 0, 48, 3, 40, mix(c, bg, 0.18))
      for (let i = -12; i <= 12; i += 6)
        box(0, 51, i, 35, 1, 1.4, mix(c, bg, 0.65))
      dot(...p(21, 5, 30), 2.4 * scale, c)
    } else if (kind === 'rack') {
      box(0, 0, 0, 81, 6, 56, metal)
      for (let j = 0; j < 3; j++) {
        let z = 8 + j * 18
        box(0, z, 0, 73, 15, 48, c)
        box(0, z + 2, 24, 66, 10, 1, dark)
        for (let i = 0; i < 8; i++) box(-27 + i * 4, z + 4, 25, 1, 6, 1, metal)
        for (let i = 0; i < 3; i++)
          dot(...p(17 + i * 5, z + 7, 26), 1.6 * scale, i ? green : bg)
      }
    } else if (kind === 'rep') {
      for (let i = 0; i < 3; i++) {
        box(0, i * 17, 0, 67, 7, 49, c)
        box(0, i * 17 + 7, 0, 58, 1, 40, mix(bg, c, 0.13))
        for (let j = 0; j < 3; j++)
          box(-17 + j * 17, i * 17 + 8, 0, 12, 1, 18, c)
      }
    } else if (kind === 'svc') {
      disk(0, 40, 7, metal)
      disk(8, 34, 12, c)
      disk(21, 34, 3, bg)
      disk(25, 34, 12, c)
      for (let i = 0; i < 3; i++) {
        let X = Math.cos(i * 2.094) * 20,
          Z = Math.sin(i * 2.094) * 20
        path([p(0, 38, 0), p(X, 38, Z)], null, bg, 3 * scale, false)
        dot(...p(X, 38, Z), 3 * scale, bg)
      }
      dot(...p(0, 38, 0), 4 * scale, bg)
    } else if (kind === 'db') {
      for (let j = 0; j < 3; j++) {
        disk(1 + j * 17, 32, 15, c)
        dot(...p(6, 9 + j * 17, 32), 2 * scale, bg)
      }
    } else if (kind === 'doc' || kind === 'folder') {
      box(0, 0, 0, 54, 6, 34, metal)
      box(0, 5, -8, 54, kind === 'doc' ? 54 : 40, 5, c)
      box(0, 6, 0, 45, kind === 'doc' ? 48 : 33, 9, bg)
      for (let i = 0; i < 4; i++)
        box(-3, 15 + 8 * i, 5, 30 - (i % 2) * 9, 2, 1, c)
      if (kind === 'folder') {
        box(-12, 42, -8, 30, 9, 5, c)
        box(0, 6, 11, 56, 24, 6, c)
      }
    } else if (kind === 'chip') {
      box(0, 1, 0, 70, 8, 60, c)
      box(0, 9, 0, 53, 9, 45, dark)
      for (let i = -20; i <= 20; i += 8) {
        box(i, 10, 25, 3, 2, 8, metal)
        box(30, 10, i, 9, 2, 3, metal)
      }
      box(0, 18, 0, 36, 10, 32, c)
      box(0, 28, 0, 29, 1, 25, metal)
    } else if (kind === 'gear') {
      disk(0, 34, 8, metal)
      disk(8, 25, 14, c)
      for (let i = 0; i < 8; i++)
        box(
          24 * Math.cos((i * Math.PI) / 4),
          12,
          24 * Math.sin((i * Math.PI) / 4),
          11,
          10,
          11,
          c,
        )
      disk(23, 15, 6, dark)
      disk(29, 10, 2, bg)
    } else if (['check', 'decision', 'stop'].includes(kind)) {
      disk(0, 30, 6, metal)
      box(0, 6, 0, 7, 20, 7, dark)
      const sides = kind === 'decision' ? 4 : 8
      const ring = (R, z) =>
        Array.from({ length: sides }, (_, i) => [
          Math.cos((i * 2 * Math.PI) / sides) * R,
          38 + Math.sin((i * 2 * Math.PI) / sides) * R,
          z,
        ])
      face(ring(28, -4), mix(c, fg, 0.3))
      face(ring(28, 3), c)
      face(ring(24, 4), c, bg)
      if (kind === 'check')
        path(
          [p(-12, 39, 5), p(-3, 30, 5), p(12, 47, 5)],
          null,
          bg,
          5 * scale,
          false,
        )
      else if (kind === 'stop') box(0, 38, 5, 28, 6, 1, bg)
      else {
        box(0, 43, 5, 5, 14, 1, bg)
        dot(...p(0, 30, 6), 2.8 * scale, bg)
      }
    } else if (kind === 'terminal') {
      box(0, 0, 0, 74, 7, 42, metal)
      box(0, 7, 0, 78, 49, 9, c)
      box(0, 11, 5, 70, 41, 1, dark)
      path(
        [p(-25, 40, 7), p(-14, 32, 7), p(-25, 24, 7)],
        null,
        bg,
        3 * scale,
        false,
      )
      box(0, 23, 7, 18, 3, 1, green)
    } else {
      box(0, 0, 0, 82, 5, 54, metal)
      box(0, 5, -22, 80, 52, 5, dark)
      box(0, 9, -19, 72, 44, 1, c)
      box(0, 46, -18, 72, 6, 1, metal)
      for (let i = 0; i < 3; i++)
        dot(...p(-31 + i * 5, 49, -16), 1.4 * scale, fg)
      box(-15, 16, -18, 27, 24, 1, mix(c, bg, 0.6))
      for (let j = 0; j < 3; j++) box(14, 35 - j * 7, -18, 23 - j * 4, 2, 1, bg)
      for (let j = 0; j < 4; j++) box(0, 5, -10 + j * 5, 68, 1, 3, dark)
      box(0, 5, 17, 24, 1, 11, mix(metal, fg, 0.22))
    }
  }

  return { unit, path, dot, mix }
}
// Share a small set of rasterized projections across diagrams and release old angles.
const sprites = new Map()
export function sprite(kind, angle) {
  const key = kind + ':' + angle
  if (!sprites.has(key)) {
    const canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 220
    const ctx = canvas.getContext('2d')
    ctx.scale(2, 2)
    painter(ctx).unit(60, 76, kind, colors[kind], 1, angle)
    if (sprites.size >= 140) sprites.delete(sprites.keys().next().value)
    sprites.set(key, canvas.toDataURL())
  }
  return sprites.get(key)
}
