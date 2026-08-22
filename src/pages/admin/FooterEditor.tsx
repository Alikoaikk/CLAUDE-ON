/**
 * The site-wide footer. Stored apart from any page — the same wording (a
 * "last updated" stamp, legal links) would otherwise live in every page file
 * and a change would have to be made once per page.
 */

import { getFooter, saveFooter, setFooterVisible } from '@cms/api'
import SharedBlockEditor from './SharedBlockEditor'

export default function FooterEditor() {
  return (
    <SharedBlockEditor
      type="footer"
      title="Site footer"
      lead={
        <>
          The closing band at the bottom of{' '}
          <strong className="font-medium text-[var(--cms-ink)]">every</strong> page — changing it
          here changes it everywhere.
        </>
      }
      notAppearing="The footer isn’t appearing on the site."
      preview
      previewHeight={420}
      load={getFooter}
      save={saveFooter}
      setVisible={setFooterVisible}
    />
  )
}
