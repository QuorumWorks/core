import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Closing an election","description":"","frontmatter":{},"headers":[],"relativePath":"elections/closing-an-election.md","filePath":"elections/closing-an-election.md"}');
const _sfc_main = { name: "elections/closing-an-election.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="closing-an-election" tabindex="-1">Closing an election <a class="header-anchor" href="#closing-an-election" aria-label="Permalink to &quot;Closing an election&quot;">​</a></h1><p>Close each ballot after its voting period ends. Admins can close a ballot manually or configure a closing date, time, and timezone. At the scheduled deadline the ballot stops accepting votes. The open-ballot monitor can also be used to start a short close countdown during a meeting.</p><p>After a ballot closes, its results become available to authorized representatives. Results show totals without property/address identifiers. The report also summarizes which software versions and source revisions recorded votes, grouped by build.</p><p>When every ballot in the election is closed, an admin closes the election from <strong>Settings</strong>. The election-level close is a separate admin action; it does not have its own scheduled close time. Closing the election locks election settings, ballots, addresses, and proxy assignments. For an asynchronous voting window, schedule each ballot to close at the published deadline, then close the election after all ballots have closed.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("elections/closing-an-election.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const closingAnElection = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  closingAnElection as default
};
