import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Quorum requirement","description":"","frontmatter":{},"headers":[],"relativePath":"elections/quorum-requirement.md","filePath":"elections/quorum-requirement.md"}');
const _sfc_main = { name: "elections/quorum-requirement.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="quorum-requirement" tabindex="-1">Quorum requirement <a class="header-anchor" href="#quorum-requirement" aria-label="Permalink to &quot;Quorum requirement&quot;">​</a></h1><p>In election <strong>Settings</strong>, choose the quorum percentage. Quorum progress compares the required percentage with the unique eligible addresses represented in the election. Each eligible address counts once even if it has both a recorded ballot and a check-in or proxy representation.</p><p>Recorded votes, physical check-ins, and enabled quorum-only proxy assignments can contribute to representation. Voting proxy assignments do not themselves count toward quorum unless they result in a recorded vote. Disabled check-in or proxy features do not add new participation; previously recorded check-ins remain part of the quorum total.</p><p>Admins can see quorum progress in the election workspace and check-in views. The public election page does not expose the address-level quorum list.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("elections/quorum-requirement.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const quorumRequirement = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  quorumRequirement as default
};
