'use client'

import {useState} from 'react'

type WalletOffer = Readonly<{launchUri: string; transactionCode?: string}>

export type WalletOfferPanelProps = Readonly<{
  requestOffer(): Promise<WalletOffer>
  encodeQr(launchUri: string): Promise<string>
  copy: Readonly<Record<'title' | 'prepare' | 'preparing' | 'open' | 'qr' | 'code' | 'error', string>>
}>

function isHttpsUrl(value: unknown) {
  if (typeof value !== 'string') return false
  const url = new URL(value)
  return url.protocol === 'https:' && !url.username && !url.password && !url.hash
}

function validateWalletOffer(offer: WalletOffer) {
  const uri = new URL(offer.launchUri)
  const parameters = [...uri.searchParams]
  const entry = parameters[0]
  if ((uri.protocol !== 'openid-credential-offer:' && uri.protocol !== 'av-vci:') ||
    uri.host || uri.pathname || uri.hash || parameters.length !== 1 || !entry) {
    throw new TypeError('Invalid wallet offer')
  }

  const [parameter, value] = entry
  if (parameter === 'credential_offer_uri' && typeof offer.transactionCode === 'string' &&
    /^\d{6}$/u.test(offer.transactionCode) && isHttpsUrl(value)) {
    return
  }

  if (parameter === 'credential_offer' && uri.protocol === 'openid-credential-offer:' &&
    offer.transactionCode === undefined) {
    const payload = JSON.parse(value)
    const grant = payload?.grants?.authorization_code
    const configurations = payload?.credential_configuration_ids
    if (isHttpsUrl(payload?.credential_issuer) && Array.isArray(configurations) &&
      configurations.length === 1 && typeof configurations[0] === 'string' && configurations[0].trim() &&
      Object.keys(payload?.grants ?? {}).length === 1 && isHttpsUrl(grant?.authorization_server) &&
      typeof grant?.issuer_state === 'string' && grant.issuer_state.trim()) {
      return
    }
  }

  throw new TypeError('Invalid wallet offer')
}

/** Presents an authorized, server-prepared credential offer. */
export function WalletOfferPanel({copy, requestOffer, encodeQr}: WalletOfferPanelProps) {
  const [offer, setOffer] = useState<WalletOffer>()
  const [qrImage, setQrImage] = useState<string>()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function prepare() {
    setOffer(undefined)
    setQrImage(undefined)
    setPending(true)
    setFailed(false)
    try {
      const next = await requestOffer()
      validateWalletOffer(next)
      setOffer(next)
      setQrImage(await encodeQr(next.launchUri))
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <details className="panel">
      <summary>{copy.title}</summary>
      <button type="button" disabled={pending} onClick={() => void prepare()}>
        {pending ? copy.preparing : copy.prepare}
      </button>
      {failed && !offer && <p role="alert">{copy.error}</p>}
      {offer && (
        <div className="form">
          <a href={offer.launchUri}>{copy.open}</a>
          {qrImage && <img src={qrImage} width={256} height={256} alt={copy.qr} />}
          {offer.transactionCode && <p>{copy.code} <strong>{offer.transactionCode}</strong></p>}
        </div>
      )}
    </details>
  )
}
