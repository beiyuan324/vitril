import { resolve } from 'node:path'
export const offlineOutput = resolve(process.env.LIQUID_OFFLINE_OUTPUT ?? '../Vitril-Demo.html')
