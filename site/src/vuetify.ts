import { createVuetify } from 'vuetify'

export function createQuorumVuetify() {
  return createVuetify({
    defaults: {
      VAlert: { rounded: 'lg', variant: 'outlined' },
      VAutocomplete: { color: 'primary', rounded: 'lg', variant: 'outlined' },
      VSelect: { color: 'primary', rounded: 'lg', variant: 'outlined' },
      VTextarea: { color: 'primary', rounded: 'lg', variant: 'outlined' },
      VTextField: { color: 'primary', rounded: 'lg', variant: 'outlined' },
    },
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
            info: '#1c4c43',
            error: '#a43b36',
          },
        },
      },
    },
  })
}
