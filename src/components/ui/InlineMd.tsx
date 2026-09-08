import { Link } from 'react-router-dom'

/**
 * Renders the light markdown the content pipeline allows inside a sentence:
 * `**bold**`, `` `code` `` and `[words](destination)`. Nothing else — this is
 * not a markdown renderer, and the field help promises editors exactly these.
 *
 * A destination that starts with `/` is a page on this site and navigates
 * without a reload; anything else opens in a new tab.
 */
const TOKEN = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/

const linkClass = 'text-coral underline decoration-coral/40 underline-offset-4 transition-colors hover:text-ink hover:decoration-coral'

export default function InlineMd({ text }: { text: string }) {
  const parts = text.split(TOKEN)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code key={i} className="rounded bg-tint-2 px-1.5 py-0.5 font-mono text-xs text-code">
              {part.slice(1, -1)}
            </code>
          )
        }
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="text-ink">
              {part.slice(2, -2)}
            </strong>
          )
        }
        const link = part.match(LINK)
        if (link) {
          const [, label, href] = link
          if (href.startsWith('/')) {
            return (
              <Link key={i} to={href} className={linkClass}>
                {label}
              </Link>
            )
          }
          return (
            <a key={i} href={href} target="_blank" rel="noreferrer" className={linkClass}>
              {label}
            </a>
          )
        }
        return part
      })}
    </>
  )
}
