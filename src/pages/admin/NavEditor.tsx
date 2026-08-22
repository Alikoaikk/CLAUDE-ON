/**
 * The site-wide menu. Stored apart from any page, so adding a second page
 * doesn't mean copying the menu into it and keeping two copies in step.
 */

import { getNav, saveNav, setNavVisible } from '@cms/api'
import SharedBlockEditor from './SharedBlockEditor'

export default function NavEditor() {
  return (
    <SharedBlockEditor
      type="nav"
      title="Site menu"
      lead={
        <>
          The bar at the top of <strong className="font-medium text-[var(--cms-ink)]">every</strong>{' '}
          page — changing it here changes it everywhere. There is no preview because the bar only
          makes sense floating over a page: open the site to see it.
        </>
      }
      notAppearing="The menu isn’t appearing — it needs at least one link with both words and a destination."
      load={getNav}
      save={saveNav}
      setVisible={setNavVisible}
    />
  )
}
