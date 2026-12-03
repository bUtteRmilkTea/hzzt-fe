/**
 * The top bar's search pill opens History and asks its search field for focus. A module flag is
 * enough: it is set on the click or shortcut and consumed once by the History screen on mount.
 */
let wanted = false

export function requestHistorySearchFocus(): void {
  wanted = true
}

export function takeHistorySearchFocus(): boolean {
  const was = wanted
  wanted = false
  return was
}
