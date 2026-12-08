'use client'

import { useId } from 'react'

export type CommunicationThreadOption = Readonly<{
  id: string
  label: string
  detail?: string
}>

export type CommunicationThreadsProps = Readonly<{
  options: readonly CommunicationThreadOption[]
  selectedId?: string
  onSelect(id?: string): void
  copy: Readonly<{ label: string; all: string }>
  className?: string
  optionClassName?: string
  selectedOptionClassName?: string
}>

/** Displays the threads granted by the host and reports the user's navigation intent. */
export function CommunicationThreads({
  options,
  selectedId,
  onSelect,
  copy,
  className,
  optionClassName,
  selectedOptionClassName,
}: CommunicationThreadsProps) {
  const instanceId = useId()
  if (!options.length) return null

  const activeId = options.find(option => option.id === selectedId)?.id
  const optionClass = (active: boolean) => active ? selectedOptionClassName ?? optionClassName : optionClassName

  return <nav aria-label={copy.label} className={className ?? 'afpc-communication-threads'}>
    <button type="button" className={optionClass(activeId === undefined)} aria-pressed={activeId === undefined}
      onClick={() => onSelect(undefined)}>{copy.all}</button>
    {options.map((option, index) => {
      const detailId = option.detail ? `${instanceId}-detail-${index}` : undefined
      return <button key={option.id} type="button" className={optionClass(activeId === option.id)}
        aria-pressed={activeId === option.id} aria-label={option.label} aria-describedby={detailId}
        onClick={() => onSelect(option.id)}>
        {option.label}
        {detailId ? <small id={detailId}>{option.detail}</small> : null}
      </button>
    })}
  </nav>
}
