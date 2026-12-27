// Flow contract: display approved labels and explicitly open a granted section, file an original under its allowed classification, and use the exact version link. A read-only section has no filing controls. Upload rejections retain file selection and display the safe recovery message.
import userEvent from '@testing-library/user-event'
import {cleanup, fireEvent, render, screen} from '@testing-library/react'
import {afterEach, expect, it, vi} from 'vitest'
import {DocumentSectionPanel} from '../src/document-section-panel.js'

afterEach(cleanup)

const classification = 'https://schema.org/DigitalDocument'
const original = {entryId: 'entry-a', artifactId: 'version-a', documentReference: 'agreement:a', classification, origin: 'uploaded' as const}
const choices = [
  {id: 'agreements', label: 'Signed agreements', classifications: [{id: classification, label: 'Signed business record', mediaTypes: ['application/pdf']}], read: true, write: true},
  {id: 'read-only', classifications: [{id: classification, mediaTypes: ['application/pdf']}], read: true, write: false},
]

it('files a selected original and uses the selected section and version for download', async () => {
  const list = vi.fn(async () => ({entries: [] as typeof original[]}))
  const upload = vi.fn(async () => original)
  const download = vi.fn(() => '/original/file')
  render(<DocumentSectionPanel actions={{
    catalog: async () => ({sections: choices, providers: []}), list, upload, link: vi.fn(), download,
  }} />)
  fireEvent.click(screen.getByRole('button', {name: 'Find my document sections'}))
  fireEvent.click(await screen.findByRole('button', {name: 'Signed agreements'}))
  await screen.findByText('No originals filed here yet.')
  expect(list).toHaveBeenCalledWith('agreements', undefined)
  expect(screen.getByRole('heading', {name: 'Signed agreements'})).toBeVisible()
  expect(screen.getByRole('option', {name: 'Signed business record'})).toHaveValue(classification)
  fireEvent.change(screen.getByLabelText('Document reference'), {target: {value: 'agreement:a'}})
  const file = new File(['%PDF-1.4'], 'sample.pdf', {type: 'application/pdf'})
  await userEvent.upload(screen.getByLabelText('Original file'), file)
  fireEvent.submit(screen.getByRole('button', {name: 'File original'}).closest('form')!)
  expect(await screen.findByRole('link', {name: 'Download agreement:a'})).toHaveAttribute('href', '/original/file')
  expect(upload).toHaveBeenCalledWith('agreements', {documentReference: 'agreement:a', classification}, file)
  expect(download).toHaveBeenCalledWith('agreements', original)
  fireEvent.click(screen.getByRole('button', {name: 'Read only'}))
  await screen.findByText('No originals filed here yet.')
  expect(screen.queryByLabelText('Original file')).toBeNull()
})

it('explains a refused upload and keeps the selected file available for retry', async () => {
  const message = 'The file safety check is temporarily unavailable. Try again later.'
  const upload = vi.fn(async () => {
    throw Object.assign(new Error(message), {name: 'DocumentUploadAdmissionError'})
  })
  render(<DocumentSectionPanel actions={{
    catalog: async () => ({sections: choices, providers: []}), list: async () => ({entries: []}),
    upload, link: vi.fn(), download: vi.fn(),
  }} />)
  fireEvent.click(screen.getByRole('button', {name: 'Find my document sections'}))
  fireEvent.click(await screen.findByRole('button', {name: 'Signed agreements'}))
  await screen.findByText('No originals filed here yet.')
  fireEvent.change(screen.getByLabelText('Document reference'), {target: {value: 'agreement:a'}})
  await userEvent.upload(screen.getByLabelText('Original file'), new File(['%PDF-1.4'], 'agreement.pdf', {type: 'application/pdf'}))
  fireEvent.submit(screen.getByRole('button', {name: 'File original'}).closest('form')!)
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  expect(screen.getByRole('button', {name: 'File original'})).toBeEnabled()
  expect(screen.getByLabelText('Document reference')).toHaveValue('agreement:a')
  expect(screen.queryByText('Original filed.')).toBeNull()
})
