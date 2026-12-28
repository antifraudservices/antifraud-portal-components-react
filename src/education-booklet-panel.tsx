import {useId} from 'react'

export type EducationBookletListItem = Readonly<{
  credentialVersion: string
  qualificationReference: string
  type: string
  label?: string
}>

type EducationBookletPanelProps = Readonly<{
  items?: readonly EducationBookletListItem[]
  selected: readonly string[]
  hasMore?: boolean
  busy?: boolean
  message?: string
  error?: boolean
  onLoad: () => void
  onMore: () => void
  onToggle: (version: string, selected: boolean) => void
  onDownload: () => void
  onDownloadAnnex?: () => void
  onDownloadLetterAnnex?: () => void
}>

export function EducationBookletPanel({
  items, selected, hasMore, busy, message, error, onLoad, onMore, onToggle, onDownload, onDownloadAnnex, onDownloadLetterAnnex,
}: EducationBookletPanelProps) {
  const id = useId()
  return <section aria-labelledby={id}>
    <h2 id={id}>Education booklet</h2>
    <button type="button" onClick={onLoad} disabled={busy}>Find my credentials</button>
    {items && (items.length ? <>
      <fieldset disabled={busy}>
        <legend>Credentials to include</legend>
        <ul>
          {items.map(item => {
            const checked = selected.includes(item.credentialVersion)
            return <li key={item.credentialVersion}>
              <label>
                <input type="checkbox" checked={checked} disabled={!checked && selected.length >= 16}
                  onChange={event => onToggle(item.credentialVersion, event.target.checked)} />
                {item.label ?? item.qualificationReference}
              </label>
              <p>{item.type}</p>
            </li>
          })}
        </ul>
      </fieldset>
      <p role="status">{selected.length} selected</p>
    </> : <p>No credentials found on this page.</p>)}
    {hasMore && <button type="button" onClick={onMore} disabled={busy}>Load more credentials</button>}
    {items && <p>{onDownloadAnnex
      ? 'The booklet contains the original files. Keep it with the printable signature annex.'
      : 'Your download contains the original files for the credentials you select.'}</p>}
    <button type="button" onClick={onDownload} disabled={busy || selected.length === 0}>Download selected credentials</button>
    {onDownloadAnnex && <button type="button" onClick={onDownloadAnnex} disabled={busy || selected.length === 0}>
      {onDownloadLetterAnnex ? 'Download printable signature annex (A4 PDF)' : 'Download printable signature annex (PDF)'}
    </button>}
    {onDownloadAnnex && onDownloadLetterAnnex && <button type="button" onClick={onDownloadLetterAnnex}
      disabled={busy || selected.length === 0}>Download printable signature annex (US Letter PDF)</button>}
    {message && <p role={error ? 'alert' : 'status'}>{message}</p>}
  </section>
}
