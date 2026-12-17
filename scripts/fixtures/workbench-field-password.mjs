import {createApp, h, nextTick, reactive} from 'vue'
import GlassInput from '../../src/components/liquid-glass/GlassInput.vue'
import GlassFormField from '../../src/components/liquid-glass/GlassFormField.vue'
import GlassPasswordInput from '../../src/components/liquid-glass/GlassPasswordInput.vue'
import '../../src/styles.css'

const state = reactive({title:'',password:'',error:'',disabled:false})
window.fieldTest = {
  set:async patch => { Object.assign(state,patch); await nextTick() },
  native:() => {
    const form = document.querySelector('form')
    const password = new FormData(form).get('password')
    return {
      valid:form.checkValidity(),
      // Return only a comparison, never the field value.
      submitted:typeof password === 'string' && password.length > 0 && password === state.password,
    }
  },
}
createApp({render:() => h('form',{class:'p-4 grid gap-3'},[
  h('p',{id:'external-info'},'Shown to administrators only.'),
  h(GlassFormField,{id:'account-title',label:'Account label',required:true,description:'Use a short label.',error:state.error,describedBy:'external-info external-info',announceErrors:true},{
    default: ({attrs,invalid}) => h(GlassInput,{ ...attrs, invalid, name:'label', modelValue:state.title, 'onUpdate:modelValue':value => { state.title = value }}),
  }),
  h('fieldset',{id:'credentials',disabled:state.disabled},[
    h(GlassFormField,{id:'account-password',required:true}, {
      label:() => 'Account password',
      description:() => 'Enter the value from the test setup.',
      default:({attrs}) => h(GlassPasswordInput,{
        ...attrs, name:'password', autocomplete:'new-password', modelValue:state.password,
        'onUpdate:modelValue':value => { state.password = value },
      }),
    }),
  ]),
  h('button',{type:'reset'},'Reset fields'),
])}).mount('#fixture')
