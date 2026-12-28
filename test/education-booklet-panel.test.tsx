// Flow contract: a holder selects exact listed credentials before requesting a download. The component emits selection and download intentions and never names a holder or changes the server's authority. Optional A4 and US Letter annex actions use the same selection and emit only the requested download.
import {cleanup, fireEvent, render, screen} from '@testing-library/react'
import {afterEach, describe, expect, it, vi} from 'vitest'
import {EducationBookletPanel} from '../src/education-booklet-panel.js'

afterEach(cleanup)

describe('education booklet selection', () => {
  it('enables download only after an explicit selection and retains pagination controls', () => {
    const onToggle = vi.fn()
    const onDownload = vi.fn()
    const onDownloadAnnex = vi.fn()
    const onDownloadLetterAnnex = vi.fn()
    const onMore = vi.fn()
    const onLoad = vi.fn()
    const data = {items: [{credentialVersion: 'training-v1', qualificationReference: 'qualification:training',
      type: 'training', label: 'Animal care training'}], onToggle, onDownload, onDownloadAnnex, onDownloadLetterAnnex, onMore, onLoad, hasMore: true}
    const {rerender} = render(<EducationBookletPanel {...data} selected={[]} />)
    const download = screen.getByRole('button', {name: 'Download selected credentials'})
    expect(download.hasAttribute('disabled')).toBe(true)
    const annex = screen.getByRole('button', {name: 'Download printable signature annex (A4 PDF)'})
    expect(annex.hasAttribute('disabled')).toBe(true)
    const letter = screen.getByRole('button', {name: 'Download printable signature annex (US Letter PDF)'})
    expect(letter.hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('button', {name: 'Find my credentials'}))
    expect(onLoad).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('checkbox', {name: 'Animal care training'}))
    expect(onToggle).toHaveBeenCalledWith('training-v1', true)
    rerender(<EducationBookletPanel {...data} selected={['training-v1']} />)
    fireEvent.click(download)
    expect(onDownload).toHaveBeenCalledTimes(1)
    fireEvent.click(annex)
    expect(onDownloadAnnex).toHaveBeenCalledTimes(1)
    fireEvent.click(letter)
    expect(onDownloadLetterAnnex).toHaveBeenCalledTimes(1)
    expect(onDownloadAnnex).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', {name: 'Load more credentials'}))
    expect(onMore).toHaveBeenCalledTimes(1)
  })
})
