import {useId, useState} from 'react'
import {ReviewedDocumentApproval} from './reviewed-document-approval.js'

type Original = Readonly<{contentId: string; role: string; documentReference: string; href: string}>
type Review = Readonly<{
  requestId: string
  invoiceReference: string
  issuerReference: string
  manifestVersion: string
  reviewBinding: string
  walletAvailable: boolean
  originals: readonly Original[]
}>
type RequestSummary = Pick<Review, 'requestId' | 'invoiceReference' | 'manifestVersion'> & Readonly<{expiresAt: number}>
type RequestPage = Readonly<{entries: readonly RequestSummary[]; nextCursor?: string}>
type Actions = Readonly<{
  stage?: (invoiceReference: string) => Promise<RequestSummary>
  list?: (after?: string) => Promise<RequestPage>
  load(requestId: string): Promise<Review>
  approve(command: Pick<Review, 'requestId' | 'reviewBinding'>): Promise<Readonly<{status: 'registered'; manifestVersion: string}>>
}>

const originalLabel: Readonly<Record<string, string>> = {
  'invoice-pdf': 'Invoice PDF',
  'invoice-ubl': 'Invoice XML',
  'receipt': 'Delivery receipt',
  'despatch': 'Dispatch record',
  'service-acceptance': 'Service acceptance',
}

export function InvoiceIssuancePanel({actions}: Readonly<{actions: Actions}>) {
  const heading = useId()
  const [request, setRequest] = useState('')
  const [reference, setReference] = useState('')
  const [staged, setStaged] = useState<RequestSummary>()
  const [page, setPage] = useState<RequestPage>()
  const [review, setReview] = useState<Review>()
  const [confirmed, setConfirmed] = useState(false)
  const [registered, setRegistered] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function resetReview() {
    setReview(undefined)
    setConfirmed(false)
    setRegistered(false)
    setError('')
  }

  async function open(id = request.trim(), version?: string) {
    if (busy || !id) return
    resetReview()
    setRequest(id)
    setBusy(true)
    try {
      const draft = await actions.load(id)
      if (draft.requestId !== id || (version !== undefined && draft.manifestVersion !== version)) throw new Error('Unexpected invoice.')
      setReview(draft)
    } catch {
      setError('This invoice signing request could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  async function stage() {
    if (busy || !actions.stage || !reference.trim()) return
    resetReview()
    setStaged(undefined)
    setBusy(true)
    try {
      const entry = await actions.stage(reference.trim())
      setStaged(entry)
      setRequest(entry.requestId)
    } catch {
      setError('A signing request could not be created for this invoice.')
    } finally {
      setBusy(false)
    }
  }

  async function list(after?: string) {
    if (busy || !actions.list) return
    setError('')
    if (!after) setPage(undefined)
    setBusy(true)
    try {
      const next = await actions.list(after)
      setPage(previous => !after || !previous ? next : {...next, entries: [
        ...new Map([...previous.entries, ...next.entries].map(entry => [entry.requestId, entry])).values(),
      ]})
    } catch {
      setError('Your invoice signing requests could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  async function approve() {
    if (!review?.walletAvailable || !confirmed || registered || busy) return
    setBusy(true)
    setError('')
    try {
      const receipt = await actions.approve({requestId: review.requestId, reviewBinding: review.reviewBinding})
      if (receipt.status !== 'registered' || receipt.manifestVersion !== review.manifestVersion) {
        throw new Error('Unexpected invoice signature receipt.')
      }
      setRegistered(true)
    } catch {
      resetReview()
      setError('Review the current invoice again before signing.')
    } finally {
      setBusy(false)
    }
  }

  return <section aria-labelledby={heading} aria-busy={busy}>
    <h2 id={heading}>Sign a supplier invoice</h2>
    {actions.stage && <form onSubmit={event => {event.preventDefault(); void stage()}}>
      <label>Approved invoice reference
        <input value={reference} maxLength={128} disabled={busy} onChange={event => {
          setReference(event.target.value)
          setStaged(undefined)
        }} />
      </label>
      <button type="submit" disabled={busy || !reference.trim()}>Create signing request</button>
      {staged && <p role="status">Signing request created for {staged.invoiceReference}.</p>}
    </form>}
    {actions.list && <div>
      <button type="button" disabled={busy} onClick={() => void list()}>Find my invoice signing requests</button>
      {page && (page.entries.length ? <ul>{page.entries.map(entry => <li key={entry.requestId}>
        <button type="button" disabled={busy} onClick={() => void open(entry.requestId, entry.manifestVersion)}>
          Review {entry.invoiceReference}
        </button>
      </li>)}</ul> : <p>No invoice signing requests on this page.</p>)}
      {page?.nextCursor && <button type="button" disabled={busy} onClick={() => void list(page.nextCursor)}>Load more invoice requests</button>}
    </div>}
    <form onSubmit={event => {event.preventDefault(); void open()}}>
      <label>Invoice signing request reference
        <input value={request} maxLength={128} disabled={busy} onChange={event => {
          setRequest(event.target.value)
          resetReview()
        }} />
      </label>
      <button type="submit" disabled={busy || !request.trim()}>Open invoice for review</button>
    </form>
    {review && <>
      <dl>
        <dt>Invoice</dt><dd>{review.invoiceReference}</dd>
        <dt>Supplier</dt><dd>{review.issuerReference}</dd>
        <dt>Document version</dt><dd><code>{review.manifestVersion}</code></dd>
      </dl>
      <ul>
        {review.originals.map(original => <li key={original.contentId}>
          <a href={original.href} download>{originalLabel[original.role] ?? 'Supporting original'}: {original.documentReference}</a>
        </li>)}
      </ul>
      <ReviewedDocumentApproval busy={busy} confirmed={confirmed} registered={registered} walletAvailable={review.walletAvailable}
        confirmationText="I reviewed the originals and approve this invoice version." signText="Sign as supplier"
        onConfirmed={setConfirmed} onSign={() => void approve()} />
    </>}
    {registered && <p role="status">Supplier invoice signature registered.</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
