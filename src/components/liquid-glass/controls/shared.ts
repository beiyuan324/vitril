import { computed, onMounted, onScopeDispose, shallowRef, type Ref } from 'vue'

export type Theme = 'light' | 'dark'

// Vue matches aria-label, aria-labelledby and aria-describedby to these
// camelized props, keeping them off the non-interactive layout wrapper.
export type ToggleText = {
  label?: string
  description?: string
  ariaLabel?: string
  ariaLabelledby?: string
  ariaDescribedby?: string
}
export function useToggleText(props: ToggleText, id: string) {
  return computed(() => {
    const labelledBy = props.ariaLabelledby || undefined
    const label = props.ariaLabel || (labelledBy ? undefined : props.label || props.description || undefined)
    // The visible description is part of the optional label. When that
    // label is absent, its text can name the button but its id doesn't exist.
    const detail = props.label && props.description ? id + '-description' : undefined
    const describedBy = [props.ariaDescribedby, detail].filter(Boolean).join(' ') || undefined
    return { label, labelledBy, describedBy }
  })
}

// Native fieldsets suppress activation, but not pointer events on custom
// tracks. Observe only actual ancestor groups, excluding their first legend.
export function useFieldsetDisabled(element: Readonly<Ref<HTMLElement | null | undefined>>, trackLegends = false) {
  const disabled = shallowRef(false)
  let observer: MutationObserver | undefined
  onMounted(() => {
    const target = element.value
    if (!target) return
    const groups: HTMLFieldSetElement[] = []
    for (let group = target.closest('fieldset'); group; group = group.parentElement?.closest('fieldset') ?? null) {
      if (trackLegends || !group.querySelector(':scope > legend')?.contains(target)) groups.push(group)
    }
    if (!groups.length) return
    const update = () => {
      disabled.value = groups.some(group => group.disabled && (!trackLegends || !group.querySelector(':scope > legend')?.contains(target)))
    }
    update()
    const legend = (nodes: NodeList) => Array.from(nodes).some(node => node instanceof HTMLLegendElement)
    observer = new MutationObserver(records => {
      if (!trackLegends || records.some(record => record.type === 'attributes' || legend(record.addedNodes) || legend(record.removedNodes))) update()
    })
    for (const group of groups) observer.observe(group, { attributes: true, attributeFilter: ['disabled'], childList: trackLegends })
  })
  onScopeDispose(() => observer?.disconnect())
  return disabled
}
