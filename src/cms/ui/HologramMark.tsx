/**
 * The editor's mark — a compact, live version of the site's hero hologram.
 *
 * It reuses the hero orb's coral noise shader at a small size, so the CMS wears
 * the same signature as the site it edits. Kept self-contained: it imports no
 * site context, resolves its own reduced-motion path, and pauses whenever the
 * tab is hidden or the mark scrolls off screen, so a logo never costs a frame
 * it doesn't need.
 */

import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const vertexShader = /* glsl */ `
  uniform float uTime;
  varying float vNoise;
  varying vec3 vNormal2;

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
    float n = noise(normal * 1.6 + vec3(uTime * 0.22, uTime * 0.15, uTime * 0.18));
    n += 0.45 * noise(normal * 3.4 - vec3(uTime * 0.12));
    vNoise = n;
    vNormal2 = normalize(normalMatrix * normal);
    vec3 displaced = position + normal * n * 0.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uCoral;
  uniform vec3 uPeach;
  uniform vec3 uDeep;
  uniform float uAlphaScale;
  varying float vNoise;
  varying vec3 vNormal2;

  void main() {
    float fresnel = pow(1.0 - abs(dot(vNormal2, vec3(0.0, 0.0, 1.0))), 2.0);
    vec3 base = mix(uDeep, uCoral, smoothstep(-0.6, 0.7, vNoise));
    vec3 color = mix(base, uPeach, fresnel * 0.9);
    float alpha = clamp((0.6 + fresnel * 0.4) * uAlphaScale, 0.0, 1.0);
    gl_FragColor = vec4(color, alpha);
  }
`

const reduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function HologramMark({
  size = 32,
  theme = 'dark',
  spin = 1,
}: {
  size?: number
  theme?: 'light' | 'dark'
  /** rotation multiplier — 0 stops the spin without stopping the morph */
  spin?: number
}) {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    // Additive blending glows on the dark cockpit; on the light workbench it
    // washes out, so switch to normal blending with deeper, opaque colours so
    // the mark reads as a solid coral sphere either way.
    const light = theme === 'light'

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(size, size)
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50)
    camera.position.z = 7.5

    const uniforms = {
      uTime: { value: 0 },
      uCoral: { value: new THREE.Color(light ? '#c25a2d' : '#d97757') },
      uPeach: { value: new THREE.Color(light ? '#e8a87c' : '#f0b992') },
      uDeep: { value: new THREE.Color(light ? '#8f3d1c' : '#3a1d14') },
      uAlphaScale: { value: light ? 0.95 : 1.0 },
    }

    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.3, 24),
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )

    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.75, 2),
      new THREE.MeshBasicMaterial({
        color: '#d97757',
        wireframe: true,
        transparent: true,
        opacity: light ? 0.14 : 0.09,
      }),
    )

    const group = new THREE.Group()
    group.add(orb, shell)
    scene.add(group)
    renderer.compile(scene, camera)

    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = `${size}px`
    renderer.domElement.style.height = `${size}px`

    const draw = () => renderer.render(scene, camera)

    if (reduced()) {
      // a single, still frame — never a timer under reduced motion
      group.rotation.y = 0.6
      draw()
      return () => {
        orb.geometry.dispose()
        ;(orb.material as THREE.Material).dispose()
        shell.geometry.dispose()
        ;(shell.material as THREE.Material).dispose()
        renderer.dispose()
        if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement)
      }
    }

    // pause when the tab is hidden or the mark is scrolled out of view
    let onScreen = true
    let awake = !document.hidden
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting
    })
    io.observe(mount)
    const onVis = () => {
      awake = !document.hidden
      if (awake && onScreen && !raf) loop()
    }
    document.addEventListener('visibilitychange', onVis)

    const clock = new THREE.Clock()
    let raf = 0
    const loop = () => {
      if (!awake || !onScreen) {
        raf = 0
        return
      }
      raf = requestAnimationFrame(loop)
      uniforms.uTime.value = clock.getElapsedTime()
      orb.rotation.y += 0.004 * spin
      orb.rotation.x += 0.0016 * spin
      shell.rotation.y -= 0.0026 * spin
      draw()
    }
    loop()
    // resume when it scrolls back on screen
    const wake = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting
      if (onScreen && awake && !raf) {
        clock.getDelta()
        loop()
      }
    })
    wake.observe(mount)

    return () => {
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
      wake.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      orb.geometry.dispose()
      ;(orb.material as THREE.Material).dispose()
      shell.geometry.dispose()
      ;(shell.material as THREE.Material).dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement)
    }
  }, [theme, size, spin])

  return (
    <span
      ref={mountRef}
      aria-hidden
      className="block shrink-0"
      style={{ width: size, height: size }}
    />
  )
}
