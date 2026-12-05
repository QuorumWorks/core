import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Email Providers","description":"","frontmatter":{},"headers":[],"relativePath":"getting-started/configuration/email-providers.md","filePath":"getting-started/configuration/email-providers.md"}');
const _sfc_main = { name: "getting-started/configuration/email-providers.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="email-providers" tabindex="-1">Email Providers <a class="header-anchor" href="#email-providers" aria-label="Permalink to &quot;Email Providers&quot;">​</a></h1><p>QuorumWorks sends admin and representative sign-in links and codes, plus homeowner vote receipts. Select an email provider in the API environment with <code>EMAIL_PROVIDER</code>; set <code>EMAIL_FROM</code> to an address your provider is allowed to send from.</p><h2 id="smtp" tabindex="-1">SMTP <a class="header-anchor" href="#smtp" aria-label="Permalink to &quot;SMTP&quot;">​</a></h2><p>Docker and Node deployments use SMTP by default. Set <code>EMAIL_PROVIDER=smtp</code>, <code>SMTP_HOST</code>, and <code>SMTP_PORT</code>. Add <code>SMTP_USER</code> and <code>SMTP_PASSWORD</code> when your provider requires authentication. Port 465 uses implicit TLS; other ports use the Nodemailer transport&#39;s unencrypted/STARTTLS behavior.</p><p>For local testing, <a href="/docs/getting-started/self-hosting/docker#email-providers">Mailpit in the Docker guide</a> captures mail without delivering it to real recipients.</p><h2 id="cloudflare-email-service-binding" tabindex="-1">Cloudflare Email Service binding <a class="header-anchor" href="#cloudflare-email-service-binding" aria-label="Permalink to &quot;Cloudflare Email Service binding&quot;">​</a></h2><p>Cloudflare Workers use the native Email Service binding by default. Onboard a sending domain with Cloudflare, configure <code>EMAIL_FROM</code>, and leave SMTP credentials unset. The Cloudflare Email Service free plan only sends to verified recipients; sending to arbitrary homeowners requires an eligible paid plan.</p><h2 id="cloudflare-email-rest-api" tabindex="-1">Cloudflare Email REST API <a class="header-anchor" href="#cloudflare-email-rest-api" aria-label="Permalink to &quot;Cloudflare Email REST API&quot;">​</a></h2><p>The API can use Cloudflare Email&#39;s REST API from a container or Worker. Set <code>EMAIL_PROVIDER=cloudflare-api</code>, <code>CLOUDFLARE_ACCOUNT_ID</code>, and <code>CLOUDFLARE_EMAIL_API_TOKEN</code>. Provide the account ID as a normal environment value and the token as a secret. The token needs Email Sending permission.</p><p>Keep credentials in untracked environment files or platform secrets. Never commit real credentials.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("getting-started/configuration/email-providers.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const emailProviders = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  emailProviders as default
};
