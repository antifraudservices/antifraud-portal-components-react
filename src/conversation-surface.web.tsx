import { Fragment, useMemo, useState, type FormEvent } from 'react'
import type { AntifraudConversationMessage, AntifraudConversationSurfaceProps } from './conversation-types.js'

export type { AntifraudConversationMessage, AntifraudConversationSurfaceProps, AntifraudConversationUser } from './conversation-types.js'

/** Browser adapter for the canonical conversation contract used by Expo. */
export function AntifraudConversationSurface<TMessage extends AntifraudConversationMessage = AntifraudConversationMessage>({
  messages, currentUser, onSendText, onAttach, renderMessageContent, footer, copy, locale, composerEnabled = true,
}: AntifraudConversationSurfaceProps<TMessage>) {
  const [draft, setDraft] = useState('')
  const [sending,setSending]=useState(false)
  const transcript = useMemo(() => [...messages].sort((a, b) => Number(a.createdAt) - Number(b.createdAt)), [messages])
  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'long' }), [locale])
  const timeFormat = useMemo(() => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }), [locale])
  const es = locale?.startsWith('es')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || sending) return
    setSending(true)
    try {
      await onSendText(text)
      setDraft('')
    } catch {
      // The host renders authorized delivery errors; keep the text available for retry.
    } finally {
      setSending(false)
    }
  }
  return <section aria-label={es ? 'Conversación' : 'Conversation'} className="antifraud-conversation-surface">
    <ol className="antifraud-conversation-transcript">
      {transcript.map((message, index) => {
        const direction = message.system ? 'system' : String(message.user._id) === String(currentUser._id) ? 'outgoing' : 'incoming'
        const timestamp = new Date(message.createdAt)
        const validDate = Number.isFinite(timestamp.getTime())
        const dateLabel = validDate ? dateFormat.format(timestamp) : undefined
        const previous = index > 0 ? new Date(transcript[index - 1]!.createdAt) : undefined
        const showDate = dateLabel && (!previous || !Number.isFinite(previous.getTime()) || dateLabel !== dateFormat.format(previous))
        return <Fragment key={String(message._id)}>
        {showDate && <li className="antifraud-conversation-date">{dateLabel}</li>}
        <li data-entry-id={String(message._id)} data-direction={direction} tabIndex={-1} className="antifraud-conversation-message">
          <div className="antifraud-conversation-message-heading">
            {message.user.name ? <strong>{message.user.name}</strong> : null}
            {validDate ? <time dateTime={timestamp.toISOString()}>{timeFormat.format(timestamp)}</time> : null}
          </div>
          {message.text ? <p>{message.text}</p> : null}
          {message.image ? <img src={message.image} alt={message.text || ''} /> : null}
          {message.audio ? <audio controls src={message.audio} aria-label={message.text || 'Audio message'} /> : null}
          {message.file ? <a href={message.file.uri} download={message.file.name}>{message.file.name}</a> : null}
          {renderMessageContent?.(message)}
        </li></Fragment>
      })}
    </ol>
    {composerEnabled ? <form onSubmit={submit} className="antifraud-conversation-composer" aria-busy={sending}>
      <label><span className="sr-only">{copy?.placeholder || 'Message'}</span><input disabled={sending} value={draft} placeholder={copy?.placeholder || 'Message'} onChange={event => setDraft(event.currentTarget.value)} /></label>
      {onAttach ? <button type="button" onClick={() => void onAttach()} aria-label="Attach">+</button> : null}
      <button type="submit" disabled={sending}>{copy?.send || 'Send'}</button>
    </form> : null}
    {footer}
  </section>
}
