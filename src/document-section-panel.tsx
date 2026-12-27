import {useId, useState, type FormEvent} from 'react'

type Section = Readonly<{
  id: string
  label?: string
  classifications: readonly Readonly<{id: string; label?: string; mediaTypes: readonly string[]}>[]
  read: boolean
  write: boolean
}>
type Provider = Readonly<{reference: string; label: string}>
type Entry = Readonly<{
  entryId: string
  artifactId: string
  documentReference: string
  origin: 'uploaded' | 'linked'
}>
type Catalog = Readonly<{sections: readonly Section[]; providers: readonly Provider[]}>
type Page = Readonly<{entries: readonly Entry[]; nextCursor?: string}>
type FilingSelection = Readonly<{documentReference: string; classification: string}>

export type DocumentSectionActions = Readonly<{
  catalog(): Promise<Catalog>
  list(section: string, cursor?: string): Promise<Page>
  upload(section: string, selection: FilingSelection, file: File): Promise<Entry>
  link(section: string, selection: FilingSelection & Readonly<{providerReference: string; providerDocumentReference: string}>): Promise<Entry>
  download(section: string, entry: Entry): string
}>

const documentReferencePattern = String.raw`[A-Za-z0-9][A-Za-z0-9_.:\-]{0,127}`

export function DocumentSectionPanel({actions}: Readonly<{actions: DocumentSectionActions}>) {
  const titleId = useId()
  const [catalog, setCatalog] = useState<Catalog>()
  const [section, setSection] = useState<Section>()
  const [page, setPage] = useState<Page>()
  const [file, setFile] = useState<File>()
  const [kind, setKind] = useState<'upload' | 'link'>('upload')
  const [classification, setClassification] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{text: string; error?: true}>()
  const fileTypes = section?.classifications.find(type => type.id === classification)?.mediaTypes
  const providers = catalog?.providers ?? []

  async function run(action: () => Promise<void>, fallback: string, filingUpload = false) {
    if (busy) return
    setBusy(true)
    setNotice(undefined)
    try {
      await action()
    } catch (error) {
      const text = filingUpload && error instanceof Error && error.name === 'DocumentUploadAdmissionError' ? error.message : fallback
      setNotice({text, error: true})
    } finally {
      setBusy(false)
    }
  }

  async function open(next: Section) {
    setSection(next)
    setPage(undefined)
    setFile(undefined)
    setClassification(next.classifications[0]?.id ?? '')
    setKind('upload')
    if (next.read) setPage(await actions.list(next.id, undefined))
  }

  function fileOriginal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!section?.write || !classification || (kind === 'upload' && !file)) return
    const form = event.currentTarget
    const values = new FormData(form)
    const selection = {documentReference: String(values.get('documentReference') ?? '').trim(), classification}
    void run(async () => {
      const stored = kind === 'link'
        ? await actions.link(section.id, {...selection, providerReference: String(values.get('providerReference') ?? ''),
          providerDocumentReference: String(values.get('providerDocumentReference') ?? '').trim()})
        : await actions.upload(section.id, selection, file!)
      if (section.read) setPage(current => ({...current,
        entries: [stored, ...(current?.entries.filter(entry => entry.entryId !== stored.entryId) ?? [])]}))
      form.reset()
      setFile(undefined)
      setNotice({text: 'Original filed.'})
    }, 'The original could not be filed.', kind === 'upload')
  }

  return <section aria-labelledby={titleId} aria-busy={busy}>
    <h2 id={titleId}>Private document sections</h2>
    <button type="button" disabled={busy} onClick={() => void run(async () => {
      const next = await actions.catalog()
      setCatalog(next)
      setSection(undefined)
      setPage(undefined)
      setFile(undefined)
    }, 'Your document sections could not be loaded.')}>Find my document sections</button>
    {catalog && !catalog.sections.length && <p>No private document sections are available.</p>}
    {catalog && catalog.sections.length > 0 && <ul>
      {catalog.sections.map(item => <li key={item.id}>
        <button type="button" aria-pressed={section?.id === item.id} disabled={busy}
          onClick={() => void run(() => open(item), 'This section could not be opened.')}>{item.label ?? sectionLabel(item.id)}</button>
      </li>)}
    </ul>}
    {section && <div key={section.id}>
      <h3>{section.label ?? sectionLabel(section.id)}</h3>
      {page && page.entries.length === 0 && <p>No originals filed here yet.</p>}
      {page && page.entries.length > 0 && <ul>
        {page.entries.map(entry => <li key={entry.entryId}>
          <a href={actions.download(section.id, entry)} download aria-label={'Download ' + entry.documentReference}>
            {entry.documentReference}
          </a>
          {' · '}{entry.origin === 'linked' ? 'Provider original' : 'Uploaded original'}
        </li>)}
      </ul>}
      {page?.nextCursor && <button type="button" disabled={busy} onClick={() => void run(async () => {
        const more = await actions.list(section.id, page.nextCursor)
        setPage({...more, entries: [...new Map([...page.entries, ...more.entries].map(entry => [entry.entryId, entry])).values()]})
      }, 'More originals could not be loaded.')}>Load more originals</button>}
      {section.write && <form onSubmit={fileOriginal}>
        <fieldset disabled={busy}>
          <legend>File a document</legend>
          <label>Document reference
            <input name="documentReference" required maxLength={128} pattern={documentReferencePattern}
              placeholder="agreement:2026" />
          </label>
          <label>Document type
            <select value={classification} onChange={event => setClassification(event.target.value)} required>
              {section.classifications.map(type => <option key={type.id} value={type.id}>{type.label ?? classificationLabel(type.id)}</option>)}
            </select>
          </label>
          {providers.length > 0 && <label>Original source
            <select value={kind} onChange={event => {setKind(event.target.value === 'link' ? 'link' : 'upload'); setFile(undefined)}}>
              <option value="upload">Upload a file</option>
              <option value="link">Link from an approved provider</option>
            </select>
          </label>}
          {kind === 'upload' ? <label>Original file
            <input type="file" accept={fileTypes?.join(',')} required
              onChange={event => setFile(event.target.files?.[0])} />
          </label> : <>
            <label>Approved provider
              <select name="providerReference" required>
                {providers.map(provider => <option key={provider.reference} value={provider.reference}>{provider.label}</option>)}
              </select>
            </label>
            <label>Provider file reference
              <input name="providerDocumentReference" required maxLength={128} pattern={documentReferencePattern} />
            </label>
          </>}
          <button type="submit" disabled={!classification || (kind === 'upload' && !file)}>File original</button>
        </fieldset>
      </form>}
    </div>}
    {notice && <p role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
  </section>
}

function sectionLabel(id: string): string {
  return (id.charAt(0).toUpperCase() + id.slice(1)).replaceAll('-', ' ')
}

function classificationLabel(id: string): string {
  return (id.split(/[/#:]/u).filter(Boolean).at(-1) ?? id).replace(/([a-z])([A-Z])/gu, '$1 $2')
}
