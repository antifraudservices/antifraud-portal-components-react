import {useId, useState} from 'react'
import {ReviewedDocumentApproval} from './reviewed-document-approval.js'

export type FulfillmentReviewSummary = Readonly<{
  requestId: string
  contentId: string
  documentReference: string
  role: 'receipt' | 'service-acceptance'
  supplierReference: string
  receiverReference: string
  reviewBinding: string
  walletAvailable: boolean
  originalHref: string
}>

type RequestSummary = Readonly<{
  requestId: string
  documentReference: string
  role: 'receipt' | 'service-acceptance'
  expiresAt: number
}>
type InboxPage = Readonly<{entries: readonly RequestSummary[]; nextCursor?: string}>

type Actions = Readonly<{
  issue?: (orderReference: string) => Promise<RequestSummary>
  list?: (after?: string) => Promise<InboxPage>
  load(requestId: string): Promise<FulfillmentReviewSummary>
  approve(command: Pick<FulfillmentReviewSummary, 'requestId' | 'reviewBinding'>): Promise<
    Readonly<Pick<FulfillmentReviewSummary, 'contentId' | 'documentReference'> & {status: 'registered'}>>
}>

export function FulfillmentApprovalPanel({actions}: Readonly<{actions: Actions}>) {
  const title = useId()
  const [reference, setReference] = useState('')
  const [order, setOrder] = useState('')
  const [issued, setIssued] = useState<RequestSummary>()
  const [inbox, setInbox] = useState<InboxPage>()
  const [review, setReview] = useState<FulfillmentReviewSummary>()
  const [confirmed, setConfirmed] = useState(false)
  const [registered, setRegistered] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function reset() {
    setReview(undefined)
    setConfirmed(false)
    setRegistered(false)
    setError('')
  }

  async function open(selected = reference) {
    if (busy) return
    reset()
    setBusy(true)
    try {
      const id = selected.trim()
      setReference(id)
      const draft = await actions.load(id)
      if (draft.requestId !== id) throw new Error('Unexpected review.')
      setReview(draft)
    } catch {
      setError('This acceptance request could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  async function approve() {
    if (!review?.walletAvailable || !confirmed || busy || registered) return
    setError('')
    setBusy(true)
    try {
      const result = await actions.approve({requestId: review.requestId, reviewBinding: review.reviewBinding})
      if (result.status !== 'registered' || result.contentId !== review.contentId || result.documentReference !== review.documentReference) {
        throw new Error('Unexpected acceptance receipt.')
      }
      setRegistered(true)
    } catch {
      setConfirmed(false)
      setError('The approval could not be confirmed. Open the current request and review it again.')
    } finally {
      setBusy(false)
    }
  }

  async function issue() {
    if (!actions.issue || busy) return
    setIssued(undefined)
    setError('')
    setBusy(true)
    try {
      setIssued(await actions.issue(order.trim()))
    } catch {
      setError('Acceptance could not be requested for this order.')
    } finally {
      setBusy(false)
    }
  }

  async function loadInbox(after?: string) {
    if (!actions.list || busy) return
    setError('')
    if (!after) setInbox(undefined)
    setBusy(true)
    try {
      const page = await actions.list(after)
      setInbox(previous => !after || !previous ? page : {...page, entries: [
        ...new Map([...previous.entries, ...page.entries].map(entry => [entry.requestId, entry])).values(),
      ]})
    } catch {
      setError('Your acceptance requests could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  return <section aria-labelledby={title} aria-busy={busy}>
    <h2 id={title}>Confirm a delivery or service</h2>
    {actions.issue && <div>
      <label>Order reference
        <input value={order} maxLength={128} disabled={busy} onChange={event => {
          setOrder(event.target.value)
          setIssued(undefined)
        }} />
      </label>
      <button type="button" disabled={busy || !order.trim()} onClick={() => void issue()}>Request recipient acceptance</button>
      {issued && <p role="status">Acceptance requested for {issued.documentReference}.</p>}
    </div>}
    {actions.list && <div>
      <button type="button" disabled={busy} onClick={() => void loadInbox()}>Find my acceptance requests</button>
      {inbox && (inbox.entries.length ? <ul>{inbox.entries.map(entry => <li key={entry.requestId}>
        <button type="button" disabled={busy} onClick={() => void open(entry.requestId)}>Review {entry.documentReference}</button>
      </li>)}</ul> : <p>No acceptance requests on this page.</p>)}
      {inbox?.nextCursor && <button type="button" disabled={busy} onClick={() => void loadInbox(inbox.nextCursor)}>
        Load more acceptance requests
      </button>}
    </div>}
    <label>Fulfillment request reference
      <input value={reference} disabled={busy} maxLength={128} onChange={event => {
        setReference(event.target.value)
        reset()
      }} />
    </label>
    <button type="button" disabled={!reference.trim() || busy} onClick={() => void open()}>Open acceptance request</button>
    {review && <>
      <p>{review.documentReference}</p>
      <p>Supplier: {review.supplierReference}</p>
      <p>Recipient: {review.receiverReference}</p>
      <a href={review.originalHref} download>{review.role === 'receipt' ? 'Download receipt original' : 'Download service original'}</a>
      <ReviewedDocumentApproval busy={busy} confirmed={confirmed} registered={registered} walletAvailable={review.walletAvailable}
        confirmationText="I reviewed the original and accept it." signText="Sign recipient acceptance"
        onConfirmed={setConfirmed} onSign={() => void approve()} />
    </>}
    {registered && <p role="status">Recipient acceptance registered.</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
