// Flow contract: the buyer selects a known accounting connection and duration, confirms the future scope, and can withdraw a recovered rule even when new permissions are unavailable.
import userEvent from '@testing-library/user-event'
import {cleanup, render, screen} from '@testing-library/react'
import {afterEach, expect, it, vi} from 'vitest'
import * as panel from '../src/index.js'

afterEach(cleanup)

it('requires explicit future invoice authorization and provides separate withdrawal', async () => {
  const user = userEvent.setup()
  const onAuthorize = vi.fn()
  const onWithdraw = vi.fn()
  const rule = {id: 'rule-a', issuerReference: 'org:supplier', recipientLabel: 'Accounting team', expiresAt: 1800000000000}
  const props = {recipients: [{reference: 'connection:erp', label: 'Accounting team'}], entries: [rule], onAuthorize, onWithdraw}
  const {rerender} = render(<panel.StandingInvoiceAccessPanel {...props} />)
  const authorize = screen.getByRole('button', {name: 'Authorize future invoices'})
  expect(authorize).toBeDisabled()
  await user.selectOptions(screen.getByLabelText('Future invoice access duration'), '168')
  await user.click(screen.getByRole('checkbox', {name: /only new verified invoices/i}))
  await user.click(authorize)
  expect(onAuthorize).toHaveBeenCalledWith({recipientReference: 'connection:erp', durationHours: 168})
  rerender(<panel.StandingInvoiceAccessPanel {...props} recipients={[]} />)
  expect(screen.queryByRole('button', {name: 'Authorize future invoices'})).toBeNull()
  await user.click(screen.getByRole('button', {name: 'Withdraw future invoice access for Accounting team'}))
  expect(onWithdraw).toHaveBeenCalledWith('rule-a')
})

it('loads current permissions only on request and reads back a withdrawal', async () => {
  const user = userEvent.setup()
  const rule = {id: 'rule-a', issuerReference: 'org:supplier', recipientLabel: 'Accounting team', expiresAt: 1800000000000}
  const read = vi.fn().mockResolvedValueOnce({recipients: [], entries: [rule]}).mockResolvedValueOnce({recipients: [], entries: []})
  const change = vi.fn().mockResolvedValue(undefined)
  render(<panel.StandingInvoiceAccessWorkspace actions={{read, change}} />)
  expect(read).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', {name: 'Manage future invoice access'}))
  await user.click(await screen.findByRole('button', {name: 'Withdraw future invoice access for Accounting team'}))
  expect(change).toHaveBeenCalledWith({action: 'withdraw', ruleId: 'rule-a'})
  expect(await screen.findByText('Future invoice access withdrawn.')).toBeVisible()
  expect(await screen.findByText('No active future invoice permissions.')).toBeVisible()
})
