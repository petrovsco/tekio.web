import { describe, it, expect, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { isTextField, useTyping } from '../hooks/useTyping'

const field = (type = 'text', readOnly = false) => {
  const el = document.createElement('input')
  el.type = type
  el.readOnly = readOnly
  document.body.appendChild(el)
  return el
}

afterEach(() => { document.body.innerHTML = '' })

describe('isTextField', () => {
  it('counts fields that bring up the keyboard', () => {
    expect(isTextField(field('text'))).toBe(true)
    expect(isTextField(field('number'))).toBe(true)
    expect(isTextField(document.createElement('textarea'))).toBe(true)
  })
  it('leaves out pickers, read-only fields and everything else', () => {
    expect(isTextField(field('date'))).toBe(false)
    expect(isTextField(field('checkbox'))).toBe(false)
    expect(isTextField(field('number', true))).toBe(false)
    expect(isTextField(document.createElement('select'))).toBe(false)
    expect(isTextField(document.body)).toBe(false)
    expect(isTextField(null)).toBe(false)
  })
})

describe('useTyping', () => {
  it('ends when the focused field leaves the page, even with no focusout', async () => {
    const { result } = renderHook(() => useTyping())
    const el = field()
    act(() => el.focus())
    expect(result.current).toBe(true)
    // Firefox sends no focusout for a removed element; swallow jsdom's.
    document.addEventListener('focusout', e => e.stopImmediatePropagation(), { capture: true, once: true })
    await act(async () => { el.remove(); await new Promise(r => setTimeout(r, 0)) })
    expect(result.current).toBe(false)
  })
})
