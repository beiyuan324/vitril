import { onMounted, onScopeDispose, shallowRef, type Ref } from 'vue'

export type Theme = 'light' | 'dark'

// Native fieldsets suppress activation, but not pointer events on custom
// tracks. Observe only actual ancestor groups, excluding their first legend.
export function useFieldsetDisabled(element: Readonly<Ref<HTMLElement | null | undefined>>) {
  const disabled = shallowRef(false)
  let observer: MutationObserver | undefined
  onMounted(() => {
    const target = element.value
    if (!target) return
    const groups: HTMLFieldSetElement[] = []
    for (let group = target.closest('fieldset'); group; group = group.parentElement?.closest('fieldset') ?? null) {
      if (!group.querySelector(':scope > legend')?.contains(target)) groups.push(group)
    }
    if (!groups.length) return
    const update = () => { disabled.value = groups.some(group => group.disabled) }
    update()
    observer = new MutationObserver(update)
    for (const group of groups) observer.observe(group, { attributes: true, attributeFilter: ['disabled'] })
  })
  onScopeDispose(() => observer?.disconnect())
  return disabled
}
