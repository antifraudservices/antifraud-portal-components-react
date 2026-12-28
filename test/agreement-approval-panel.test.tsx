// Flow contract: an agreement review exposes the exact original and requests signing only after explicit confirmation. Unsigned, unavailable and completed states never present an enabled approval. Offer downloads only for completed entries with the server export permission. The PDF requires explicit server support and its own destination. Invitation publication passes the selected version only when the inbox advertises authority. A completed eligible entry offers the distinct printable choices its route supports.
import {fireEvent, render, screen} from '@testing-library/react'
import {describe, expect, it, vi} from 'vitest'
import {AgreementApprovalPanel} from '../src/agreement-approval-panel.js'

describe('agreement review', () => {
  it('uses controlled review data and requires explicit sign-off', () => {
    const onReview = vi.fn()
    const onApprove = vi.fn()
    const onConfirmed = vi.fn()
    const props = {version: 'exact-version', onVersionChange: vi.fn(), onReview, onApprove, onConfirmed, confirmed: false}
    const {rerender} = render(<AgreementApprovalPanel {...props}/>)
    fireEvent.click(screen.getByRole('button', {name: 'Review agreement'}))
    expect(onReview).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', {name: 'Approve with wallet'})).toBeNull()

    const review = {manifestVersion: 'exact-version', documentContentId: 'original-id',
      signing: 'ordered' as const, walletAvailable: true, originalHref: '/authorized-original'}
    rerender(<AgreementApprovalPanel {...props} review={review}/>)
    expect(screen.getByRole('link', {name: 'Download exact original'}).getAttribute('href')).toBe('/authorized-original')
    expect(screen.getByRole('button', {name: 'Approve with wallet'}).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', {name: 'I reviewed this version and approve signing it.'}))
    expect(onConfirmed).toHaveBeenCalledWith(true)
    rerender(<AgreementApprovalPanel {...props} review={review} confirmed/>)
    fireEvent.click(screen.getByRole('button', {name: 'Approve with wallet'}))
    expect(onApprove).toHaveBeenCalledTimes(1)

    rerender(<AgreementApprovalPanel {...props} review={{...review, walletAvailable: false}} confirmed/>)
    expect(screen.getByRole('button', {name: 'Approve with wallet'}).hasAttribute('disabled')).toBe(true)
    rerender(<AgreementApprovalPanel {...props} review={review} receipt={{status: 'complete', signedCount: 2, requiredCount: 2}}/>)
    expect(screen.queryByRole('button', {name: 'Approve with wallet'})).toBeNull()
    expect(screen.getByText('Agreement fully signed.')).toBeTruthy()
  })
})

describe('addressed agreement invitations', () => {
  it('opens a ready invitation and leaves a waiting invitation visible', () => {
    const onOpen = vi.fn()
    const onReload = vi.fn()
    const onMore = vi.fn()
    render(<AgreementApprovalPanel version="" onVersionChange={vi.fn()} onReview={vi.fn()} onApprove={vi.fn()}
      onConfirmed={vi.fn()} confirmed={false} inbox={{onOpen, onReload, onMore, nextCursor: 'next',
        entries: [
          {agreementReference: 'Farm order', manifestVersion: 'approval-01', status: 'ready'},
          {agreementReference: 'Supply agreement', manifestVersion: 'approval-02', status: 'waiting'},
        ]}} />)
    fireEvent.click(screen.getByRole('button', {name: 'Find my agreements'}))
    expect(onReload).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Waiting for an earlier signature.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', {name: 'Review Farm order'}))
    expect(onOpen).toHaveBeenCalledWith('approval-01')
    expect(screen.queryByRole('button', {name: 'Review Supply agreement'})).toBeNull()
    fireEvent.click(screen.getByRole('button', {name: 'Load more agreements'}))
    expect(onMore).toHaveBeenCalledTimes(1)
  })
})


it('offers the exact offline download only for a permitted completed agreement', () => {
  render(<AgreementApprovalPanel version="" onVersionChange={vi.fn()} onReview={vi.fn()} onApprove={vi.fn()}
    onConfirmed={vi.fn()} confirmed={false} inbox={{onOpen: vi.fn(), onReload: vi.fn(), onMore: vi.fn(),
      offlineHref: version => '/agreements?offline=1&version=' + encodeURIComponent(version),
      entries: [
        {agreementReference: 'Authorized agreement', manifestVersion: 'version:a', status: 'complete', canExportOffline: true},
        {agreementReference: 'Unavailable agreement', manifestVersion: 'version:b', status: 'complete'},
        {agreementReference: 'Waiting agreement', manifestVersion: 'version:c', status: 'waiting', canExportOffline: true},
      ]}} />)
  const link = screen.getByRole('link', {name: 'Download signed agreement for offline verification'})
  expect(link.getAttribute('href')).toBe('/agreements?offline=1&version=version%3Aa')
  expect(link.hasAttribute('download')).toBe(true)
})


it('offers the printable annex only for a completed entry with both server flags and a distinct URL', () => {
  const base = {version: '', onVersionChange: vi.fn(), onReview: vi.fn(),
    onApprove: vi.fn(), onConfirmed: vi.fn(), confirmed: false}
  const inbox = {onOpen: vi.fn(), onReload: vi.fn(), onMore: vi.fn(),
    entries: [
      {agreementReference: 'Ready to print', manifestVersion: 'version:pdf', status: 'complete' as const,
        canExportOffline: true as const, canExportProofAnnex: true as const},
      {agreementReference: 'Package only', manifestVersion: 'version:json', status: 'complete' as const,
        canExportOffline: true as const},
      {agreementReference: 'Waiting', manifestVersion: 'version:waiting', status: 'waiting' as const,
        canExportOffline: true as const, canExportProofAnnex: true as const},
    ]}
  const {rerender} = render(<AgreementApprovalPanel {...base} inbox={{...inbox,
    offlineHref: (version, format, paper) => '/download?version=' + encodeURIComponent(version)
      + (format ? '&format=' + format : '') + (paper ? '&paper=' + paper : ''),
  }}/>)
  const name = 'Download printable signature annex (A4 PDF)'
  const link = screen.getByRole('link', {name})
  expect(link.getAttribute('href')).toBe('/download?version=version%3Apdf&format=proof-annex')
  expect(link.hasAttribute('download')).toBe(true)
  expect(screen.getByRole('link', {name: 'Download printable signature annex (US Letter PDF)'}).getAttribute('href'))
    .toBe('/download?version=version%3Apdf&format=proof-annex&paper=letter')
  expect(screen.getAllByRole('link', {name: 'Download signed agreement for offline verification'})).toHaveLength(2)
  rerender(<AgreementApprovalPanel {...base} inbox={{...inbox,
    offlineHref: version => '/download?version=' + encodeURIComponent(version),
  }}/>)
  expect(screen.queryByRole('link', {name})).toBeNull()
})

it('publishes invitations only when the inbox grants the owner that action', () => {
  const onPublish = vi.fn()
  const props = {version: 'approved-version', onVersionChange: vi.fn(), onReview: vi.fn(), onApprove: vi.fn(),
    onConfirmed: vi.fn(), confirmed: false}
  const inbox = {onOpen: vi.fn(), onReload: vi.fn(), onMore: vi.fn(), onPublish}
  const {rerender} = render(<AgreementApprovalPanel {...props} inbox={inbox}/>)
  const label = 'Send signing invitations'
  expect(screen.queryByRole('button', {name: label})).toBeNull()
  const ownerInbox = {...inbox, canPublishInvitations: true as const}
  rerender(<AgreementApprovalPanel {...props} version="" inbox={ownerInbox}/>)
  expect(screen.getByRole('button', {name: label}).hasAttribute('disabled')).toBe(true)
  rerender(<AgreementApprovalPanel {...props} inbox={ownerInbox}/>)
  fireEvent.click(screen.getByRole('button', {name: label}))
  expect(onPublish).toHaveBeenCalledTimes(1)
  expect(onPublish).toHaveBeenCalledWith('approved-version')
  rerender(<AgreementApprovalPanel {...props} inbox={{...ownerInbox, publishedVersion: 'approved-version'}}/>)
  expect(screen.getByText('Signing invitations published.')).toBeTruthy()
})
