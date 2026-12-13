// Arrival constants and spring sampling from upstream Liquid Glass at ce60ac1 (MIT).
export const TOAST_ARRIVE = {wait:.5, from:.8, mass:1, stiffness:256, damping:19.2, haze:40}
export const TOAST_LEAVE = {time:.15, blur:10, scale:1.03}
export const TOAST_LEAD = 48
export function springEasing({mass,stiffness,damping}: {mass:number;stiffness:number;damping:number}){
 const omega=Math.sqrt(Math.max(1,stiffness)/Math.max(.05,mass))
 const zeta=Math.max(.05,damping/(2*Math.sqrt(Math.max(1,stiffness)*Math.max(.05,mass))))
 const time=Math.min(3,Math.max(.15,Math.log(500)/(Math.min(zeta,1)*omega)))
 const at=(t:number)=>{
  if(zeta<1){const wd=omega*Math.sqrt(1-zeta*zeta);return 1-Math.exp(-zeta*omega*t)*(Math.cos(wd*t)+(zeta*omega/wd)*Math.sin(wd*t))}
  return 1-Math.exp(-omega*t)*(1+omega*t)
 }
 const easing='linear('+Array.from({length:25},(_,i)=>i===24?1:Number(at(time*i/24).toFixed(3))).join(',')+')'
 return {time,easing}
}
