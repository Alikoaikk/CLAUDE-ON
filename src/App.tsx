import { useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLenis, getLenis } from './hooks/useLenis'
import { ProgressProvider } from './context/ProgressProvider'
import { ThemeProvider } from './context/ThemeProvider'
import Home from './pages/Home'
import ClaudeCodePage from './pages/ClaudeCodePage'
import ClaudeDesignPage from './pages/ClaudeDesignPage'
import SitePage from './pages/SitePage'
import CodeSectionPage from './pages/CodeSectionPage'
import InitPage from './pages/InitPage'
import ModelDetailPage from './pages/ModelDetailPage'
import LoginPage from './pages/LoginPage'
import ProfilePage from './pages/ProfilePage'
import PreviewPage from './pages/PreviewPage'
import AdminLayout from '@cms/ui/AdminLayout'
import Dashboard from './pages/admin/Dashboard'
import BlocksLibrary from './pages/admin/BlocksLibrary'
import NewPage from './pages/admin/NewPage'
import PageEditor from './pages/admin/PageEditor'
import FooterEditor from './pages/admin/FooterEditor'
import SectionEditor from './pages/admin/SectionEditor'
import NavEditor from './pages/admin/NavEditor'
import ReviewScreen from './pages/admin/ReviewScreen'
import PeopleScreen from './pages/admin/PeopleScreen'
import ActivityScreen from './pages/admin/ActivityScreen'
import ProfileScreen from './pages/admin/ProfileScreen'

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
    <ThemeProvider>
      <ProgressProvider>
        <BrowserRouter>
          <ScrollReset />
          <Routes>
            {/* The editor: its own plain shell, outside the site's chrome and
                motion. The layout is the gate — every screen under it is behind
                the sign-in, including ones added later. */}
            <Route path="/admin" element={<AdminLayout><Dashboard /></AdminLayout>} />
            <Route path="/admin/blocks" element={<AdminLayout><BlocksLibrary /></AdminLayout>} />
            <Route path="/admin/new" element={<AdminLayout><NewPage /></AdminLayout>} />
            <Route path="/admin/nav" element={<AdminLayout><NavEditor /></AdminLayout>} />
            <Route path="/admin/footer" element={<AdminLayout><FooterEditor /></AdminLayout>} />
            <Route path="/admin/review" element={<AdminLayout><ReviewScreen /></AdminLayout>} />
            <Route path="/admin/people" element={<AdminLayout><PeopleScreen /></AdminLayout>} />
            <Route path="/admin/activity" element={<AdminLayout><ActivityScreen /></AdminLayout>} />
            <Route path="/admin/profile" element={<AdminLayout><ProfileScreen /></AdminLayout>} />
            <Route path="/admin/:slug" element={<AdminLayout><PageEditor /></AdminLayout>} />
            <Route
              path="/admin/:slug/:sectionId"
              element={<AdminLayout><SectionEditor /></AdminLayout>}
            />

            {/* The page inside every live-preview frame — bare, no site chrome. */}
            <Route path="/preview" element={<PreviewPage />} />

            <Route
              path="*"
              element={
                <div className="grain dotgrid relative">
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/claude-code" element={<ClaudeCodePage />} />
                    {/* curated "init" starter page (more specific than :slug) */}
                    <Route path="/claude-code/init" element={<InitPage />} />
                    {/* per-model detail pages (more specific than :slug) */}
                    <Route path="/claude-code/models/:model" element={<ModelDetailPage />} />
                    {/* every Claude Code curriculum section */}
                    <Route path="/claude-code/:slug" element={<CodeSectionPage />} />
                    <Route path="/claude-design" element={<ClaudeDesignPage />} />
                    {/* Any page the CMS owns, at one or two segments. Both go
                        through SitePage, which serves a page only at the address
                        it actually claims; unknown slugs fall through to the
                        retired Notion mirror, then home. The two-segment route
                        sits after every bespoke one, so it never shadows them. */}
                    <Route path="/:slug" element={<SitePage />} />
                    <Route path="/:parent/:slug" element={<SitePage />} />
                    <Route path="*" element={<Home />} />
                  </Routes>
                </div>
              }
            />
          </Routes>
        </BrowserRouter>
      </ProgressProvider>
    </ThemeProvider>
  )
}
