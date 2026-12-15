import { nextTick, useId, watch, type Ref } from 'vue'

const row = '[role=option],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio]'
const enabled = (item: Element) => !item.matches('[data-disabled],[aria-disabled=true]')

// A submenu lives in a separate portal. Only follow a reciprocal ARIA
// association to this list; unrelated popups keep their own focus.
async function recoverSubmenu(open: Ref<boolean>, list: HTMLElement, panel: HTMLElement, active: HTMLElement) {
  const sub = active.closest<HTMLElement>('[role=menu][aria-labelledby]')
  const label = sub?.getAttribute('aria-labelledby')
  const trigger = label && document.getElementById(label)
  if (!sub || !trigger || !list.contains(trigger) || trigger.getAttribute('aria-controls') !== sub.id) return

  const old = Array.from(sub.querySelectorAll<HTMLElement>(row))
  const index = old.indexOf(active)
  const parentIndex = Array.from(list.querySelectorAll<HTMLElement>(row)).indexOf(trigger)
  const empty = active === sub && !old.some(enabled)
  await nextTick()
  if (!open.value || !list.isConnected || panel.closest('[inert],[aria-hidden=true]')) return
  const now = document.activeElement
  if (now !== document.body && now !== active && now !== sub) return

  // If the entire group vanished, resume at its old position in the parent.
  const removed = !list.contains(trigger)
  if (!removed) {
    if (!sub.isConnected || trigger.getAttribute('aria-controls') !== sub.id || sub.closest('[inert],[aria-hidden=true]')) return
    if (!empty && sub.contains(active) && enabled(active)) {
      if (now !== active) active.focus()
      return
    }
  }
  const items = Array.from((removed ? list : sub).querySelectorAll<HTMLElement>(row))
  const start = removed ? parentIndex : index
  const target = items.find((item, i) => i >= start && enabled(item)) ?? items.filter(enabled).at(-1) ?? (removed ? panel : sub)
  target.focus()
}

// Track the collection only while open. Reka owns normal arrow, typeahead
// and dismissal behavior; we only intervene if a live update orphans focus.
export function usePopupItemFocus(open: Ref<boolean>, rows: () => readonly unknown[]) {
  const listId = useId()
  watch(() => open.value ? rows() : null, async (next, previous) => {
    if (!next || !previous) return
    const list = document.getElementById(listId)
    const panel = list?.closest<HTMLElement>('[role=menu],[role=listbox]')
    const active = document.activeElement
    if (!list || !panel || !(active instanceof HTMLElement)) return
    if (!list.contains(active) && panel !== active) {
      if (panel.getAttribute('role') === 'menu') await recoverSubmenu(open, list, panel, active)
      return
    }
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
