/** Link to the settle sheet for one debt, coming back to `back` afterwards. */
export function settleHref(groupId: string, from: string, to: string, back: string): string {
  return `/groups/${groupId}/settle?from=${from}&to=${to}&back=${encodeURIComponent(back)}`;
}
