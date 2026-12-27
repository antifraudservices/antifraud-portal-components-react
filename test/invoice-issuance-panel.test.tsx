// Flow contract: the supplier receives exact version-bound original links and explicitly confirms review before signing. A different receipt or changed request requires renewed approval.
import {cleanup, fireEvent, render, screen} from '@testing-library/react'
import {afterEach, expect, it, vi} from 'vitest'
import * as components from '../src/index.js'

afterEach(cleanup)

it('shows invoice originals and signs only the explicitly confirmed exact review', async () => {
  const item = {requestId: 'bill-129', invoiceReference: 'Invoice 129', issuerReference: 'org:supplier', manifestVersion: 'version-129',
    reviewBinding: 'bound-review', walletAvailable: true, originals: [
      {contentId: 'one', role: 'invoice-pdf', documentReference: 'Invoice 129', mediaType: 'application/pdf', href: '/original/a'},
      {contentId: 'two', role: 'invoice-ubl', documentReference: 'Invoice 129', mediaType: 'application/xml', href: '/original/b'},
    ]}
  const load = vi.fn(async () => item)
  const approve = vi.fn().mockResolvedValueOnce({status: 'registered', manifestVersion: 'wrong-version'})
    .mockResolvedValueOnce({status: 'registered', manifestVersion: item.manifestVersion})
  render(<components.InvoiceIssuancePanel actions={{load, approve}} />)
  fireEvent.change(screen.getByLabelText('Invoice signing request reference'), {target: {value: item.requestId}})
  fireEvent.click(screen.getByRole('button', {name: 'Open invoice for review'}))
  expect(await screen.findByRole('link', {name: 'Invoice PDF: Invoice 129'})).toHaveAttribute('href', '/original/a')
  expect(screen.getByRole('link', {name: 'Invoice XML: Invoice 129'})).toHaveAttribute('href', '/original/b')
  const sign = screen.getByRole('button', {name: 'Sign as supplier'})
  expect(sign).toBeDisabled()
  fireEvent.click(screen.getByRole('checkbox', {name: 'I reviewed the originals and approve this invoice version.'}))
  fireEvent.click(sign)
  expect(await screen.findByRole('alert')).toHaveTextContent('Review the current invoice again')
  expect(screen.queryByRole('button', {name: 'Sign as supplier'})).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', {name: 'Open invoice for review'}))
  fireEvent.click(await screen.findByRole('checkbox', {name: 'I reviewed the originals and approve this invoice version.'}))
  fireEvent.click(screen.getByRole('button', {name: 'Sign as supplier'}))
  expect(await screen.findByRole('status')).toHaveTextContent('Supplier invoice signature registered.')
  expect(approve).toHaveBeenLastCalledWith({requestId: item.requestId, reviewBinding: item.reviewBinding})
})

it('creates a request by approved reference and reopens it from the addressed inbox', async () => {
  const entry = {requestId: 'request:opaque', invoiceReference: 'Invoice 129', manifestVersion: 'version', expiresAt: 1800000000000}
  const stage = vi.fn(async () => entry)
  const list = vi.fn(async () => ({entries: [entry]}))
  const load = vi.fn(async () => ({...entry, reviewBinding: 'exact', issuerReference: 'org:supplier', walletAvailable: true, originals: []}))
  render(<components.InvoiceIssuancePanel actions={{stage, list, load, approve: vi.fn()}} />)
  fireEvent.change(screen.getByLabelText('Approved invoice reference'), {target: {value: 'approved-129'}})
  fireEvent.click(screen.getByRole('button', {name: 'Create signing request'}))
  expect(await screen.findByText('Signing request created for Invoice 129.')).toBeVisible()
  expect(stage).toHaveBeenCalledWith('approved-129')
  expect(load).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', {name: 'Find my invoice signing requests'}))
  fireEvent.click(await screen.findByRole('button', {name: 'Review Invoice 129'}))
  expect(await screen.findByRole('button', {name: 'Sign as supplier'})).toBeDisabled()
  expect(load).toHaveBeenCalledWith(entry.requestId)
})
