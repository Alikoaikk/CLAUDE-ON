import { useState } from 'react'
import { motion } from 'motion/react'
import { Check, Copy } from 'lucide-react'

interface CodeBlockProps {
  code: string
  lang?: string
}

/** The languages that are a shell: their lines get a prompt, one per command. */
const SHELLS = new Set(['bash', 'sh', 'shell', 'zsh', 'terminal', 'console', 'powershell', 'ps1', 'cmd'])

/**
 * Terminal-styled code block with mac dots and copy-to-clipboard.
 *
 * A prompt is drawn only for shell languages — a `CLAUDE.md` or a `settings.json`
 * sample is a file, not a command — and on every non-blank line that is not a
 * comment, so a three-command block reads as three commands rather than one
 * prompt followed by two orphans. The prompt is unselectable and never copied.
 */
export default function CodeBlock({ code, lang = 'bash' }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)
  const shell = SHELLS.has(lang.toLowerCase())
  const lines = code.split('\n')

  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--color-code-line)] bg-[var(--color-code-bg)] shadow-[var(--shadow-float)]">
      <div className="flex items-center gap-1.5 border-b border-[var(--color-code-line)] bg-[var(--color-code-header)] px-4 py-2.5">
        {/* macOS window-chrome colours, quoted deliberately: they are a
            reference to a real object, not theme paint, so they stay literal
            and do not follow the palette. The panel around them is tokens. */}
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-3 font-mono text-[10px] tracking-widest text-[var(--color-code-fg)]/60 uppercase">
          {lang}
        </span>
        <motion.button
          type="button"
          onClick={copy}
          whileTap={{ scale: 0.85 }}
          aria-label="Copy command"
          className="ml-auto rounded-md p-1.5 text-[var(--color-code-fg)]/60 transition-colors hover:bg-white/10 hover:text-coral"
        >
          {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
        </motion.button>
      </div>
      <pre className="code-scroll overflow-x-auto px-4 py-3.5 font-mono text-sm leading-relaxed text-[var(--color-code-fg)]">
        {shell
          ? lines.map((line, i) => {
              const prompt = line.trim() !== '' && !line.trimStart().startsWith('#')
              return (
                <span key={i} className="block">
                  {prompt && <span className="select-none text-[var(--color-code-fg)]/40">$ </span>}
                  {line || ' '}
                </span>
              )
            })
          : code}
      </pre>
    </div>
  )
}
