// Reads declarative knob definitions from the pinned upstream checkout; never runs its scripts.
import ts from 'typescript'
import {readFileSync,writeFileSync} from 'node:fs'
const src='../liquid-glass-react/src/routes/{-$locale}/'
const specs={
 'pull-lab':[['pull-lab','KNOBS','PULL'],['-mirror-knobs','MIRROR_KNOBS','MIRROR']],
 'mirror-lab':[['-mirror-knobs','MIRROR_KNOBS','MIRROR']],
 'light-lab':[['light-lab','KNOBS','LIGHT']],
 'cohesion-lab':[['cohesion-lab','KNOBS','COHESION']],
 'menu-lab':[['menu-lab','SPRING_KNOBS','MENU'],['menu-lab','SHAPE_KNOBS','MENU'],['menu-lab','CONTENT_KNOBS','MENU']],
 'select-lab':[['select-lab','KNOBS','GOOEY'],['select-lab','GLOW_KNOBS','GLOW']],
 'popover-lab':[['popover-lab','WEIGHT_KNOBS','MORPH'],['popover-lab','SHAPE_KNOBS','MORPH'],['popover-lab','DROP_KNOBS','MORPH'],['popover-lab','GLOW_KNOBS','MORPH_GLOW']],
 'sweep-lab':[['sweep-lab','PULL','SWEEP'],['sweep-lab','TIMES','SWEEP'],['sweep-lab','SHAPE','SWEEP']],
 'toast-lab':[['toast-lab','LEAN','GATHER'],['toast-lab','RIPPLE','GATHER'],['toast-lab','COMING','TOAST_ARRIVE'],['toast-lab','GOING','TOAST_LEAVE']],
}
const number=n=>ts.isNumericLiteral(n)?Number(n.text):ts.isPrefixUnaryExpression(n)&&n.operator===ts.SyntaxKind.MinusToken?-number(n.operand):undefined
function literal(node){
 if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return node.text
 return number(node)
}
const output={}
for(const [route,groups] of Object.entries(specs)){
 output[route]=[]
 for(const [file,name,target] of groups){
  const filename=src+file+(file.startsWith('-')?'.ts':'.tsx')
  const ast=ts.createSourceFile(filename,readFileSync(filename,'utf8'),ts.ScriptTarget.Latest,true)
  const statement=ast.statements.filter(ts.isVariableStatement).flatMap(s=>[...s.declarationList.declarations]).find(d=>d.name.getText(ast)===name)
  const array=statement?.initializer
  if(!array||!ts.isArrayLiteralExpression(array))continue
  for(const el of array.elements){
   if(!ts.isObjectLiteralExpression(el))continue
   const data={}
   for(const property of el.properties)if(ts.isPropertyAssignment(property))data[property.name.getText(ast)]=literal(property.initializer)
   if(typeof data.key==='string'&&typeof data.max==='number'&&typeof data.step==='number')output[route].push({target,key:data.key,min:data.min??0,max:data.max,step:data.step,en:data.en??data.key,tr:data.tr??data.key,hintEn:data.hintEn??'',hintTr:data.hintTr??''})
  }
 }
}
writeFileSync('src/site/lab-knobs.json',JSON.stringify(output,null,2)+'\n')
console.log('Mapped',Object.fromEntries(Object.entries(output).map(([k,v])=>[k,v.length])))
