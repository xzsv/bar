import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { registerSvelteTestPlugin } from './svelte-plugin.ts'

// A real origin so history.pushState works in tests
GlobalRegistrator.register({ url: 'http://localhost/' })
registerSvelteTestPlugin()
