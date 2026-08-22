/**
 * The site-wide footer, read from the CMS's shared block.
 *
 * A thin wrapper so every layout (CMS pages and the art-directed sub-pages
 * alike) renders the same editable footer: change it once at /admin/footer and
 * it changes everywhere. Hidden, missing or invalid → no footer at all.
 */

import FooterSection from '@web/sections/Footer'
import { getFooter } from '../data/cms'

export default function Footer() {
  const footer = getFooter()
  if (!footer || footer.type !== 'footer') return null
  return <FooterSection {...footer.content} />
}
