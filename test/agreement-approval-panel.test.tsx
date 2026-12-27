// Flow contract: an agreement review exposes the exact original and requests signing only after explicit confirmation. Unsigned, unavailable and completed states never present an enabled approval.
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
