import { createApp } from 'vue'
import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import App from './App.vue'
import router from './router'
import { createQuorumVuetify } from './vuetify'

createApp(App).use(router).use(createQuorumVuetify()).mount('#app')
