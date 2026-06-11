import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion } from '../hooks/useLenis'

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;
  varying float vNoise;
  varying float vSwell;
  varying vec3 vNormal2;

  // simplex-ish 3D noise (gradient noise via hash)
  vec3 hash3(vec3 p) {
    p = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
    );
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(dot(hash3(i + vec3(0,0,0)), f - vec3(0,0,0)),
              dot(hash3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
          mix(dot(hash3(i + vec3(0,1,0)), f - vec3(0,1,0)),
              dot(hash3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
      mix(mix(dot(hash3(i + vec3(0,0,1)), f - vec3(0,0,1)),
              dot(hash3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
          mix(dot(hash3(i + vec3(0,1,1)), f - vec3(0,1,1)),
              dot(hash3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y),
      u.z
    );
  }

  void main() {
    float n = noise(normal * 1.6 + vec3(uTime * 0.18, uTime * 0.12, uTime * 0.15));
    n += 0.45 * noise(normal * 3.4 - vec3(uTime * 0.1));
    vNoise = n;
    vNormal2 = normalize(normalMatrix * normal);
    // the surface swells toward the cursor and remembers how much (for glow)
    vec3 mouseDir = normalize(vec3(uMouse.x, uMouse.y, 0.7));
    float facing = pow(max(dot(normalize(position), mouseDir), 0.0), 2.0);
    vSwell = facing * min(length(uMouse), 1.0);
    vec3 displaced = position + normal * (n * 0.55 + vSwell * 0.85);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uCoral;
  uniform vec3 uPeach;
  uniform vec3 uDeep;
  varying float vNoise;
  varying float vSwell;
  varying vec3 vNormal2;

  void main() {
    float fresnel = pow(1.0 - abs(dot(vNormal2, vec3(0.0, 0.0, 1.0))), 2.0);
    vec3 base = mix(uDeep, uCoral, smoothstep(-0.6, 0.7, vNoise));
    vec3 color = mix(base, uPeach, fresnel * 0.9);
    // the bulge facing the cursor heats up and glows
    color = mix(color, uPeach * 1.25, vSwell * 0.75);
    float alpha = 0.55 + fresnel * 0.45 + vSwell * 0.25;
    gl_FragColor = vec4(color, alpha);
  }
`

/**
 * Slow-morphing coral noise orb rendered behind the hero.
 * Pauses offscreen; renders a single static frame under reduced motion.
 */
export default function HeroOrb() {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, mount.clientWidth / mount.clientHeight, 0.1, 50)
    camera.position.z = 7

    const uniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uCoral: { value: new THREE.Color('#d97757') },
      uPeach: { value: new THREE.Color('#e8a87c') },
      uDeep: { value: new THREE.Color('#3a1d14') },
    }

    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.3, 48),
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )

    // wireframe shell for structure
    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.1, 2),
      new THREE.MeshBasicMaterial({
        color: '#d97757',
        wireframe: true,
        transparent: true,
        opacity: 0.05,
      }),
    )

    const group = new THREE.Group()
    group.add(orb, shell)
    scene.add(group)

    // compile shaders up-front so the first visible frame doesn't stall
    renderer.compile(scene, camera)

    // fade the canvas in instead of popping
    renderer.domElement.style.opacity = '0'
    renderer.domElement.style.transition = 'opacity 0.5s ease-out'

    const reduced = prefersReducedMotion()
    const mouse = { x: 0, y: 0 }
    const onMouse = (e: MouseEvent) => {
      mouse.x = (e.clientX / window.innerWidth - 0.5) * 2
      mouse.y = (e.clientY / window.innerHeight - 0.5) * 2
    }
    if (!reduced) window.addEventListener('mousemove', onMouse)

    let visible = true
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
    })
    io.observe(mount)

    // grow-in entrance: small → full size, fast ease-out, no overshoot
    const INTRO_SECONDS = 1.0
    let introDone = false

    const clock = new THREE.Clock()
    let raf = 0
    const render = () => {
      raf = requestAnimationFrame(render)
      if (!visible) return
      const t = clock.getElapsedTime()
      uniforms.uTime.value = t

      if (!introDone) {
        const k = Math.min(1, t / INTRO_SECONDS)
        const eased = 1 - Math.pow(1 - k, 4)
        group.scale.setScalar(0.25 + 0.75 * eased)
        if (k >= 1) introDone = true
      }

      orb.rotation.y += 0.0016
      orb.rotation.x += 0.0007
      shell.rotation.y -= 0.0009
      // mouse interaction: surface swell + parallax + slight tilt
      uniforms.uMouse.value.x += (mouse.x - uniforms.uMouse.value.x) * 0.09
      uniforms.uMouse.value.y += (-mouse.y - uniforms.uMouse.value.y) * 0.09
      orb.rotation.x += (mouse.y * 0.12 - orb.rotation.x) * 0.015
      camera.position.x += (mouse.x * 0.75 - camera.position.x) * 0.035
      camera.position.y += (-mouse.y * 0.35 - camera.position.y) * 0.035
      camera.lookAt(0, 0, 0)
      renderer.render(scene, camera)
    }

    if (reduced) {
      renderer.render(scene, camera)
      renderer.domElement.style.opacity = '1'
    } else {
      group.scale.setScalar(0.25)
      render()
      requestAnimationFrame(() => {
        renderer.domElement.style.opacity = '1'
      })
    }

    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(mount.clientWidth, mount.clientHeight)
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('mousemove', onMouse)
      io.disconnect()
      orb.geometry.dispose()
      ;(orb.material as THREE.Material).dispose()
      shell.geometry.dispose()
      ;(shell.material as THREE.Material).dispose()
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [])

  return <div ref={mountRef} aria-hidden className="absolute inset-0" />
}
