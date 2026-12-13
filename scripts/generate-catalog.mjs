import { mkdirSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { readFileSync } from 'node:fs'
const raw = readFileSync(new URL('../src/docs/content.ts', import.meta.url), 'utf8')
const {outputText} = ts.transpileModule(raw, {compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}})
const {CATALOG,PAGES,RELEASES,VERSION} = await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'))
const data = new URL('../src/docs/data/',import.meta.url)
mkdirSync(data,{recursive:true})
const write=(filename,value)=>writeFileSync(new URL(filename,data),JSON.stringify(value,null,2)+'\n')
write('catalog.json',CATALOG.map(({slug,title,name,description,signature})=>({slug,title,name,description,signature})))
write('navigation.json',PAGES.map(({slug,title,group})=>({slug,title,group})))
write('releases.json',RELEASES)
write('version.json',VERSION)
for(const page of PAGES)write(page.slug+'.json',page)
