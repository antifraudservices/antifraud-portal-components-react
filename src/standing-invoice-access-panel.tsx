import {useId, useState, type FormEvent} from 'react'

type Connection = Readonly<{reference: string; label: string}>
type Rule = Readonly<{id: string; issuerReference: string; recipientLabel: string; expiresAt: number}>

type Props = Readonly<{
  recipients: readonly Connection[]
  entries: readonly Rule[]
  busy?: boolean
  onAuthorize(command: Readonly<{recipientReference: string; durationHours: number}>): void
  onWithdraw(ruleId: string): void
}>

export function StandingInvoiceAccessPanel({recipients, entries, busy, onAuthorize, onWithdraw}: Props) {
  const field = useId()
  const [selected, setSelected] = useState('')
  const [durationHours, setDurationHours] = useState(24)
  const [confirmed, setConfirmed] = useState(false)
  const recipientReference = recipients.some(recipient => recipient.reference === selected) ? selected : recipients[0]?.reference

  function authorize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !confirmed || !recipientReference) return
    setConfirmed(false)
    onAuthorize({recipientReference, durationHours})
  }

  return <section aria-labelledby={field + '-title'} aria-busy={busy}>
    <h4 id={field + '-title'}>Future invoice access</h4>
    {recipientReference ? <form onSubmit={authorize}>
      <fieldset disabled={busy}>
        <label htmlFor={field + '-recipient'}>Future invoice accounting connection</label>{' '}
        <select id={field + '-recipient'} value={recipientReference} onChange={event => {
          setSelected(event.currentTarget.value)
          setConfirmed(false)
        }}>
          {recipients.map(recipient => <option key={recipient.reference} value={recipient.reference}>{recipient.label}</option>)}
        </select>{' '}
        <label htmlFor={field + '-duration'}>Future invoice access duration</label>{' '}
        <select id={field + '-duration'} value={durationHours} onChange={event => {
          setDurationHours(Number(event.currentTarget.value))
          setConfirmed(false)
        }}>
          <option value={1}>1 hour</option>
          <option value={24}>1 day</option>
          <option value={168}>7 days</option>
        </select>
        <p><label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.currentTarget.checked)} />{' '}
          Allow this connection to read only new verified invoices from this invoice's supplier until the permission expires.
        </label></p>
        <button type="submit" disabled={!confirmed}>Authorize future invoices</button>
      </fieldset>
    </form> : null}
    {entries.length ? <ul>
      {entries.map(entry => <li key={entry.id}>
        {entry.recipientLabel} · Supplier {entry.issuerReference} · Until{' '}
        <time dateTime={new Date(entry.expiresAt).toISOString()}>{new Date(entry.expiresAt).toLocaleString()}</time>{' '}
        <button type="button" disabled={busy} aria-label={`Withdraw future invoice access for ${entry.recipientLabel}`}
          onClick={() => onWithdraw(entry.id)}>Withdraw future invoice access</button>
      </li>)}
    </ul> : <p>No active future invoice permissions.</p>}
  </section>
}

export type StandingInvoiceRules = Pick<Props, 'recipients' | 'entries'>
export type StandingInvoiceIntent = Readonly<{action: 'authorize'; recipientReference: string; durationHours: number}>
  | Readonly<{action: 'withdraw'; ruleId: string}>

export function StandingInvoiceAccessWorkspace({actions}: Readonly<{actions: {
  read(): Promise<StandingInvoiceRules>
  change(intent: StandingInvoiceIntent): Promise<void>
}}>) {
  const [rules, setRules] = useState<StandingInvoiceRules>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function manage(intent?: StandingInvoiceIntent) {
    if (busy) return
    setBusy(true)
    setMessage('')
    setError('')
    try {
      if (intent) {
        try {await actions.change(intent)} catch {
          setError('The future invoice permission change could not be confirmed.')
          return
        }
      }
      setRules(await actions.read())
      if (intent) setMessage(intent.action === 'authorize' ? 'Future invoices authorized.' : 'Future invoice access withdrawn.')
    } catch {
      setError('Current future invoice permissions could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    {!rules ? <button type="button" disabled={busy} onClick={() => void manage()}>Manage future invoice access</button> : null}
    {rules ? <StandingInvoiceAccessPanel {...rules} busy={busy}
      onAuthorize={command => void manage({action: 'authorize', ...command})}
      onWithdraw={ruleId => void manage({action: 'withdraw', ruleId})} /> : null}
    <p role="status">{message}</p>
    {error ? <p role="alert">{error}</p> : null}
  </>
}
