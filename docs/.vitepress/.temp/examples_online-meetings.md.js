import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Online meetings","description":"","frontmatter":{},"headers":[],"relativePath":"examples/online-meetings.md","filePath":"examples/online-meetings.md"}');
const _sfc_main = { name: "examples/online-meetings.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="online-meetings" tabindex="-1">Online meetings <a class="header-anchor" href="#online-meetings" aria-label="Permalink to &quot;Online meetings&quot;">​</a></h1><p>For a meeting held over video conference:</p><ol><li>Create the election, import addresses, and prepare the ballot before the voting period.</li><li>Add the meeting URL, date, and time in <strong>Settings</strong>. Homeowners who enter the election can open the meeting link from the public election page.</li><li>Share the election link or code in the meeting invitation. The election can be shared while ballots are being prepared; open a ballot when it is ready for voting.</li><li>Decide whether to enable voting proxies and check-in. Turn on check-in only if you will record attendance through QuorumWorks.</li><li>Close ballots at the end of the voting period. Authorized representatives can view anonymous results after the ballot closes.</li></ol><p>See <a href="/docs/elections/sharing-election-codes">Sharing election codes</a> and <a href="/docs/elections/check-in-process">Check-in process</a> for those workflows.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("examples/online-meetings.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const onlineMeetings = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  onlineMeetings as default
};
