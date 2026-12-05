import { useEffect, useState } from 'react'

/** Input types that open a picker or nothing at all, never the keyboard. */
const NO_KEYBOARD = new Set([
  'checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image', 'hidden',
  'date', 'time', 'datetime-local', 'month', 'week',
])

/** Whether focus on this element brings up the phone's keyboard. A date field
 *  opens a picker, and after the picker closes the field keeps its focus, so
 *  counting it would hide the bottom bar until something else was tapped. */
export function isTextField(el: Element | null): boolean {
  if (el instanceof HTMLTextAreaElement) return !el.readOnly
  if (el instanceof HTMLInputElement) return !el.readOnly && !NO_KEYBOARD.has(el.type)
  return false
}

/** A keyboard takes well over this much height; a browser's toolbar sliding
 *  in or out takes less. */
const KEYBOARD_MIN_PX = 150

/**
 * True while the person is typing: a text field has focus and the keyboard,
 * where it can be seen, is still up. The bottom bar hides then, so it does not
 * ride up on top of the keyboard.
 *
 * Asked of the page rather than remembered from focus events, because a
 * remembered flag is lost in two ways the bar was lost with it:
 * - the focused field leaves the page (the exercise name becomes plain text
 *   once a set is saved), and Firefox sends no focusout for that;
 * - the keyboard is put away with the back gesture, and the field keeps focus.
 */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false)

  useEffect(() => {
    const vv = window.visualViewport
    // The visible height, unzoomed. Its tallest value is the page with no
    // keyboard; it starts over when the width changes (the phone turned).
    const visible = () => (vv ? vv.height * vv.scale : window.innerHeight)
    let tallest = visible()
    let width = window.innerWidth
    // The keyboard went away while a field kept its focus.
    let keyboardDown = false

    const update = () => {
      const now = isTextField(document.activeElement) && !keyboardDown
      setTyping(now)
      if (now) watch.observe(document.body, { childList: true, subtree: true })
      else watch.disconnect()
    }
    // Only while typing: a focused field taken off the page.
    const watch = new MutationObserver(() => {
      if (!isTextField(document.activeElement)) update()
    })

    const onFocusIn = () => { keyboardDown = false; update() }
    // Focus may be on its way to another field, which is known only after
    // this event, so look once it has landed.
    const onFocusOut = () => { window.setTimeout(update, 0) }
    const onResize = () => {
      const h = visible()
      if (window.innerWidth !== width) { width = window.innerWidth; tallest = h }
      tallest = Math.max(tallest, h)
      keyboardDown = tallest - h < KEYBOARD_MIN_PX
      update()
    }

    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    vv?.addEventListener('resize', onResize)
    window.addEventListener('resize', onResize)
    return () => {
      watch.disconnect()
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      vv?.removeEventListener('resize', onResize)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return typing
}
