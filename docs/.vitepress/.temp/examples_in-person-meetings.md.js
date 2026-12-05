import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"In person meetings","description":"","frontmatter":{},"headers":[],"relativePath":"examples/in-person-meetings.md","filePath":"examples/in-person-meetings.md"}');
const _sfc_main = { name: "examples/in-person-meetings.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="in-person-meetings" tabindex="-1">In person meetings <a class="header-anchor" href="#in-person-meetings" aria-label="Permalink to &quot;In person meetings&quot;">​</a></h1><p>For a meeting where homeowners vote in person:</p><ol><li>Create the election and prepare each ballot. Import addresses and confirm eligibility.</li><li>Set the quorum target and decide whether voting proxies are allowed.</li><li>Keep check-in enabled if an admin or helper will record attendance. The <strong>Check-in</strong> tab can show physical attendance and proxy representation.</li><li>Share the election code before the meeting so homeowners can find the election. Open each ballot when voting begins; ballot content is fixed after it opens.</li><li>Close ballots when voting ends, review the anonymous results, then close the election after all ballots have closed.</li></ol><p>If homeowners should vote over several days without a shared voting session, follow <a href="/docs/examples/offline-mail-in-votes">Offline / Mail In Votes</a> to set up an asynchronous online voting window.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("examples/in-person-meetings.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const inPersonMeetings = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  inPersonMeetings as default
};
