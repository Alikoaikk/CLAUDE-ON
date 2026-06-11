import { motion, AnimatePresence } from 'motion/react'
import { X } from 'lucide-react'

interface LightboxProps {
  src: string | null
  alt: string
  onClose: () => void
}

/** Fullscreen image viewer with blur backdrop. */
export default function Lightbox({ src, alt, onClose }: LightboxProps) {
  return (
    <AnimatePresence>
      {src && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-6 backdrop-blur-md"
        >
          <motion.img
            src={src}
            alt={alt}
            initial={{ scale: 0.85, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 16 }}
            transition={{ type: 'spring', stiffness: 240, damping: 24 }}
            className="max-h-[85vh] max-w-[92vw] rounded-2xl border border-line shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image"
            className="glass absolute top-6 right-6 rounded-full p-3 text-ink transition-colors hover:text-coral"
          >
            <X size={20} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
