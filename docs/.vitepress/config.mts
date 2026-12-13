import { defineConfig } from 'vitepress'

const basePath = process.env.VITEPRESS_BASE ?? '/docs/'

export default defineConfig({
  lang: 'en-US',
  title: 'QuorumWorks Documentation',
  description: 'Guides for setting up and managing QuorumWorks elections.',
  base: basePath,
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: `${basePath}favicon.svg` }]],
  outDir: process.env.VITEPRESS_OUT_DIR ?? '../site/public/docs',
  cleanUrls: true,
  themeConfig: {
    siteTitle: 'QuorumWorks',
    logo: '/quorumworks-mark.svg',
    nav: [
      { text: 'Home', link: '/' },
      {
        text: 'Getting Started',
        items: [
          { text: 'Features', link: '/getting-started/features' },
          {
            text: 'Self Hosting',
            items: [
              { text: 'Docker', link: '/getting-started/self-hosting/docker' },
              { text: 'Linode', link: '/getting-started/self-hosting/linode' },
              {
                text: 'Cloudflare Workers',
                link: '/getting-started/self-hosting/cloudflare-workers',
              },
            ],
          },
          {
            text: 'Configuration',
            items: [
              { text: 'Email Providers', link: '/getting-started/configuration/email-providers' },
              {
                text: 'Supported Databases',
                link: '/getting-started/configuration/supported-databases',
              },
              {
                text: 'Environment Variables',
                link: '/getting-started/configuration/environment-variables',
              },
            ],
          },
        ],
      },
      {
        text: 'Elections',
        items: [
          { text: 'Creating an election', link: '/elections/creating-an-election' },
          { text: 'Importing addresses', link: '/elections/importing-addresses' },
          { text: 'Setting up proxies', link: '/elections/setting-up-proxies' },
          { text: 'Check-in process', link: '/elections/check-in-process' },
          { text: 'Sharing election codes', link: '/elections/sharing-election-codes' },
          { text: 'Quorum requirement', link: '/elections/quorum-requirement' },
          { text: 'Closing an election', link: '/elections/closing-an-election' },
        ],
      },
      {
        text: 'Examples',
        items: [
          { text: 'In person meetings', link: '/examples/in-person-meetings' },
          { text: 'Online meetings', link: '/examples/online-meetings' },
          { text: 'Offline / Mail In Votes', link: '/examples/offline-mail-in-votes' },
        ],
      },
      { text: 'Development', link: '/development/' },
      { text: 'Ko-fi', link: 'https://ko-fi.com/marcellobachechi' },
    ],
    sidebar: [
      {
        text: 'Getting Started',
        items: [
          { text: 'Features', link: '/getting-started/features' },
          {
            text: 'Self Hosting',
            items: [
              { text: 'Docker', link: '/getting-started/self-hosting/docker' },
              { text: 'Linode', link: '/getting-started/self-hosting/linode' },
              {
                text: 'Cloudflare Workers',
                link: '/getting-started/self-hosting/cloudflare-workers',
              },
            ],
          },
          {
            text: 'Configuration',
            items: [
              { text: 'Email Providers', link: '/getting-started/configuration/email-providers' },
              {
                text: 'Supported Databases',
                link: '/getting-started/configuration/supported-databases',
              },
              {
                text: 'Environment Variables',
                link: '/getting-started/configuration/environment-variables',
              },
            ],
          },
        ],
      },
      {
        text: 'Elections',
        items: [
          { text: 'Creating an election', link: '/elections/creating-an-election' },
          { text: 'Importing addresses', link: '/elections/importing-addresses' },
          { text: 'Setting up proxies', link: '/elections/setting-up-proxies' },
          { text: 'Check-in process', link: '/elections/check-in-process' },
          { text: 'Sharing election codes', link: '/elections/sharing-election-codes' },
          { text: 'Quorum requirement', link: '/elections/quorum-requirement' },
          { text: 'Closing an election', link: '/elections/closing-an-election' },
        ],
      },
      {
        text: 'Examples',
        items: [
          { text: 'In person meetings', link: '/examples/in-person-meetings' },
          { text: 'Online meetings', link: '/examples/online-meetings' },
          { text: 'Offline / Mail In Votes', link: '/examples/offline-mail-in-votes' },
        ],
      },
      { text: 'Development', link: '/development/' },
      { text: 'Local development', link: '/development/local-development' },
      { text: 'Database drivers', link: '/development/database-drivers' },
      { text: 'Email and API logs', link: '/development/email-and-logs' },
      { text: 'Contributing', link: '/development/contributing' },
      { text: 'License', link: '/development/license' },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/QuorumWorks/quorum-works-core' }],
    footer: {
      message:
        'QuorumWorks is open source software. Support development on <a href="https://ko-fi.com/marcellobachechi">Ko-fi</a>.',
      copyright: 'Released under the MIT License.',
    },
  },
})
