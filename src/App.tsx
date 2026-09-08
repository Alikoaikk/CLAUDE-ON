import { useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLenis, getLenis } from './hooks/useLenis'
import { ProgressProvider } from './context/ProgressProvider'
import { ThemeProvider } from './context/ThemeProvider'
import Home from './pages/Home'
import SitePage from './pages/SitePage'
import ModelDetailPage from './pages/ModelDetailPage'
import LoginPage from './pages/LoginPage'
import ProfilePage from './pages/ProfilePage'
import PreviewPage from './pages/PreviewPage'
import NotFoundPage from './pages/NotFoundPage'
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

/**
 * Smooth scrolling belongs to the site, not to the editor.
 *
 * Lenis drives the whole document, so inside /admin — a shell built out of its
 * own scrolling panes — a wheel over a pane would move the page behind it. And
 * /preview is a document per live preview, each of which would otherwise boot
 * its own rAF loop. Both scroll natively.
 */
function SmoothScroll() {
  const { pathname } = useLocation()
  useLenis(!pathname.startsWith('/admin') && !pathname.startsWith('/preview'))
  return null
}

export default function App() {
  return (
    <ThemeProvider>
      <ProgressProvider>
        <BrowserRouter>
          <SmoothScroll />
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
                    {/* The per-model detail pages: three long profiles with no
                        block of their own. Three segments, so they sit above the
                        CMS's two-segment route rather than competing with it —
                        a `model_matrix` row links here through its `href`. */}
                    <Route path="/claude-code/models/:model" element={<ModelDetailPage />} />
                    {/* Any page the CMS owns, at one or two segments — which is
                        now everything with words on it: the front page, the
                        Claude Code hub and its whole course, Claude Design, and
                        anything an editor makes next. Both addresses go through
                        SitePage, which serves a page only at the address it
                        actually claims; unknown slugs fall through to the retired
                        Notion mirror, and then to the not-found page. The
                        two-segment route sits after every bespoke one, so it
                        never shadows them. */}
                    <Route path="/:slug" element={<SitePage />} />
                    <Route path="/:parent/:slug" element={<SitePage />} />
                    {/* Deeper than two segments, or nothing claims it: say so.
                        Rendering the front page here made every dead link look
                        like a working one, to a reader and to a crawler. */}
                    <Route path="*" element={<NotFoundPage />} />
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
