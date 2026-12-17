import type { InjectionKey, Ref } from 'vue'

// Narrow opt-in for the native field owned by GlassPasswordInput. Other
// GlassInput instances (including ones rendered in a slot) keep v-model.
export const passwordInputOwner: InjectionKey<Readonly<Ref<string>>> = Symbol('vitril password input owner')
