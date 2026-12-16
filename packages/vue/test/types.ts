import { GlassCounter, REEL, GlassButton, GlassMenu, GlassDropdownMenu, GlassPopover, RangeSlider, type GlassMenuEntry, type GlassRendering } from 'vitril'
import 'vitril/style.css'

const button: InstanceType<typeof GlassButton>['$props'] = { size: 'lg', material: 'clear' }
const slider: InstanceType<typeof RangeSlider>['$props'] = { modelValue: 35, min: 5 }
const overlay: InstanceType<typeof GlassPopover>['$props'] = { label: 'Options', side: 'top' }
const action: GlassMenuEntry = { id: 'x', label: 'Settings' }
const mode: GlassRendering = 'performance'
void [button, slider, overlay, action, mode]
// @ts-expect-error An untyped or overly broad export must fail this contract.
const wrong: InstanceType<typeof RangeSlider>['$props'] = { modelValue: '35' }
void wrong

// Strict declaration regression: Reka's trigger type must not expand Vue's
// internal generic constraints. The forwarding wrapper must require menu props.
type Anchor = NonNullable<InstanceType<typeof GlassMenu>['$slots']['anchor']>
type Trigger = Parameters<Anchor>[0]['trigger']
const acceptsTrigger = (component: Trigger) => component
type Dropdown = InstanceType<typeof GlassDropdownMenu>['$props']
const dropdown: Dropdown = { label: 'More', items: [action], opening: 'grow' }
// @ts-expect-error The menu requires items.
const missing: Dropdown = { label: 'More' }
// @ts-expect-error Labels are strings.
const invalid: Dropdown = { label: 42, items: [] }
void [acceptsTrigger, dropdown, missing, invalid]

const counter: InstanceType<typeof GlassCounter>['$props'] = {
  value: 20, follow: true, locales: ['en-US'], format: { maximumFractionDigits: 2 }, className: 'amount',
}
const easing: readonly [number, number, number, number] = REEL.ease
// @ts-expect-error The public counter must require a numeric value.
const badCounter: InstanceType<typeof GlassCounter>['$props'] = { value: '20' }
void [counter, easing, badCounter]
