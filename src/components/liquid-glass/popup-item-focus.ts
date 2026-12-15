import { nextTick, useId, watch, type Ref } from 'vue'

const row = '[role=option],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio]'
const enabled = (item: Element) => !item.matches('[data-disabled],[aria-disabled=true]')

// Track the collection only while open. Reka owns normal arrow, typeahead
// and dismissal behavior; we only intervene if a live update orphans focus.
export function usePopupItemFocus(open: Ref<boolean>, rows: () => readonly unknown[]) {
  const listId = useId()
  watch(() => open.value ? rows() : null, async (next, previous) => {
    if (!next || !previous) return
    const list = document.getElementById(listId)
    const panel = list?.closest<HTMLElement>('[role=menu],[role=listbox]')
    const active = document.activeElement
    if (!list || !panel || !(active instanceof HTMLElement) || !(list.contains(active) || panel === active)) return
    const old = Array.from(list.querySelectorAll<HTMLElement>(row))
    const empty = active === panel && !old.some(enabled)
    if (active === panel && !empty) return
    const index = old.findIndex(el => el === active)
    await nextTick()
    if (!open.value || !list.isConnected || panel.closest('[inert],[aria-hidden=true]')) return
    const now = document.activeElement
    if (now !== document.body && now !== panel && now !== active) return
    // Moving a keyed node can blur it even though it survived the update.
    if (!empty && list.contains(active) && enabled(active)) {
      if (now !== active) active.focus()
      return
    }
    const items = Array.from(list.querySelectorAll<HTMLElement>(row))
    const target = items.find((item, i) => i >= index && enabled(item)) ?? items.filter(enabled).at(-1) ?? panel
    target.focus()
  }, {deep:true})
  return listId
}
