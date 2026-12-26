import Components from 'unplugin-vue-components/vite'
import { VantResolver } from '@vant/auto-import-resolver'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['@pinia/nuxt'],
  css: ['~/assets/css/vant-override.css'],
  build: {
    transpile: ['vant'],
  },
  vite: {
    plugins: [
      Components({
        dirs: [],
        dts: false,
        resolvers: [VantResolver()],
      }),
    ],
  },
})
