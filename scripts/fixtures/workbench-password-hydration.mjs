import { createSSRApp, h, reactive } from 'vue'
import { GlassPasswordInput } from '../../packages/vue/dist/index.js'

// Deliberately synthetic. Never echo it into logs or assertion values.
const initial = 'synthetic-ssr-fixture-initial'
export function passwordFixture() {
  const state = reactive({value:initial})
  const app = createSSRApp({render:()=>h('form', {id:'fixture-form'}, [
    h(GlassPasswordInput,{id:'fixture-password','aria-label':'Fixture password',name:'fixture-secret',required:true,
      autocomplete:'new-password', value:'synthetic-raw-attribute', modelValue:state.value,
      'onUpdate:modelValue':value=>{state.value=value}}),
    h('button',{type:'reset'},'Reset'),
  ])})
  return {
    app,
    compare(field) {
      const value = field.value
      return {
        hasValue: value !== '',
        isInitial: state.value === initial,
        matchesModel: state.value === value,
        matchesForm: new FormData(field.form).get('fixture-secret') === value,
      }
    },
  }
}

if(typeof window !== 'undefined') {
  const fixture=passwordFixture()
  window.passwordHydration = {
    hydrate: ()=>fixture.app.mount('#root'),
    compare: ()=>fixture.compare(document.querySelector('#fixture-password')),
  }
}
