/// <reference types="vite/client" />
import { registerPlugin,type LocalPlugin } from '@/core/plugins/registry'
// Source-level development plugins are trusted code reviewed with the app.
// Adding a src/plugins/<name>/plugin.ts file registers contributions on rebuild.
const modules=import.meta.glob<{default:LocalPlugin}>('./*/plugin.ts',{eager:true})
for(const module of Object.values(modules))registerPlugin(module.default)
