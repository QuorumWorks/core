import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Check-in process","description":"","frontmatter":{},"headers":[],"relativePath":"elections/check-in-process.md","filePath":"elections/check-in-process.md"}');
const _sfc_main = { name: "elections/check-in-process.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="check-in-process" tabindex="-1">Check-in process <a class="header-anchor" href="#check-in-process" aria-label="Permalink to &quot;Check-in process&quot;">​</a></h1><p>Check-in is an optional attendance helper. In <strong>Settings</strong>, leave it enabled for a meeting where admins or helpers will record who attended. Admins can check in an address in the <strong>Check-in</strong> tab; alternatively, generate a helper code and share it or the separate check-in link. Helpers enter their name and code on the home page or check-in page, search for the homeowner, confirm the property, and record attendance.</p><p>The app records at most one physical check-in per eligible address. Admin and helper views show attendance and current quorum progress. Check-in data is not displayed on the public election page.</p><p>Turn check-in off in <strong>Settings</strong> when you are not using it. This disables helper links, code generation, and admin check-in entry, and revokes the current helper code. Existing attendance records remain stored and continue to count toward quorum. If you need quorum to be calculated without attendance records, account for that before turning check-in off; disabling it does not erase prior records.</p><p>For an asynchronous online voting window, turn off <strong>Check-in</strong>, <strong>Voting proxies</strong>, and <strong>Quorum-only proxies</strong> in <strong>Settings</strong>; see <a href="/docs/examples/offline-mail-in-votes">Offline / Mail In Votes</a>.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("elections/check-in-process.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const checkInProcess = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  checkInProcess as default
};
