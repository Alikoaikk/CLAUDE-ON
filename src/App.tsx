import { useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLenis, getLenis } from './hooks/useLenis'
import Home from './pages/Home'
import ClaudeCodePage from './pages/ClaudeCodePage'
import InstallationPage from './pages/InstallationPage'
import ClaudeDesignPage from './pages/ClaudeDesignPage'
import BlankPage from './pages/BlankPage'
import DynamicPage from './pages/DynamicPage'
import { blankPages } from './data/subpages'

/**
 * Scroll handling per route change:
 * - going deeper (hub → sub-page) starts at the top;
 * - coming back to a parent (sub-page → hub) restores where you left it,
 *   e.g. returning from Claude Code lands back on "What we should know".
 */
function ScrollReset() {
  const { pathname } = useLocation()
  const positions = useRef(new Map<string, number>())
  const prevPath = useRef<string | null>(null)

  // continuously remember the scroll position of the page being viewed
  useEffect(() => {
    // the browser's own restoration would re-scroll sub-pages on back/forward;
    // we decide ourselves (top when entering, restore only child → parent).
    // Must go through ScrollTrigger — it re-applies its own remembered value
    // on every refresh(), which would undo a plain assignment.
    ScrollTrigger.clearScrollMemory('manual')
    const remember = () => positions.current.set(window.location.pathname, window.scrollY)
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [])

  useEffect(() => {
    const cameFromChild =
      prevPath.current !== null &&
      prevPath.current !== pathname &&
      prevPath.current.startsWith(pathname === '/' ? '/' : `${pathname}/`)

    const target = cameFromChild ? (positions.current.get(pathname) ?? 0) : 0
    const lenis = getLenis()
    if (lenis) {
      // re-measure first — Lenis clamps scrollTo against the previous page's height
      lenis.resize()
      lenis.scrollTo(target, { immediate: true })
    } else {
      window.scrollTo(0, target)
    }
    prevPath.current = pathname
    ScrollTrigger.refresh()
  }, [pathname])

  return null
}

export default function App() {
  useLenis()

  return (
    <BrowserRouter>
      <ScrollReset />
      <div className="grain relative">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/claude-code" element={<ClaudeCodePage />} />
          <Route path="/claude-code/installation-init" element={<InstallationPage />} />
          <Route path="/claude-design" element={<ClaudeDesignPage />} />
          {blankPages.map((page) => (
            <Route
              key={page.slug}
              path={page.parent === 'claude-code' ? `/claude-code/${page.slug}` : `/${page.slug}`}
              element={<BlankPage page={page} />}
            />
          ))}
          {/* any page synced from the "what you need" database */}
          <Route path="/:slug" element={<DynamicPage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}
