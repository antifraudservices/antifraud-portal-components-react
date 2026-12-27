// Flow contract: a receiver opens an addressed delivery or service request, sees an exact original link and explicitly confirms acceptance before the wallet action is available.
import {cleanup, fireEvent, render, screen} from '@testing-library/react'
import {afterEach, expect, it, vi} from 'vitest'
import {FulfillmentApprovalPanel} from '../src/fulfillment-approval-panel.js'

afterEach(cleanup)

it('only submits the reviewed and confirmed request', async () => {
  const review = {requestId: 'receiving-129', contentId: 'exact-file', documentReference: 'Delivery 129',
    role: 'receipt' as const, supplierReference: 'org:supplier', receiverReference: 'org:receiver',
    walletAvailable: true, reviewBinding: 'review-digest', originalHref: '/protected/original'}
  const load = vi.fn(async () => review)
  const approve = vi.fn(async () => ({status: 'registered' as const, contentId: review.contentId, documentReference: review.documentReference}))
  render(<FulfillmentApprovalPanel actions={{load, approve}} />)
  fireEvent.change(screen.getByLabelText('Fulfillment request reference'), {target: {value: review.requestId}})
  fireEvent.click(screen.getByRole('button', {name: 'Open acceptance request'}))
  expect(await screen.findByRole('link', {name: 'Download receipt original'})).toHaveAttribute('href', review.originalHref)
  const sign = screen.getByRole('button', {name: 'Sign recipient acceptance'})
  expect(sign).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', {name: 'I reviewed the original and accept it.'}))
  fireEvent.click(sign)
  expect(await screen.findByText('Recipient acceptance registered.')).toBeVisible()
  expect(approve).toHaveBeenCalledWith({requestId: review.requestId, reviewBinding: review.reviewBinding})
})

it('issues only the order reference and opens an addressed entry from the inbox', async () => {
  const entry = {requestId: 'request:' + 'a'.repeat(64), documentReference: 'RECEIPT-17', role: 'receipt' as const,
    expiresAt: 1798319000000}
  const issue = vi.fn(async () => entry)
  const list = vi.fn(async () => ({entries: [entry]}))
  const load = vi.fn(async () => ({...entry, contentId: 'exact-file', supplierReference: 'org:supplier',
    receiverReference: 'org:receiver', walletAvailable: true, reviewBinding: 'digest', originalHref: '/protected/original'}))
  render(<FulfillmentApprovalPanel actions={{issue, list, load, approve: vi.fn()}} />)
  fireEvent.change(screen.getByLabelText('Order reference'), {target: {value: 'ORDER-17'}})
  fireEvent.click(screen.getByRole('button', {name: 'Request recipient acceptance'}))
  expect(await screen.findByText('Acceptance requested for RECEIPT-17.')).toBeVisible()
  expect(issue).toHaveBeenCalledWith('ORDER-17')
  fireEvent.click(screen.getByRole('button', {name: 'Find my acceptance requests'}))
  fireEvent.click(await screen.findByRole('button', {name: 'Review RECEIPT-17'}))
  expect(await screen.findByRole('link', {name: 'Download receipt original'})).toBeVisible()
  expect(load).toHaveBeenCalledWith(entry.requestId)
})
