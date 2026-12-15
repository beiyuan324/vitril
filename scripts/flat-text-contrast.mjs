// Passed directly to Playwright's evaluateAll. Only use on labels with flat
// CSS backgrounds: this measures neither images/gradients nor optical effects.
export function flatTextContrast(labels){
 if(!labels.length)return []
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1
 const pixels=canvas.getContext('2d',{willReadFrequently:true})
 // Ask Chromium to resolve modern CSS color values such as oklch() to sRGB.
 const colors=new Map()
 function rgba(color){
  if(colors.has(color))return colors.get(color)
  pixels.clearRect(0,0,1,1)
  pixels.fillStyle=color
  pixels.fillRect(0,0,1,1)
  const [r,g,b,a]=pixels.getImageData(0,0,1,1).data
  const result=[r,g,b,a/255]
  colors.set(color,result)
  return result
 }
 function over(top,bottom,opacity){
  const a=top[3],b=bottom[3]*(1-a)
  if(a+b===0)return [0,0,0,0]
  return [0,1,2].map(i=>(top[i]*a+bottom[i]*b)/(a+b)).concat((a+b)*opacity)
 }
 const luminance=rgb=>rgb.slice(0,3).map(c=>{
  const x=c/255
  return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4
 }).reduce((sum,c,i)=>sum+c*[0.2126,0.7152,0.0722][i],0)
 return labels.map(label=>{
  let foreground=rgba(getComputedStyle(label).color),background=[0,0,0,0]
  for(let node=label;node;node=node.parentElement){
   const style=getComputedStyle(node)
   const layer=rgba(style.backgroundColor),opacity=Number(style.opacity)
   foreground=over(foreground,layer,opacity)
   background=over(background,layer,opacity)
  }
  const white=[255,255,255,1]
  const l1=luminance(over(foreground,white,1)),l2=luminance(over(background,white,1))
  return {label:label.innerText.trim(),ratio:(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)}
 })
}
