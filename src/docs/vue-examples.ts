// These examples combine files beyond a single component's registry closure.
const groupedMenu={en:'Menu with a button group',tr:'Düğme grubu içeren menü'}
export const fullLibraryExamples:Record<string,{en:string;tr:string}>={
 'button-group':groupedMenu,
 'dropdown-menu':groupedMenu,
 menu:groupedMenu,
 tabs:{en:'Tabs with the animated counter',tr:'Hareketli sayaçlı Tabs'},
 dialog:{en:'Dialog with Checkbox',tr:'Checkbox içeren Dialog'},
 card:{en:'Card with form controls',tr:'Form kontrolleri içeren Card'},
}
// The single-component registry includes these modules, but not the full index.
const toastImports = [
 "import GlassButton from '@/components/liquid-glass/GlassButton.vue'",
 "import GlassToaster from '@/components/liquid-glass/GlassToaster.vue'",
 "import { toast } from '@/components/liquid-glass/toast'",
]
type Example = { imports:string|string[]; setup?:string; markup:string }
const examples:Record<string,Example>={
 button:{imports:["import GlassButton from '@/components/liquid-glass/GlassButton.vue'"],setup:"const saved = ref(false)",markup:`<GlassButton :action="async () => { saved = !saved }">
  {{ saved ? 'Saved' : 'Save' }}
</GlassButton>`},
 'action-button':{imports:["import { GlassActionButton } from '@/components/liquid-glass/GlassActionButton'"],setup:"const publish = () => new Promise<void>(resolve => setTimeout(resolve, 400))",markup:`<GlassActionButton
  label="Publish" pending-label="Publishing…" success-label="Published"
  :on-action="publish"
/>`},
 tabs:{imports:["import GlassTabs from '@/components/liquid-glass/GlassTabs.vue'"],setup:"const view = ref('week')\nconst options = [{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]",markup:`<GlassTabs v-model="view" aria-label="View" :options="options" />`},
 badge:{imports:["import { GlassBadge } from '@/components/liquid-glass/GlassBadge'"],markup:`<GlassBadge text="New" dot-color="#ffd60a" class="bg-rose-600" />`},
 card:{imports:["import GlassCard from '@/components/liquid-glass/GlassCard.vue'"],markup:`<GlassCard class="w-64 max-w-full p-5">
  <h3 class="font-semibold">Glass Card</h3>
  <p class="mt-2 text-sm">Frosted glass with a refracting rim.</p>
</GlassCard>`},
 'slide-to-confirm':{imports:["import { GlassSlideToConfirm } from '@/components/liquid-glass/GlassSlideToConfirm'"],setup:"const send = () => new Promise<void>(resolve => setTimeout(resolve, 1400))",markup:`<GlassSlideToConfirm
  size="xl" label="Send" pending-label="Sending" success-label="Sent"
  :on-confirm="send" :reset-after="2600" class="max-w-64"
/>`},
 'button-group':{imports:["import { GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator } from '@/components/liquid-glass/GlassButtonGroup'"],markup:`<GlassButtonGroup aria-label="Message actions">
  <GlassButtonGroupItem>Archive</GlassButtonGroupItem>
  <GlassButtonGroupSeparator />
  <GlassButtonGroupItem reveal="Undo">↶</GlassButtonGroupItem>
</GlassButtonGroup>`},
 slider:{imports:["import RangeSlider from '@/components/liquid-glass/controls/GlassRangeSlider.vue'"],setup:'const volume = ref(50)',markup:`<RangeSlider v-model="volume" label="Volume" :min="0" :max="100" />`},
 switch:{imports:["import Switch from '@/components/liquid-glass/controls/GlassSwitch.vue'"],setup:'const enabled = ref(false)',markup:`<Switch v-model="enabled" label="Notifications" />`},
 checkbox:{imports:["import Checkbox from '@/components/liquid-glass/controls/GlassCheckbox.vue'"],setup:'const checked = ref(true)',markup:`<Checkbox v-model="checked" label="Remember this device" />`},
 select:{imports:["import GlassSelect from '@/components/liquid-glass/GlassSelect.vue'"],setup:"const role = ref<string | null>(null)\nconst roles = [{ value: 'admin', label: 'Admin' }, { value: 'editor', label: 'Editor' }]",markup:`<GlassSelect v-model="role" label="Role" placeholder="Pick a role" :options="roles" />`},
 'dropdown-menu':{imports:["import GlassDropdownMenu from '@/components/liquid-glass/GlassDropdownMenu'"],setup:"const items = [{ id: 'share', label: 'Share' }, { id: 'rename', label: 'Rename' }]",markup:`<GlassDropdownMenu label="Actions" :items="items" over="center" />`},
 menu:{imports:["import GlassMenu from '@/components/liquid-glass/GlassMenu.vue'"],setup:"const items = [{ id: 'move', kind: 'sub' as const, label: 'Move to…', items: [{ id: 'archive', label: 'Archive' }] }]",markup:`<GlassMenu label="Actions" :items="items" side="bottom" />`},
 popover:{imports:["import GlassPopover from '@/components/liquid-glass/GlassPopover.vue'"],markup:`<GlassPopover label="Details">
  <h3 class="font-semibold">Project details</h3>
  <p>The pane grows out of its trigger.</p>
  <template #close>Done</template>
</GlassPopover>`},
 dialog:{imports:["import GlassDialog from '@/components/liquid-glass/GlassDialog.vue'","import GlassButton from '@/components/liquid-glass/GlassButton.vue'"],markup:`<GlassDialog trigger="Open dialog" title="Save your changes?" description="Choose how to proceed.">
  <template #footer="{ close }">
    <GlassButton material="tinted" class="bg-blue-600 text-white" @click="close">Save</GlassButton>
  </template>
  <template #close>Cancel</template>
</GlassDialog>`},
 input:{imports:["import GlassInput from '@/components/liquid-glass/GlassInput.vue'"],setup:"const domain = ref('')",markup:`<GlassInput v-model="domain" aria-label="Website" placeholder="your-site">
  <template #start>https://</template>
  <template #end>.com</template>
</GlassInput>`},
 search:{imports:["import GlassSearch from '@/components/liquid-glass/GlassSearch.vue'"],setup:"const layers = [{ value: 'people', label: 'People', items: [{ value: 'ada', label: 'Ada Lovelace' }] }, { value: 'cities', label: 'Cities', items: [{ value: 'tokyo', label: 'Tokyo' }] }]",markup:`<GlassSearch label="Search" placeholder="People or places" :layers="layers" />`},
 accordion:{imports:["import GlassAccordion from '@/components/liquid-glass/GlassAccordion.vue'"],setup:"const open = ref<string | string[]>()\nconst items = [{ value: 'style', label: 'Appearance', description: 'Set your theme.' }, { value: 'notice', label: 'Notifications', description: 'Choose when to be notified.' }]",markup:`<GlassAccordion v-model="open" :items="items" variant="pills" />`},
 toast:{imports:toastImports,markup:`<GlassButton size="lg" @click="toast('Changes saved', { description: 'Your changes are ready.' })">
  Notify
</GlassButton>
<GlassToaster />`},
 'date-reel':{imports:["import GlassDateReel from '@/components/liquid-glass/GlassDateReel.vue'"],setup:"const date = ref('2026-12-14T09:30')",markup:`<GlassDateReel v-model="date" aria-label="Send at" :minute-step="5" :hour-cycle="24" />`},
 sweep:{imports:["import { sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'"],setup:`const control = ref<HTMLElement>()
const turned = ref(false)
const change = () => { turned.value = !turned.value }
function turn() {
  const host = control.value?.querySelector('button')
  if (!host || !sweepPage({ ...sweepFrom(host, 'center'), work: Promise.resolve(), change })) change()
}`,markup:`<div ref="control">
  <button type="button" @click="turn">{{ turned ? 'Turn back' : 'Turn page' }}</button>
</div>`},
 carousel:{imports:["import GlassCarousel from '@/components/liquid-glass/GlassCarousel.vue'"],setup:"const slides = [{ id: 'first', title: 'Morning' }, { id: 'second', title: 'Night' }]",markup:`<GlassCarousel :slides="slides" fade />`},
}
const originalHeroes:Record<string,Example>={
 'glass-action-button-reset':{
  imports:examples['action-button'].imports,
  setup:`const failNext = ref(false)
async function publish() {
  const fail = failNext.value
  failNext.value = false
  await new Promise<void>(resolve => setTimeout(resolve, 400))
  if (fail) throw new Error('Publish failed')
}`,
  markup:`<div class="flex flex-col items-start gap-3">
  <label><input v-model="failNext" type="checkbox" /> Fail next request</label>
  <GlassActionButton
    label="Publish" pending-label="Publishing…" success-label="Published"
    error-label="Retry" :on-action="publish" :reset-after="1800"
  />
</div>`,
 },
 'glass-card-widgets':{
  imports:[
   "import GlassCard from '@/components/liquid-glass/GlassCard.vue'",
   "import Switch from '@/components/liquid-glass/controls/GlassSwitch.vue'",
   "import Checkbox from '@/components/liquid-glass/controls/GlassCheckbox.vue'",
   "import RangeSlider from '@/components/liquid-glass/controls/GlassRangeSlider.vue'",
  ],
  setup:`const widgetOn = ref(true)
const checked = ref(true)
const brightness = ref(42)`,
  markup:`<div class="grid w-full max-w-sm grid-cols-1 gap-3 min-[24rem]:grid-cols-2">
  <GlassCard class="flex flex-col justify-between gap-3 p-3 min-[24rem]:aspect-square sm:p-4">
    <h3 class="font-semibold">Connectivity</h3>
    <Switch v-model="widgetOn" label="Wi-Fi" />
  </GlassCard>
  <GlassCard class="flex flex-col justify-between gap-3 p-3 min-[24rem]:aspect-square sm:p-4">
    <h3 class="font-semibold">Sound</h3>
    <Checkbox v-model="checked" label="Alerts" />
  </GlassCard>
  <GlassCard class="col-span-full flex items-center gap-3.5 p-3.5 sm:gap-5 sm:p-5">
    <RangeSlider v-model="brightness" label="Brightness" start-icon="sun" :show-value="false" />
  </GlassCard>
</div>`,
 },
 'glass-toast-types':{
  imports:toastImports,
  setup:`const types = ['success', 'info', 'warning', 'error'] as const
function upload() {
  // Replace this short simulation with your own upload promise.
  const work = new Promise<void>(done => setTimeout(done, 400))
  void toast.promise(work, {
    loading: 'Uploading photos…',
    success: { title: 'Photos uploaded', description: '12 photos added to Summer trip' },
    error: 'Upload failed',
  }).catch(() => {})
}`,
  markup:`<GlassButton v-for="type in types" :key="type"
  @click="toast.add({ type, title: type[0].toUpperCase() + type.slice(1) })">
  {{ type[0].toUpperCase() + type.slice(1) }}
</GlassButton>
<GlassButton @click="upload">Promise</GlassButton>
<GlassToaster side="bottom" />`,
 },
 'glass-toast-custom':{
  imports:toastImports,
  setup:`const status = ref('')
function message() {
  toast('New message', {
    description: 'A new message from the design team.',
    action: { label: 'Reply', onAction: () => { status.value = 'Replying to the design team' } },
  })
}`,
  markup:`<GlassButton @click="message">New message</GlassButton>
<span v-if="status" role="status">{{ status }}</span>
<GlassToaster side="bottom" align="center" />`,
 },
 'glass-tabs-basic':{
  imports:'GlassCounter, GlassTabs',
  setup:`const range = ref('week')
const distance: Record<string, number> = { day: 8.4, week: 52.1, month: 214, year: 2480 }
const options = Object.keys(distance).map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))`,
  markup:`<div class="flex flex-col items-center gap-8">
  <div class="text-center">
    <p class="text-6xl font-semibold tabular-nums">
      <GlassCounter :value="distance[range]" locales="en-US" /> km
    </p>
    <p>Distance this {{ range }}</p>
  </div>
  <GlassTabs v-model="range" aria-label="Range" :options="options" />
</div>`,
 },
 'glass-slide-to-confirm-mirror':{
  imports:examples['slide-to-confirm'].imports,
  markup:`<div class="flex w-full max-w-72 flex-col gap-3">
  <button type="button" class="h-24 rounded-full bg-orange-500 text-xl font-semibold text-orange-950">Snooze</button>
  <GlassSlideToConfirm
    label="Slide to stop" size="xl" :fill="false" mirror class="max-[23rem]:text-base!"
    success-label="Stopped" :reset-after="2600"
    fill-class-name="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
    :on-confirm="() => {}"
  >
    <template #icon><span class="size-7 rounded-md bg-current" /></template>
  </GlassSlideToConfirm>
</div>`,
 },
 'glass-dialog-basic':{
  imports:["import GlassDialog from '@/components/liquid-glass/GlassDialog.vue'"],
  setup:`const name = ref('Spring launch')
const open = ref(false)
const field = ref<HTMLInputElement>()
function focusName(event: Event) {
  if (!field.value) return
  event.preventDefault()
  field.value.focus({ preventScroll: true })
  field.value.select()
}
function save() {
  if (!field.value) return
  name.value = field.value.value.trim()
  open.value = false
}`,
  markup:`<GlassDialog v-model:open="open" :trigger="name" title="Rename Board"
  description="Everyone on the team will see the new name." @open-auto-focus="focusName">
  <form @submit.prevent="save">
    <input ref="field" aria-label="Board name" :value="name" required pattern=".*\\S.*" title="Enter a board name" autocomplete="off" />
    <button type="button" @click="open = false">Cancel</button>
    <button type="submit">Save</button>
  </form>
</GlassDialog>`,
 },
 'glass-dialog-inline':{
  imports:["import GlassDialog from '@/components/liquid-glass/GlassDialog.vue'"],
  setup:`const copied = ref(false)`,
  markup:`<div class="relative isolate grid h-[26rem] place-items-center overflow-clip rounded-[28px]">
  <GlassDialog :trigger="copied ? 'Link copied' : 'Share album'" inline :modal="false" trap-focus
    title="Share This Album" description="Anyone with the link can see all 8 photos.">
    <template #footer="{ close }">
      <button type="button" @click="close">Not Now</button>
      <button type="button" @click="copied = true; close()">Copy Link</button>
    </template>
  </GlassDialog>
</div>`,
 },
 'glass-dialog-alert':{
  imports:'Checkbox, GlassButton, GlassDialog',
  setup:`const open = ref(false)
const emptied = ref(false)
const suppress = ref(false)
const skip = ref(false)
function start() {
  if (emptied.value) emptied.value = false
  else if (skip.value) emptied.value = true
  else open.value = true
}
function confirm(close: () => void) {
  emptied.value = true
  skip.value = suppress.value
  close()
}`,
  markup:`<GlassButton @click="start">{{ emptied ? 'Put them back' : 'Empty Trash' }}</GlassButton>
<GlassDialog v-model:open="open" trigger="" :show-trigger="false" alert title="Empty the trash?"
  description="Three boards will be deleted for good. You can’t undo this.">
  <Checkbox v-model="suppress" label="Don’t ask again" />
  <template #close>Cancel</template>
  <template #footer="{ close }">
    <button type="button" @click="confirm(close)">Empty Trash</button>
  </template>
</GlassDialog>`,
 },
 'glass-dialog-stack':{
  imports:examples.dialog.imports,
  setup:`const open = ref(false)
const result = ref('')
function choose(message: string, close: () => void) {
  result.value = message
  close()
}`,
  markup:`<GlassButton @click="result ? result = '' : open = true">{{ result || 'Close Draft' }}</GlassButton>
<GlassDialog v-model:open="open" trigger="" :show-trigger="false" alert stack
  title="Save the changes to “Spring launch”?" description="If you don’t, they will be lost.">
  <template #close>Cancel</template>
  <template #footer="{ close }">
    <button type="button" @click="choose('Saved and closed', close)">Save</button>
    <button type="button" @click="choose('Closed without saving', close)">Don’t Save</button>
  </template>
</GlassDialog>`,
 },

}
// Installation and layout guides use the whole library, not the Button registry.
const guideExample:Example={...examples.button,imports:'GlassButton'}
export function vueExampleFor(slug:string, variant?:string){
 let e=(variant && originalHeroes[variant])||examples[slug]||guideExample
 if(variant==='glass-button-group-split'||variant==='glass-dropdown-menu-group'||(slug==='menu'&&variant==='glass-button-group-basic')){
  e={
   imports:'GlassMenu, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator',
   setup:"const action = ref('')\nconst items = [{ id: 'edit', label: 'Edit', action: () => { action.value = 'Edit' } }]",
   markup:`<GlassMenu label="More" opening="${slug==='menu'?'grow':'morph'}" :items="items">
  <template #anchor="{ trigger }">
    <GlassButtonGroup aria-label="Message actions">
      <GlassButtonGroupItem @click="action = 'Archive'">Archive</GlassButtonGroupItem>
      <GlassButtonGroupSeparator />
      <component :is="trigger" as-child><GlassButtonGroupItem aria-label="More">⋯</GlassButtonGroupItem></component>
    </GlassButtonGroup>
  </template>
</GlassMenu>
<span role="status">{{ action }}</span>`,
  }
 }
 if(variant==='glass-menu-sides')e={...examples.menu,setup:examples.menu.setup+"\nconst sides = ['top','right','bottom','left'] as const",markup:'<GlassMenu v-for="side in sides" :key="side" :label="side" :items="items" :side="side" />'}
 if(variant==='glass-button-link')e={imports:examples.button.imports,markup:'<GlassButton as-child><a href="/docs">Open docs</a></GlassButton>'}
 if(variant==='glass-button-group-vertical')e={...e,markup:e.markup.replace('<GlassButtonGroup ', '<GlassButtonGroup orientation="vertical" ')}
 if(variant==='glass-button-tinted')e={...e,markup:e.markup.replace('<GlassButton ', '<GlassButton material="tinted" class="bg-sky-700 text-white" ')}
 if(slug==='tabs'&&variant?.includes('vertical'))e={...e,markup:e.markup.replace('v-model="view"','v-model="view" orientation="vertical"')}
 if(slug==='accordion'&&variant?.includes('tiles'))e={...e,markup:e.markup.replace('variant="pills"','variant="tiles"')}
 if(slug==='slider'&&variant?.includes('colors'))e={...e,markup:e.markup.replace('label="Volume"','label="Volume" color="#b355d5"')}
 if(slug==='switch'&&variant==='switch-colors')e={...e,markup:e.markup.replace('label="Notifications"','label="Notifications" color="#18ab7d"')}
 if(slug==='dialog'&&variant?.includes('alert')&&!originalHeroes[variant])e={...e,markup:e.markup.replace('trigger="Open dialog"','trigger="Open alert" alert')}
 const modules=Array.isArray(e.imports)?e.imports.join('\n'):`import { ${e.imports} } from '@/components/liquid-glass'`
 const imports=[e.setup?.includes('ref')?"import { ref } from 'vue'":'',modules].filter(Boolean).join('\n')
 return ['<script setup lang="ts">',imports,e.setup?'\n'+e.setup:'','</'+'script>','', '<template>',e.markup.split('\n').map(line=>'  '+line).join('\n'),'</template>'].filter((line,i)=>line||i!==2).join('\n')
}
