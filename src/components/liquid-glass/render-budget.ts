/**
 * Software rasterizers pay the fragment and canvas-copy cost on the CPU. Keep every
 * optical pass, but draw fewer backing pixels only when WebGL reports a known software
 * renderer. Hardware and browsers that hide the renderer get the original raster scale.
 */
export function softwareRenderer(gl:WebGLRenderingContext|WebGL2RenderingContext){
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 const renderer=String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)??'')
 return /swiftshader|llvmpipe|lavapipe|software rasterizer|software adapter/i.test(renderer)
}
export function rendererPixelLimit(gl:WebGLRenderingContext|WebGL2RenderingContext){
 return softwareRenderer(gl)?0.8:2
}
export type GlassRendering = 'performance' | 'optical'
let rendering: GlassRendering = 'performance'

/** Configure before mounting; optical mode is for controlled, benchmarked surfaces. */
export function setGlassRendering(profile: GlassRendering = 'performance') {
 rendering = profile
 if (typeof document !== 'undefined') document.documentElement.dataset.glassProfile = profile
}
export function usesPerformanceGlass() {
 return rendering === 'performance'
}
