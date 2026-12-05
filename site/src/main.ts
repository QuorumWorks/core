import { createApp } from 'vue'
import { createVuetify } from 'vuetify'
import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import App from './App.vue'
import router from './router'

const vuetify = createVuetify({
  theme: {
    defaultTheme: 'quorum',
    themes: {
      quorum: {
        dark: false,
        colors: {
          primary: '#1c4c43',
          secondary: '#dce9df',
          accent: '#bd7439',
          background: '#f6f7f3',
          surface: '#ffffff',
          error: '#a43b36',
        },
      },
    },
  },
})

createApp(App).use(router).use(vuetify).mount('#app')
