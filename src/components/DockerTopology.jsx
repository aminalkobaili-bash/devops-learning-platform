import { useEffect, useId, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import styles from './DockerTopology.module.css'

const nodes = [
  ['Клиент', -4.4, 0, 0, 0x2563eb],
  ['nginx :80', -1.5, 0, 0, 0x0f766e],
  ['Python :8000', 1.5, 0, 0, 0x0f766e],
  ['site-data', 4.4, 0, -1.8, 0xb45309],
  ['site.conf', -1.5, 0, -2.8, 0x7c3aed],
]
const edges = [[0, 1], [1, 2], [2, 3], [4, 1]]
const initialPosition = [1, 7, 10.5]

function makeLabel(text) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.roundRect(3, 4, 378, 88, 22)
  ctx.fill()
  ctx.fillStyle = '#12243b'
  ctx.font = 'bold 44px system-ui'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 192, 49)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }))
  sprite.renderOrder = 2
  sprite.scale.set(2.05, 0.51, 1)
  return sprite
}

export default function DockerTopology() {
  const region = useId()
  const host = useRef(null)
  const actions = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const element = host.current
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.domElement.setAttribute('aria-hidden', 'true')
    element.append(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf0f6fc)
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 70)
    camera.position.set(...initialPosition)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 0.2, -0.5)
    controls.enablePan = false
    controls.minDistance = 5
    controls.maxDistance = 21
    controls.maxPolarAngle = Math.PI * 0.48
    controls.update()
    controls.saveState()

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8aa7c2, 2.5))
    const sunlight = new THREE.DirectionalLight(0xffffff, 2)
    sunlight.position.set(3, 7, 4)
    scene.add(sunlight)
    const floor = new THREE.GridHelper(24, 24, 0xb6cadc, 0xd9e4f0)
    floor.position.y = -0.55
    scene.add(floor)

    const geometry = new THREE.BoxGeometry(1.1, 1, 1.08)
    const points = nodes.map(([label, x, y, z, color]) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color }))
      mesh.position.set(x, y, z)
      scene.add(mesh)
      const caption = makeLabel(label)
      caption.position.set(x, y + 0.95, z)
      scene.add(caption)
      return mesh.position
    })
    for (const [from, to] of edges) {
      const direction = points[to].clone().sub(points[from])
      const length = direction.length()
      direction.normalize()
      const start = points[from].clone().addScaledVector(direction, 0.63)
      scene.add(new THREE.ArrowHelper(direction, start, length - 1.2, 0x36536d, 0.36, 0.24))
    }

    const draw = () => renderer.render(scene, camera)
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      camera.aspect = width / height
      const horizontalFov = Math.atan(5.8 / 11.5)
      camera.fov = Math.max(42, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(horizontalFov) / camera.aspect)))
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      draw()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    controls.addEventListener('change', draw)
    actions.current = {
      rotate(angle) {
        const offset = camera.position.clone().sub(controls.target)
        offset.applyAxisAngle(camera.up, angle)
        camera.position.copy(controls.target).add(offset)
        controls.update()
      },
      zoom(factor) {
        const offset = camera.position.clone().sub(controls.target)
        const distance = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance)
        camera.position.copy(controls.target).add(offset.setLength(distance))
        controls.update()
      },
      reset: () => controls.reset(),
    }
    const onContextLost = (event) => {
      event.preventDefault()
      setReady(false)
    }
    const onContextRestored = () => {
      resize()
      setReady(true)
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored)
    resize()
    const initialFrame = requestAnimationFrame(() => setReady(true))
    return () => {
      cancelAnimationFrame(initialFrame)
      observer.disconnect()
      controls.removeEventListener('change', draw)
      controls.dispose()
      actions.current = null
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored)
      const geometries = new Set()
      const materials = new Set()
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry)
        if (object.material) materials.add(object.material)
      })
      for (const item of geometries) item.dispose()
      for (const material of materials) {
        material.map?.dispose()
        material.dispose()
      }
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <figure className={styles.figure} aria-labelledby={region}>
      <figcaption id={region}>3D-схема стенда Compose</figcaption>
      <div ref={host} className={styles.viewport} hidden={!ready} />
      {ready ? (
        <>
          <p>Перетащи сцену для поворота. Колесо или жест двумя пальцами меняют масштаб.</p>
          <div className={styles.controls} role="group" aria-label="Управление 3D-схемой">
            <button type="button" onClick={() => actions.current?.rotate(Math.PI / 8)}>Повернуть влево</button>
            <button type="button" onClick={() => actions.current?.rotate(-Math.PI / 8)}>Повернуть вправо</button>
            <button type="button" onClick={() => actions.current?.zoom(0.8)}>Приблизить</button>
            <button type="button" onClick={() => actions.current?.zoom(1.25)}>Отдалить</button>
            <button type="button" onClick={() => actions.current?.reset()}>Сбросить вид</button>
          </div>
        </>
      ) : <p>3D недоступно в этом браузере. Статическая схема находится в теории ниже.</p>}
      <ul>
        <li>Клиент входит через опубликованный порт 18080 и попадает в nginx.</li>
        <li>nginx читает site.conf и отправляет запрос на app:8000 по сети Compose.</li>
        <li>Python хранит страницу в томе site-data, смонтированном в /srv.</li>
      </ul>
    </figure>
  )
}
