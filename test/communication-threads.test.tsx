// Flow contract: hosts supply visible threads and selection. The component announces the current selection and emits navigation intent without opening a thread itself.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CommunicationThreads } from '../src/communication-threads.js'

const copy = { label: 'Communication threads', all: 'All communications' }
const options = [
  { id: 'consultation', label: 'Consultation', detail: '2 unread updates' },
  { id: 'documents', label: 'Document review' },
]

afterEach(cleanup)

it('renders only the host-provided threads and keeps selection controlled', () => {
  const onSelect = vi.fn()
  const view = render(<CommunicationThreads options={options} selectedId="consultation" copy={copy} onSelect={onSelect} />)
  const navigation = screen.getByRole('navigation', { name: copy.label })
  const consultation = within(navigation).getByRole('button', { name: 'Consultation' })
  const documents = within(navigation).getByRole('button', { name: 'Document review' })
  expect(consultation).toHaveAttribute('aria-pressed', 'true')
  expect(consultation).toHaveAccessibleDescription('2 unread updates')

  fireEvent.click(documents)
  expect(onSelect).toHaveBeenLastCalledWith('documents')
  expect(consultation).toHaveAttribute('aria-pressed', 'true')

  view.rerender(<CommunicationThreads options={options} selectedId="documents" copy={copy} onSelect={onSelect} />)
  expect(documents).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(within(navigation).getByRole('button', { name: copy.all }))
  expect(onSelect).toHaveBeenLastCalledWith(undefined)
})

it('returns to the all view when a selected thread is no longer available', () => {
  const onSelect = vi.fn()
  const view = render(<CommunicationThreads options={options.slice(1)} selectedId="consultation" copy={copy} onSelect={onSelect} />)
  expect(screen.queryByRole('button', { name: 'Consultation' })).toBeNull()
  expect(screen.getByRole('button', { name: copy.all })).toHaveAttribute('aria-pressed', 'true')
  expect(onSelect).not.toHaveBeenCalled()

  view.rerender(<CommunicationThreads options={[]} copy={copy} onSelect={onSelect} />)
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('offers a compact controlled thread picker for card workspaces', () => {
  const onSelect = vi.fn()
  render(<CommunicationThreads presentation="select" options={options} selectedId="consultation" copy={copy} onSelect={onSelect} />)
  const picker = screen.getByRole('combobox', { name: copy.label })
  expect(picker).toHaveValue('consultation')
  fireEvent.change(picker, { target: { value: 'documents' } })
  expect(onSelect).toHaveBeenLastCalledWith('documents')
  expect(picker).toHaveValue('consultation')
})
