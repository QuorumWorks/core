# Site agent guidance

- Use Vue 3, TypeScript, Vuetify, and accessible form controls.
- Keep Vue views and components small and easy to follow. Make each distinct tab or workflow its own focused component, with one-page components in `src/views/<page>/components/` and reusable components shared from `src/components/`.
- Give each dialog its own component file; do not group multiple unrelated dialogs into a shared dialog component.
- Keep route views as layout and navigation containers only. Each admin tab component owns loading, saving, validation, and error handling for its feature; do not put tab data requests or mutations in the election wrapper. The tab should fetch the data it needs when mounted or when its identifying props change. Move reusable workflow logic into focused composables and keep props/events explicit.
- When a view grows beyond a few hundred lines or handles multiple workflows, split it before adding more features. Prefer clear, explicit props and emitted events over deeply coupled component state.
- Keep the UI responsive for an election meeting where voters may use a phone while joining a video call.
- Treat the API as the source of truth for ballot state, voting eligibility, and proxy precedence.
- Do not store voter choices or admin credentials in browser local storage.
- Add or update focused component or browser-level checks with each UI feature slice.
