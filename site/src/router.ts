import { createRouter, createWebHistory } from 'vue-router'
import { api } from './api'
import HomeView from './views/home/home.vue'
import ElectionView from './views/admin/elections/election.vue'
import SignInView from './views/admin/sign-in/sign-in.vue'
import AuthVerifyView from './views/admin/auth-verify/auth-verify.vue'
import PublicBallotView from './views/ballots/ballot.vue'
import AdminBallotView from './views/admin/ballots/ballot.vue'
import AdminDashboardView from './views/admin/admin.vue'
import CheckInView from './views/check-in/check-in.vue'
import ElectionOfficialResultsView from './views/election-official/results.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomeView },
    { path: '/elections/:id', component: ElectionView },
    { path: '/ballots/:id', component: PublicBallotView },
    { path: '/check-in/:id', component: CheckInView },
    { path: '/election-official/results/:id', component: ElectionOfficialResultsView },
    { path: '/admin', component: AdminDashboardView },
    { path: '/admin/elections/:id/:tab?', component: ElectionView },
    { path: '/admin/ballots/:id', component: AdminBallotView },
    { path: '/admin/sign-in', component: SignInView },
    { path: '/admin/auth/verify', component: AuthVerifyView },
    { path: '/sign-in', redirect: '/admin/sign-in' },
    { path: '/auth/verify', redirect: (to) => ({ path: '/admin/auth/verify', query: to.query }) },
  ],
})

router.beforeEach(async (to) => {
  if (!/^\/admin\/(?:elections\/[^/]+(?:\/|$)|ballots\/[^/]+$)/.test(to.path)) return true
  try {
    const session = await api<{ user: { role: string } | null }>('/auth/me')
    if (session.user?.role === 'admin') return true
  } catch {
    // Redirect to sign-in when the session cannot be loaded.
  }
  return { path: '/admin/sign-in', query: { redirect: to.fullPath } }
})

export default router
