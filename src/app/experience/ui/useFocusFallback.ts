import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * A button that disappears once pressed drops the keyboard focus to <body>; this hands it to `ref`
 * when `state` changes. Only if the focused element really disappeared: a page load, or a click
 * that focused nothing (Safari), must not move the focus or scroll the page.
 */
export function useFocusFallback(ref: RefObject<HTMLElement | null>, state: string): void {
  const lastFocused = useRef<Element | null>(null)
  useEffect(() => {
    const remember = (event: FocusEvent) => {
      lastFocused.current = event.target instanceof Element ? event.target : null
    }
    document.addEventListener('focusin', remember)
    return () => document.removeEventListener('focusin', remember)
  }, [])

  const lastState = useRef(state)
  useLayoutEffect(() => {
    if (lastState.current === state) return
    lastState.current = state
    const isLost = document.activeElement === document.body && !lastFocused.current?.isConnected
    if (isLost && lastFocused.current) ref.current?.focus()
  }, [ref, state])
}
