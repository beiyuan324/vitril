import { createApp, h, nextTick, reactive } from 'vue'
import GlassCombobox from '../../src/components/liquid-glass/GlassCombobox.vue'
import GlassDialog from '../../src/components/liquid-glass/GlassDialog.vue'
import '../../src/styles.css'

const options = [
  { value: 0, label: 'Number zero' },
  { value: '0', label: 'Text zero' },
  { value: '', label: 'Empty key' },
  { value: 'news', label: 'News' },
  { value: 'locked', label: 'Locked category', disabled: true },
]
const state = reactive({ value: 0, query: '', loading: false, external: false,
  reject: false, disabled: false, veto: false, allowCustom: false, externalOptions: options,
  nestedValue: null, submits: 0, events: [] })
const submit = event => { event.preventDefault(); state.submits++ }
const read = () => ({
  value: state.value, query: state.query, nestedValue: state.nestedValue, submits: state.submits,
  entries: [...new FormData(document.querySelector('#owned')).entries()],
  valid: document.querySelector('#owned').checkValidity(),
  events: [...state.events],
})
window.combo = { read, set: async patch => { Object.assign(state, patch); await nextTick() } }
createApp({ render: () => h('main', { class: 'grid gap-4 p-4' }, [
  h('form', { id: 'owned', onSubmit: submit, onReset: e => { if (state.veto) e.preventDefault() } }, [
    h('button', { type: 'submit' }, 'Submit'),
    h('button', { type: 'reset' }, 'Reset'),
  ]),
  h('fieldset', { disabled: state.disabled }, [
    h('legend', 'Category filter'),
    h(GlassCombobox, {
      id: 'category', label: 'Category', name: 'categoryId', form: 'owned', required: true,
      options: state.external ? state.externalOptions : options,
      allowCustom: state.allowCustom, loading: state.loading, filterMode: state.external ? 'external' : 'local',
      modelValue: state.value, query: state.query,
      'onUpdate:modelValue': value => { state.events.push(typeof value + ':' + String(value)); if (!state.reject) state.value = value },
      'onUpdate:query': value => { state.query = value },
    }),
  ]),
  h('button', { id: 'after', type: 'button', class: 'mt-16 justify-self-start' }, 'Next control'),
  h(GlassDialog, { trigger: 'Open workspace dialog', title: 'Workspace dialog', scrollLabel: 'Scrollable settings' }, {
    default: () => [
      h(GlassCombobox, { label: 'Dialog category', options: options,
        modelValue: state.nestedValue, 'onUpdate:modelValue': value => { state.nestedValue = value } }),
      h('div', { style: 'height: 240px' }, 'Other settings'),
      h('button', 'Dialog action'),
    ],
    close: () => 'Close dialog',
  }),
]) }).mount('#fixture')
