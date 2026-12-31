// Flow contract: Users filter their authorized tickets, open the conversation, reply and send a new report with a screenshot and preferred language. Only the host confirms creation and supplies ticket history.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { SupportWorkspace, type SupportTicket } from '../src/support-workspace.js'

const tickets: SupportTicket[] = [
  { id: '1', number: 'SUP-101', subject: 'Error al entrar', status: 'awaiting-reply', updatedAt: '2026-12-29T18:00:00Z', messages: [
    { id: 'm1', sender: 'support', body: '¿En qué pantalla ocurrió?', sentAt: '2026-12-29T18:00:00Z' },
  ] },
  { id: '2', number: 'SUP-102', subject: 'Pantalla resuelta', status: 'resolved', updatedAt: '2026-12-28T18:00:00Z', messages: [] },
]

it('filters cases and sends a reply for the selected ticket', async () => {
  const user = userEvent.setup()
  const onReply = vi.fn().mockResolvedValue(undefined)
  render(<SupportWorkspace locale="es" tickets={tickets} onCreate={vi.fn()} onReply={onReply} />)

  await user.click(screen.getByRole('button', { name: /requieren tu respuesta/i }))
  expect(screen.queryByText('Pantalla resuelta')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /error al entrar/i }))
  expect(screen.getByText('¿En qué pantalla ocurrió?')).toBeVisible()
  await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), 'En la página de inicio')
  await user.click(screen.getByRole('button', { name: 'Enviar respuesta' }))
  expect(onReply).toHaveBeenCalledWith('1', 'En la página de inicio')
})

it('keeps an unsuccessful report and only shows a number after host confirmation', async () => {
  const user = userEvent.setup()
  const onCreate = vi.fn().mockRejectedValueOnce(new Error('Transport failed')).mockResolvedValueOnce({ number: 'SUP-103' })
  const screenshot = new File(['image'], 'screen.png', { type: 'image/png' })
  render(<SupportWorkspace locale="es" tickets={[]} onCreate={onCreate} onReply={vi.fn()} />)

  await user.click(screen.getByRole('button', { name: 'Nuevo ticket' }))
  await user.type(screen.getByRole('textbox', { name: 'Asunto' }), 'Error de acceso')
  await user.type(screen.getByRole('textbox', { name: '¿Qué ocurrió?' }), 'La página queda en blanco')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Idioma de respuesta' }), 'en')
  await user.upload(screen.getByLabelText('Captura de pantalla (opcional)'), screenshot)
  await user.click(screen.getByRole('button', { name: 'Enviar ticket' }))
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByRole('textbox', { name: 'Asunto' })).toHaveValue('Error de acceso')
  await user.click(screen.getByRole('button', { name: 'Enviar ticket' }))
  expect(await screen.findByText(/SUP-103/)).toBeVisible()
  expect(onCreate.mock.calls[0]?.[0]).toMatchObject({
    subject: 'Error de acceso', description: 'La página queda en blanco', replyLanguage: 'en', screenshot,
  })
  expect(onCreate.mock.calls[1]?.[0]).toBe(onCreate.mock.calls[0]?.[0])
})

it('lets an employee report a configured API and keeps organization browsing behind a host grant', async () => {
  const user = userEvent.setup()
  const onCreate = vi.fn().mockResolvedValue({ number: 'SUP-104' })
  const services = [{ id: 'terminology', label: 'Terminología' }, { id: 'conversion', label: 'Conversión a FHIR' }]
  const organizations = [{ id: 'org-1', label: 'Clínica A' }]
  const organizationTickets: SupportTicket[] = [
    { ...tickets[0]!, service: services[0]!, organization: organizations[0]! },
    { ...tickets[1]!, service: services[1]!, organization: organizations[0]! },
  ]
  const props = { locale: 'es' as const, tickets: [], onCreate, onReply: vi.fn(), services, reportingOrganizations: organizations }
  const { rerender } = render(<SupportWorkspace {...props} />)

  expect(screen.queryByRole('button', { name: 'Tickets de la organización' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Nuevo ticket' }))
  await user.type(screen.getByRole('textbox', { name: 'Asunto' }), 'El servicio no responde')
  await user.type(screen.getByRole('textbox', { name: '¿Qué ocurrió?' }), 'Error al buscar un código')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Servicio API' }), 'terminology')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Organización' }), 'org-1')
  await user.click(screen.getByRole('button', { name: 'Enviar ticket' }))
  expect(await screen.findByText('SUP-104')).toBeVisible()
  expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ serviceId: 'terminology', organizationId: 'org-1' }))

  rerender(<SupportWorkspace {...props} organizationView={{ organizations, tickets: organizationTickets }} />)
  await user.click(screen.getByRole('button', { name: 'Tickets de la organización' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por servicio' }), 'conversion')
  expect(screen.getByText('Pantalla resuelta')).toBeVisible()
  expect(screen.queryByText('Error al entrar')).not.toBeInTheDocument()
})

it('lets employees follow a published organization case without exposing private conversations', async () => {
  const user = userEvent.setup()
  const onFollow = vi.fn().mockResolvedValue(undefined)
  const shared = { ...tickets[0]!, subject: 'Problema compartido', messages: [
    { id: 'notice', sender: 'support' as const, body: 'Estamos investigando el servicio', sentAt: '2026-12-29T18:00:00Z' },
  ] }
  const props = {
    locale: 'es' as const, tickets: [], onCreate: vi.fn(), onReply: vi.fn(),
    sharedView: { tickets: [{ ticket: shared, following: false }], onFollow },
  }
  const { rerender } = render(<SupportWorkspace {...props} />)

  await user.click(screen.getByRole('button', { name: 'Casos compartidos' }))
  await user.click(screen.getByRole('button', { name: /problema compartido/i }))
  expect(screen.getByText('Estamos investigando el servicio')).toBeVisible()
  expect(screen.queryByRole('textbox', { name: 'Tu respuesta' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Seguir caso' }))
  expect(onFollow).toHaveBeenCalledWith('1', true)
  rerender(<SupportWorkspace {...props} sharedView={{ ...props.sharedView, tickets: [{ ticket: shared, following: true }] }} />)
  expect(screen.getByRole('button', { name: 'Dejar de seguir' })).toBeVisible()
})
