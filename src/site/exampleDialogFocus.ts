// The focus trap suppresses scrolling on open and wrap. Reveal the example's
// chosen action, without moving focus or losing the rename field's selection.
function show(action:Element|null){
 if(action instanceof HTMLElement&&action===document.activeElement&&action.matches(':focus-visible'))
  action.scrollIntoView({block:'nearest',inline:'nearest'})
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
