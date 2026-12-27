export function ReviewedDocumentApproval({
  busy, confirmed, registered, walletAvailable, confirmationText, signText, onConfirmed, onSign,
}: Readonly<{
  busy: boolean
  confirmed: boolean
  registered: boolean
  walletAvailable: boolean
  confirmationText: string
  signText: string
  onConfirmed(confirmed: boolean): void
  onSign(): void
}>) {
  return <>
    {walletAvailable ? <label>
      <input type="checkbox" checked={confirmed} disabled={busy || registered}
        onChange={event => onConfirmed(event.target.checked)} />
      {confirmationText}
    </label> : <p>An enrolled signing wallet is required.</p>}
    <button type="button" disabled={!walletAvailable || !confirmed || busy || registered} onClick={onSign}>
      {signText}
    </button>
  </>
}
