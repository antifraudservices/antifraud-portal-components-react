import {useId} from 'react'

export type AgreementReviewSummary = Readonly<{
  manifestVersion: string
  documentContentId: string
  signing: 'ordered' | 'independent'
  walletAvailable: boolean
  originalHref: string
}>

export type AgreementApprovalProgress = Readonly<{
  status: 'awaiting-signatures' | 'complete'
  signedCount: number
  requiredCount: number
}>

export type AgreementInvitationItem = Readonly<{
  agreementReference: string
  manifestVersion: string
  status: 'ready' | 'waiting' | 'signed' | 'complete'
  canExportOffline?: true
  canExportProofAnnex?: true
}>

type AgreementInbox = Readonly<{
  entries?: readonly AgreementInvitationItem[]
  nextCursor?: string
  onReload: () => void
  onMore: () => void
  onOpen: (version: string) => void
  canPublishInvitations?: true
  onPublish?: (version: string) => void
  publishedVersion?: string
  offlineHref?: (version: string, format?: 'proof-annex', paper?: 'letter') => string
}>

const invitationStatus = {
  ready: 'Ready to sign.',
  waiting: 'Waiting for an earlier signature.',
  signed: 'You have signed. Other signatures are pending.',
  complete: 'Agreement fully signed.',
}

type AgreementApprovalPanelProps = Readonly<{
  version: string
  onVersionChange: (version: string) => void
  onReview: () => void
  onApprove: () => void
  onConfirmed: (confirmed: boolean) => void
  confirmed: boolean
  review?: AgreementReviewSummary
  receipt?: AgreementApprovalProgress
  busy?: boolean
  error?: string
  inbox?: AgreementInbox
}>

export function AgreementApprovalPanel({
  version, onVersionChange, onReview, onApprove, onConfirmed, confirmed, review, receipt, busy, error, inbox,
}: AgreementApprovalPanelProps) {
  const id = useId()
  return <section aria-labelledby={id + '-title'}>
    <h2 id={id + '-title'}>Agreement approval</h2>
    {inbox && <section aria-labelledby={id + '-inbox'}>
      <h3 id={id + '-inbox'}>My agreements</h3>
      <button type="button" onClick={inbox.onReload} disabled={busy}>Find my agreements</button>
      {inbox.entries && (inbox.entries.length ? <ul>
        {inbox.entries.map(item => {
          const offline = item.status === 'complete' && item.canExportOffline
            ? inbox.offlineHref?.(item.manifestVersion) : undefined
          const annex = offline && item.canExportProofAnnex ? inbox.offlineHref?.(item.manifestVersion, 'proof-annex') : undefined
          const letterHref = annex && annex !== offline
            ? inbox.offlineHref?.(item.manifestVersion, 'proof-annex', 'letter') : undefined
          const letterAnnex = letterHref !== offline && letterHref !== annex ? letterHref : undefined
          return <li key={item.manifestVersion}>
            <strong>{item.agreementReference}</strong>
            <p>{invitationStatus[item.status]}</p>
            {offline && <p><a href={offline} download>Download signed agreement for offline verification</a></p>}
            {annex && annex !== offline && <p><a href={annex} download>
              {letterAnnex ? 'Download printable signature annex (A4 PDF)' : 'Download printable signature annex (PDF)'}
            </a></p>}
            {letterAnnex && <p><a href={letterAnnex} download>Download printable signature annex (US Letter PDF)</a></p>}
            {item.status === 'ready' && <button type="button" onClick={() => inbox.onOpen(item.manifestVersion)}
              disabled={busy}>Review {item.agreementReference}</button>}
          </li>
        })}
      </ul> : <p>No agreements found on this page.</p>)}
      {inbox.nextCursor && <button type="button" onClick={inbox.onMore} disabled={busy}>Load more agreements</button>}
    </section>}
    <form onSubmit={event => {event.preventDefault(); onReview()}}>
      <label htmlFor={id + '-version'}>Agreement version</label>
      <input id={id + '-version'} value={version} onChange={event => onVersionChange(event.target.value)}
        disabled={busy} required maxLength={80} autoComplete="off" />
      <button type="submit" disabled={busy || !version.trim()}>Review agreement</button>
      {inbox?.canPublishInvitations && inbox.onPublish && <button type="button"
        disabled={busy || !version.trim()} onClick={() => inbox.onPublish?.(version.trim())}>Send signing invitations</button>}
    </form>
    {busy && <p role="status">Checking the agreement…</p>}
    {inbox?.publishedVersion && inbox.publishedVersion === version.trim()
      && <p role="status">Signing invitations published.</p>}
    {error && <p role="alert">{error}</p>}
    {review && <>
      <p>{review.signing === 'ordered' ? 'The parties sign in order.' : 'The parties can sign independently.'}</p>
      <a href={review.originalHref} download>Download exact original</a>
      <p>Original reference <code>{review.documentContentId}</code></p>
      {receipt ? <div role="status">
        <p>{receipt.status === 'complete' ? 'Agreement fully signed.' : 'Approval recorded. Other signatures are pending.'}</p>
        <p>{receipt.signedCount} of {receipt.requiredCount} signatures recorded.</p>
      </div> : <>
        {!review.walletAvailable && <p role="status">An enrolled signing wallet is required.</p>}
        <label><input type="checkbox" checked={confirmed} onChange={event => onConfirmed(event.target.checked)}
          disabled={busy || !review.walletAvailable} />I reviewed this version and approve signing it.</label>
        <button type="button" disabled={busy || !confirmed || !review.walletAvailable} onClick={onApprove}>Approve with wallet</button>
      </>}
    </>}
  </section>
}
