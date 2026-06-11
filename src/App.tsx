import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLenis, getLenis } from './hooks/useLenis'
import Home from './pages/Home'
import ClaudeCodePage from './pages/ClaudeCodePage'
import InstallationPage from './pages/InstallationPage'
import ClaudeDesignPage from './pages/ClaudeDesignPage'
import BlankPage from './pages/BlankPage'
import { blankPages } from './data/subpages'

/** Jump to the top instantly on every route change, then re-measure triggers. */
function ScrollReset() {
  const { pathname } = useLocation()
  useEffect(() => {
    const lenis = getLenis()
    if (lenis) {
      lenis.scrollTo(0, { immediate: true })
    } else {
      window.scrollTo(0, 0)
    }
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
          <Route path="*" element={<Home />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}
