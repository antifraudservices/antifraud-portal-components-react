'use client'

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

export type SupportTicketStatus = 'open' | 'awaiting-reply' | 'resolved' | 'closed'

type SupportOption = Readonly<{ id: string; label: string }>

export type SupportTicket = Readonly<{
  id: string
  number: string
  subject: string
  status: SupportTicketStatus
  updatedAt: string
  organization?: SupportOption
  service?: SupportOption
  messages: readonly Readonly<{ id: string; sender: 'user' | 'support'; body: string; sentAt: string }>[]
}>

export type SupportReport = Readonly<{
  requestId: string
  subject: string
  description: string
  replyLanguage: string
  contactEmail?: string
  screenshot?: File
  organizationId?: string
  serviceId?: string
}>

export type SupportWorkspaceProps = Readonly<{
  locale: 'en' | 'es'
  tickets: readonly SupportTicket[]
  onCreate(report: SupportReport): Promise<Readonly<{ number: string }>>
  onReply(ticketId: string, body: string): Promise<void>
  requireContactEmail?: boolean
  services?: readonly SupportOption[]
  initialServiceId?: string
  reportingOrganizations?: readonly SupportOption[]
  organizationView?: Readonly<{ organizations: readonly SupportOption[]; tickets: readonly SupportTicket[] }>
  sharedView?: Readonly<{
    tickets: readonly Readonly<{ ticket: SupportTicket; following: boolean }>[]
    onFollow?(ticketId: string, following: boolean): Promise<void>
  }>
  languages?: readonly Readonly<{ code: string; label: string }>[]
}>

const defaultLanguages = [{ code: 'es', label: 'Español' }, { code: 'en', label: 'English' }]
const copy = {
  es: {
    title: 'Soporte', intro: 'Reporta un problema y consulta las respuestas de nuestro equipo.',
    tickets: 'Mis tickets', create: 'Nuevo ticket', all: 'Todos', active: 'Abiertos',
    waiting: 'Requieren tu respuesta', done: 'Finalizados', empty: 'No hay tickets en esta vista.',
    back: 'Volver a mis tickets', subject: 'Asunto', description: '¿Qué ocurrió?',
    language: 'Idioma de respuesta', contact: 'Correo de respuesta', screenshot: 'Captura de pantalla (opcional)',
    screenshotHint: 'PNG, JPEG o WebP, hasta 5 MB. Oculta los datos personales y los códigos de acceso.',
    screenshotError: 'Elige una imagen PNG, JPEG o WebP de hasta 5 MB.',
    preview: 'Vista previa de la captura', removeScreenshot: 'Quitar captura', send: 'Enviar ticket', sending: 'Enviando…',
    createError: 'No se pudo confirmar el envío. Inténtalo de nuevo.',
    created: 'Ticket recibido', reply: 'Tu respuesta', sendReply: 'Enviar respuesta',
    replyError: 'No se pudo enviar la respuesta. Inténtalo de nuevo.', replySent: 'Respuesta enviada.',
    shared: 'Casos compartidos', follow: 'Seguir caso', unfollow: 'Dejar de seguir',
    followError: 'No se pudo actualizar el seguimiento. Inténtalo de nuevo.',
    organizationTickets: 'Tickets de la organización', organization: 'Organización', service: 'Servicio API',
    allOrganizations: 'Todas las organizaciones', allServices: 'Todos los servicios', app: 'Aplicación',
    filterOrganization: 'Filtrar por organización', filterService: 'Filtrar por servicio', personal: 'Sin organización',
    user: 'Tú', team: 'Equipo de soporte', emptyThread: 'Todavía no hay mensajes en este ticket.',
    statuses: { open: 'Abierto', 'awaiting-reply': 'Esperando tu respuesta', resolved: 'Resuelto', closed: 'Cerrado' },
  },
  en: {
    title: 'Support', intro: 'Report a problem and see replies from our team.',
    tickets: 'My tickets', create: 'New ticket', all: 'All', active: 'Open',
    waiting: 'Needs your reply', done: 'Completed', empty: 'There are no tickets in this view.',
    back: 'Back to my tickets', subject: 'Subject', description: 'What happened?',
    language: 'Reply language', contact: 'Reply email', screenshot: 'Screenshot (optional)',
    screenshotHint: 'PNG, JPEG or WebP, up to 5 MB. Hide personal details and access codes.',
    screenshotError: 'Choose a PNG, JPEG or WebP image up to 5 MB.',
    preview: 'Screenshot preview', removeScreenshot: 'Remove screenshot', send: 'Submit ticket', sending: 'Sending…',
    createError: 'We could not confirm your submission. Try again.',
    created: 'Ticket received', reply: 'Your reply', sendReply: 'Send reply',
    replyError: 'We could not send your reply. Try again.', replySent: 'Reply sent.',
    shared: 'Shared cases', follow: 'Follow case', unfollow: 'Unfollow case',
    followError: 'We could not update your subscription. Try again.',
    organizationTickets: 'Organization tickets', organization: 'Organization', service: 'API service',
    allOrganizations: 'All organizations', allServices: 'All services', app: 'Application',
    filterOrganization: 'Filter by organization', filterService: 'Filter by service', personal: 'No organization',
    user: 'You', team: 'Support team', emptyThread: 'There are no messages in this ticket yet.',
    statuses: { open: 'Open', 'awaiting-reply': 'Waiting for your reply', resolved: 'Resolved', closed: 'Closed' },
  },
} as const

type SupportCopy = (typeof copy)[keyof typeof copy]
const isComplete = (ticket: SupportTicket) => ticket.status === 'resolved' || ticket.status === 'closed'
const screenshotTypes = ['image/png', 'image/jpeg', 'image/webp']
const maxScreenshotBytes = 5 * 1024 * 1024

export function SupportWorkspace({ locale, tickets, onCreate, onReply, requireContactEmail, languages = defaultLanguages, services = [], initialServiceId, reportingOrganizations = [], organizationView, sharedView }: SupportWorkspaceProps) {
  const text = copy[locale]
  const headingId = useId()
  const viewHeading = useRef<HTMLHeadingElement>(null)
  const lastView = useRef('list')
  const [view, setView] = useState('list')
  const [ticketId, setTicketId] = useState<string>()
  const [filter, setFilter] = useState('all')
  const [scope, setScope] = useState<'personal' | 'organization' | 'shared'>('personal')
  const [organizationFilter, setOrganizationFilter] = useState('')
  const [serviceFilter, setServiceFilter] = useState('')
  const [receipt, setReceipt] = useState<string>()
  const organizationAccess = scope === 'organization' ? organizationView : undefined
  const sharedAccess = scope === 'shared' ? sharedView : undefined
  const visibleTickets = scope === 'personal' ? tickets : organizationAccess?.tickets ?? sharedAccess?.tickets.map(item => item.ticket) ?? []
  const scopeLabel = scope === 'organization' ? text.organizationTickets : scope === 'shared' ? text.shared : text.tickets
  const filterServices = [...new Map(visibleTickets.flatMap(ticket => ticket.service ? [[ticket.service.id, ticket.service] as const] : [])).values()]
  const sortedTickets = visibleTickets.filter(ticket =>
    (!organizationAccess || !organizationFilter || ticket.organization?.id === organizationFilter) &&
    (!organizationAccess || !serviceFilter || ticket.service?.id === serviceFilter)).sort((first, second) => Date.parse(second.updatedAt) - Date.parse(first.updatedAt))
  const filters = [
    { id: 'all', label: text.all, tickets: sortedTickets },
    { id: 'active', label: text.active, tickets: sortedTickets.filter(ticket => !isComplete(ticket)) },
    { id: 'waiting', label: text.waiting, tickets: sortedTickets.filter(ticket => ticket.status === 'awaiting-reply') },
    { id: 'done', label: text.done, tickets: sortedTickets.filter(isComplete) },
  ]
  const filteredTickets = filters.find(item => item.id === filter)?.tickets ?? sortedTickets
  const ticket = visibleTickets.find(item => item.id === ticketId)
  const sharedTicket = sharedAccess?.tickets.find(item => item.ticket.id === ticketId)
  const onFollow = sharedAccess?.onFollow
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })

  useEffect(() => {
    if (lastView.current !== view) viewHeading.current?.focus()
    lastView.current = view
  }, [view])

  return <section className="afpc-support" aria-labelledby={headingId}>
    <header className="afpc-support-heading">
      <div><h1 id={headingId}>{text.title}</h1><p>{text.intro}</p></div>
      {view === 'list' ? <button className="afpc-support-primary" type="button" onClick={() => { setReceipt(undefined); setView('create') }}>{text.create}</button> : null}
    </header>
    {receipt ? <p className="afpc-support-receipt" role="status">{text.created} · <strong>{receipt}</strong></p> : null}
    {view === 'list' && (organizationView || sharedView || scope !== 'personal') ? <div className="afpc-support-filters">
      <button type="button" aria-pressed={scope === 'personal'} onClick={() => { setScope('personal'); setFilter('all') }}>{text.tickets}</button>
      {organizationView ? <button type="button" aria-pressed={scope === 'organization'} onClick={() => { setScope('organization'); setFilter('all') }}>{text.organizationTickets}</button> : null}
      {sharedView ? <button type="button" aria-pressed={scope === 'shared'} onClick={() => { setScope('shared'); setFilter('all') }}>{text.shared}</button> : null}
    </div> : null}
    {view === 'list' ? <section className="afpc-support-panel">
      <h2 ref={viewHeading} tabIndex={-1}>{scopeLabel}</h2>
      {organizationAccess ? <div className="afpc-support-fields">
        <SupportSelect label={text.filterOrganization} options={organizationAccess.organizations} emptyLabel={text.allOrganizations} value={organizationFilter} onChange={setOrganizationFilter} />
        <SupportSelect label={text.filterService} options={filterServices} emptyLabel={text.allServices} value={serviceFilter} onChange={setServiceFilter} />
      </div> : null}
      <div className="afpc-support-filters">
        {filters.map(item => <button type="button" key={item.id} aria-pressed={item.id === filter} onClick={() => setFilter(item.id)}>
          {item.label} <span>{item.tickets.length}</span>
        </button>)}
      </div>
      {filteredTickets.length ? <ul className="afpc-support-tickets">
        {filteredTickets.map(item => <li key={item.id}>
          <button type="button" onClick={() => { setTicketId(item.id); setView('thread') }}>
            <span><span className="afpc-support-number">{item.number}</span><strong>{item.subject}</strong><TicketContext ticket={item} /></span>
            <span className="afpc-support-ticket-meta"><span className="afpc-support-status" data-status={item.status}>{text.statuses[item.status]}</span>
              <time dateTime={item.updatedAt}>{date.format(new Date(item.updatedAt))}</time>
            </span>
          </button>
        </li>)}
      </ul> : <p className="afpc-support-empty">{text.empty}</p>}
    </section> : <section className="afpc-support-panel">
      <button className="afpc-support-back" type="button" onClick={() => { setTicketId(undefined); setView('list') }}>← {scope === 'personal' ? text.back : scopeLabel}</button>
      <h2 ref={viewHeading} tabIndex={-1}>{view === 'create' ? text.create : ticket?.subject ?? text.tickets}</h2>
      {view === 'create' ? <SupportReportForm text={text} locale={locale} languages={languages} requireContactEmail={requireContactEmail} services={services} initialServiceId={initialServiceId} organizations={reportingOrganizations} onCreate={onCreate}
        onCreated={number => { setFilter('all'); setScope('personal'); setReceipt(number); setView('list') }} /> :
        ticket ? <>
          {sharedTicket && onFollow ? <SupportFollow key={ticket.id} text={text} following={sharedTicket.following} onToggle={() => onFollow(ticket.id, !sharedTicket.following)} /> : null}
          <SupportThread key={ticket.id} ticket={ticket} text={text} date={date} onReply={scope === 'personal' ? onReply : undefined} />
        </> : <p>{text.empty}</p>}
    </section>}
  </section>
}

function SupportSelect({ label, options, emptyLabel, name, value, defaultValue, onChange }: {
  label: string
  options: readonly SupportOption[]
  emptyLabel: string
  name?: string
  value?: string
  defaultValue?: string | undefined
  onChange?: (value: string) => void
}) {
  return <label>{label}<select name={name} value={value} defaultValue={defaultValue} onChange={event => onChange?.(event.currentTarget.value)}>
    <option value="">{emptyLabel}</option>
    {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
  </select></label>
}

function TicketContext({ ticket }: { ticket: SupportTicket }) {
  const labels = [ticket.organization?.label, ticket.service?.label].filter(Boolean)
  return labels.length ? <small className="afpc-support-context">{labels.join(' · ')}</small> : null
}

function SupportReportForm({ text, locale, languages, requireContactEmail, services, initialServiceId, organizations, onCreate, onCreated }: {
  text: SupportCopy
  locale: SupportWorkspaceProps['locale']
  languages: NonNullable<SupportWorkspaceProps['languages']>
  requireContactEmail: boolean | undefined
  services: readonly SupportOption[]
  initialServiceId: string | undefined
  organizations: readonly SupportOption[]
  onCreate: SupportWorkspaceProps['onCreate']
  onCreated(number: string): void
}) {
  const attachmentHint = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const previousReport = useRef<SupportReport>(undefined)
  const [screenshot, setScreenshot] = useState<File>()
  const [preview, setPreview] = useState<string>()
  const [invalidScreenshot, setInvalidScreenshot] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!screenshot || typeof URL.createObjectURL !== 'function') {
      setPreview(undefined)
      return
    }
    const url = URL.createObjectURL(screenshot)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [screenshot])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || invalidScreenshot) return
    const data = new FormData(event.currentTarget)
    const subject = String(data.get('subject')).trim()
    const description = String(data.get('description')).trim()
    const replyLanguage = String(data.get('replyLanguage') ?? '')
    const contactEmail = String(data.get('contactEmail') ?? '').trim() || undefined
    const serviceId = String(data.get('serviceId') ?? '')
    const organizationId = String(data.get('organizationId') ?? '')
    if (!subject || !description || !replyLanguage) {
      setFailed(true)
      return
    }
    const report = previousReport.current ?? {
      requestId: crypto.randomUUID(), subject, description, replyLanguage,
      ...(contactEmail ? { contactEmail } : {}),
      ...(screenshot ? { screenshot } : {}),
      ...(serviceId ? { serviceId } : {}),
      ...(organizationId ? { organizationId } : {}),
    }
    previousReport.current = report
    setBusy(true)
    setFailed(false)
    try {
      const receipt = await onCreate(report)
      if (!receipt.number.trim()) throw new Error('Missing ticket number')
      onCreated(receipt.number)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return <form className="afpc-support-form" onSubmit={submit} onChange={() => { previousReport.current = undefined; setFailed(false) }}>
    <fieldset disabled={busy}>
      {services.length || organizations.length ? <div className="afpc-support-fields">
        {services.length ? <SupportSelect name="serviceId" label={text.service} options={services} emptyLabel={text.app} defaultValue={services.some(service => service.id === initialServiceId) ? initialServiceId : undefined} /> : null}
        {organizations.length ? <SupportSelect name="organizationId" label={text.organization} options={organizations} emptyLabel={text.personal} /> : null}
      </div> : null}
      <label>{text.subject}<input name="subject" required maxLength={160} /></label>
      <label>{text.description}<textarea name="description" required rows={5} maxLength={8000} /></label>
      {requireContactEmail ? <label>{text.contact}<input name="contactEmail" type="email" autoComplete="email" required /></label> : null}
      <label>{text.language}<select name="replyLanguage" required defaultValue={languages.some(language => language.code === locale) ? locale : languages[0]?.code}>
        {languages.map(language => <option key={language.code} value={language.code}>{language.label}</option>)}
      </select></label>
      <label>{text.screenshot}<input ref={fileInput} name="screenshot" type="file" accept={screenshotTypes.join(',')} aria-describedby={attachmentHint} aria-invalid={invalidScreenshot}
        onChange={event => {
          const file = event.currentTarget.files?.[0]
          const invalid = Boolean(file && (!screenshotTypes.includes(file.type) || file.size > maxScreenshotBytes || file.size === 0))
          setInvalidScreenshot(invalid)
          setScreenshot(invalid ? undefined : file)
          if (invalid) event.currentTarget.value = ''
        }} /></label>
      <p id={attachmentHint} className="afpc-support-hint">{text.screenshotHint}</p>
      {invalidScreenshot ? <p role="alert">{text.screenshotError}</p> : null}
      {invalidScreenshot || screenshot ? <button className="afpc-support-back" type="button" onClick={() => {
        if (fileInput.current) fileInput.current.value = ''
        previousReport.current = undefined
        setInvalidScreenshot(false)
        setScreenshot(undefined)
      }}>{text.removeScreenshot}</button> : null}
      {preview ? <img className="afpc-support-preview" alt={text.preview} src={preview} /> : null}
      {failed ? <p role="alert">{text.createError}</p> : null}
      <button className="afpc-support-primary" type="submit" disabled={invalidScreenshot}>{busy ? text.sending : text.send}</button>
    </fieldset>
  </form>
}

function SupportFollow({ text, following, onToggle }: {
  text: SupportCopy
  following: boolean
  onToggle(): Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function toggle() {
    setBusy(true)
    setFailed(false)
    try {
      await onToggle()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return <div>
    <button className="afpc-support-primary" type="button" disabled={busy} onClick={() => void toggle()}>{following ? text.unfollow : text.follow}</button>
    {failed ? <p role="alert">{text.followError}</p> : null}
  </div>
}

function SupportThread({ ticket, text, date, onReply }: {
  ticket: SupportTicket; text: SupportCopy; date: Intl.DateTimeFormat; onReply: SupportWorkspaceProps['onReply'] | undefined
}) {
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<'sent' | 'failed'>()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!onReply || !reply.trim() || busy) return
    setBusy(true)
    setResult(undefined)
    try {
      await onReply(ticket.id, reply.trim())
      setReply('')
      setResult('sent')
    } catch {
      setResult('failed')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <p className="afpc-support-thread-meta"><span>{ticket.number}</span> <span className="afpc-support-status" data-status={ticket.status}>{text.statuses[ticket.status]}</span></p>
    <TicketContext ticket={ticket} />
    {ticket.messages.length ? <ol className="afpc-support-messages">
      {ticket.messages.map(message => <li key={message.id}>
        <header><strong>{message.sender === 'user' ? text.user : text.team}</strong><time dateTime={message.sentAt}>{date.format(new Date(message.sentAt))}</time></header>
        <p>{message.body}</p>
      </li>)}
    </ol> : <p>{text.emptyThread}</p>}
    {onReply && ticket.status !== 'closed' ? <form className="afpc-support-form" onSubmit={submit}>
      <label>{text.reply}<textarea rows={4} value={reply} maxLength={8000} disabled={busy} onChange={event => setReply(event.target.value)} /></label>
      {result === 'sent' ? <p role="status">{text.replySent}</p> : null}
      {result === 'failed' ? <p role="alert">{text.replyError}</p> : null}
      <button className="afpc-support-primary" type="submit" disabled={!reply.trim() || busy}>{busy ? text.sending : text.sendReply}</button>
    </form> : null}
  </>
}
