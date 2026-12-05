import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Sharing access codes","description":"","frontmatter":{},"headers":[],"relativePath":"elections/sharing-election-codes.md","filePath":"elections/sharing-election-codes.md"}');
const _sfc_main = { name: "elections/sharing-election-codes.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="sharing-access-codes" tabindex="-1">Sharing access codes <a class="header-anchor" href="#sharing-access-codes" aria-label="Permalink to &quot;Sharing access codes&quot;">​</a></h1><p>Enter a shared access code on the home page. QuorumWorks recognizes the code and opens the matching election, check-in, or sign-in flow.</p><p>In the admin workspace, copy an election code or public election link from the election header. Share it in the meeting notice, email, or other channel you use to contact homeowners.</p><p>Each property can also have a homeowner-specific code. Copy it from the row in <strong>Addresses</strong> or print homeowner cards. Entering that code opens the election with the homeowner&#39;s address selected, so they do not need to search for it on the ballot.</p><p>For check-in, generate a helper code in the election&#39;s <strong>Check-in</strong> tab and share it with the helper. They can enter it on the home page or use the separate check-in link. Admins and representatives receive a one-time sign-in code by email; enter it on the home page or the sign-in screen, along with the email address that received it.</p><p>You can share an election code while an election is being prepared. A ballot remains unavailable for voting until the admin opens it, and its content can be changed up to that point. Tell homeowners when voting opens and closes, and include meeting details when helpful. Avoid posting homeowner-specific codes publicly because they identify which property is selected.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("elections/sharing-election-codes.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const sharingElectionCodes = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  sharingElectionCodes as default
};
