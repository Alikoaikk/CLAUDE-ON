import { useState } from 'react'
import { motion } from 'motion/react'
import { Check, Copy } from 'lucide-react'

interface CodeBlockProps {
  code: string
  lang?: string
}

/** Terminal-styled code block with mac dots and copy-to-clipboard. */
export default function CodeBlock({ code, lang = 'bash' }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-[var(--color-code-bg)]">
      <div className="flex items-center gap-1.5 border-b border-line px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-3 font-mono text-[10px] tracking-widest text-faint uppercase">{lang}</span>
        <motion.button
          type="button"
          onClick={copy}
          whileTap={{ scale: 0.85 }}
          aria-label="Copy command"
          className="ml-auto rounded-md p-1.5 text-faint transition-colors hover:bg-tint-2 hover:text-coral"
        >
          {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
        </motion.button>
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-sm leading-relaxed text-code">
        <span className="select-none text-faint">$ </span>
        {code}
      </pre>
    </div>
  )
}
