import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Setting up proxies","description":"","frontmatter":{},"headers":[],"relativePath":"elections/setting-up-proxies.md","filePath":"elections/setting-up-proxies.md"}');
const _sfc_main = { name: "elections/setting-up-proxies.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="setting-up-proxies" tabindex="-1">Setting up proxies <a class="header-anchor" href="#setting-up-proxies" aria-label="Permalink to &quot;Setting up proxies&quot;">​</a></h1><p>Open the election&#39;s <strong>Proxies</strong> tab to assign an address to another homeowner or to the HOA president. A quorum-only proxy represents an address toward quorum but does not authorize anyone to cast its ballot. Proxy activity is available to admins in the same workspace.</p><p>The election <strong>Settings</strong> tab has separate switches for voting proxies and quorum-only proxies. Turning a type off suspends those assignments without deleting them; turning it on restores them. Voting proxies can be used for ballot submissions only while voting proxies are enabled. Quorum-only representation counts only while quorum-only proxies are enabled.</p><p>Homeowners can submit a proxy for their address after the election opens and until the first ballot opens. They enter the homeowner-specific access code to confirm the address. Voting or quorum-only proxy choices follow the switches enabled by the election manager. If no proxy is needed, leave the address without an assignment. For an asynchronous online voting window, turn off <strong>Voting proxies</strong> and <strong>Quorum-only proxies</strong> in <strong>Settings</strong>; see <a href="/docs/examples/offline-mail-in-votes">Offline / Mail In Votes</a>.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("elections/setting-up-proxies.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const settingUpProxies = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  settingUpProxies as default
};
