// The focus trap suppresses scrolling on open and wrap. Reveal the example's
// chosen action, without moving focus or losing the rename field's selection.
function show(action:Element|null){
 if(!(action instanceof HTMLElement)||action!==document.activeElement||!action.matches(':focus-visible'))return
 // Nearest does nothing if a magnified input spans both visible edges.
 const wide=action instanceof HTMLInputElement&&window.visualViewport&&action.offsetWidth>window.visualViewport.width
 action.scrollIntoView({block:'nearest',inline:wide?'start':'nearest'})
}
function move(event:FocusEvent){
 const action=event.target
 if(action instanceof HTMLElement)requestAnimationFrame(()=>show(action))
}
// At pinch zoom, the opening scale animation can push the focused edge out
// of the visual viewport again. Ignore animations of controls inside the pane.
function settled(event:AnimationEvent){
 const pane=event.currentTarget
 if(pane===event.target&&pane instanceof HTMLElement&&pane.contains(document.activeElement))show(document.activeElement)
}
export const exampleDialogFocus={
 onOpenAutoFocus({target}:Event){
  if(!(target instanceof HTMLElement))return
  target.addEventListener('focusin',move)
  if((window.visualViewport?.scale??1)>1)target.addEventListener('animationend',settled)
 },
 onCloseAutoFocus({target}:Event){
  if(!(target instanceof HTMLElement))return
  target.removeEventListener('focusin',move)
  target.removeEventListener('animationend',settled)
  requestAnimationFrame(()=>{
   const trigger=document.activeElement
   if(trigger?.matches('button:is([aria-haspopup=dialog],[data-dialog-demo-trigger])'))show(trigger)
  })
 }
}

// Both actions share the slot's scrollport. Listen there so reverse Tab can
// also reveal the close button supplied by the popover itself.
export const vExamplePopoverFocus={
 mounted(node:HTMLElement){node.closest<HTMLElement>('[data-glass-list]')?.addEventListener('focusin',move)},
 beforeUnmount(node:HTMLElement){node.closest<HTMLElement>('[data-glass-list]')?.removeEventListener('focusin',move)}
}
