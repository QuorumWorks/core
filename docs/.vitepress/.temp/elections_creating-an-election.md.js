import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Creating an election","description":"","frontmatter":{},"headers":[],"relativePath":"elections/creating-an-election.md","filePath":"elections/creating-an-election.md"}');
const _sfc_main = { name: "elections/creating-an-election.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="creating-an-election" tabindex="-1">Creating an election <a class="header-anchor" href="#creating-an-election" aria-label="Permalink to &quot;Creating an election&quot;">​</a></h1><ol><li>Open <strong>Admin dashboard</strong> and sign in with the one-time link or code sent to an authorized admin address.</li><li>Select <strong>Create an election</strong> to open the setup steps. Enter its name and description, then choose a hosted event or an asynchronous election. Hosted events collect the meeting format and details, date and time, proxy types, and whether to enable check-in. Asynchronous elections skip those meeting steps and start with proxies and check-in disabled. The new election starts as a draft.</li><li>Add ballot questions and choices in <strong>Ballots</strong>. You can edit the ballot while it is a draft. If you need to share the election page before voting begins, activate the election and share its election code; keep each ballot unopened while you finish preparing it.</li><li>Add homeowner addresses and set eligibility. Import a list using <a href="/docs/elections/importing-addresses">Importing addresses</a>.</li><li>Set the quorum target, meeting details, proxy options, and check-in availability in <strong>Settings</strong>.</li><li>When the ballot is ready and voting should begin, open it. Its questions and choices are then frozen for that ballot.</li></ol><p>An election can be accessible to homeowners while an individual ballot remains unopened. Ballots open and close separately. For ways to share access, see <a href="/docs/elections/sharing-election-codes">Sharing election codes</a>.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("elections/creating-an-election.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const creatingAnElection = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  creatingAnElection as default
};
