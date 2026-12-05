import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Contributing","description":"","frontmatter":{},"headers":[],"relativePath":"development/contributing.md","filePath":"development/contributing.md"}');
const _sfc_main = { name: "development/contributing.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="contributing" tabindex="-1">Contributing <a class="header-anchor" href="#contributing" aria-label="Permalink to &quot;Contributing&quot;">​</a></h1><p>Contributions to code and documentation are welcome. For a larger change, open an issue in the <a href="https://github.com/QuorumWorks/quorum-works-core" target="_blank" rel="noreferrer">QuorumWorks repository</a> first to discuss the scope.</p><h2 id="before-you-start" tabindex="-1">Before you start <a class="header-anchor" href="#before-you-start" aria-label="Permalink to &quot;Before you start&quot;">​</a></h2><ul><li>Read the repository guidance in <code>AGENTS.md</code>, <code>api/AGENTS.md</code>, and <code>site/AGENTS.md</code> for the area you are changing.</li><li>Follow the project&#39;s vertical-slice approach: deliver a coherent behavior across the UI, API, persistence, docs, and focused checks as applicable.</li><li>Keep the Worker and Node/container behavior aligned. Keep runtime-specific bindings and database drivers in their adapters.</li><li>Keep secrets, real homeowner data, voter choices, and sign-in tokens out of commits, logs, and examples.</li></ul><h2 id="prepare-a-change" tabindex="-1">Prepare a change <a class="header-anchor" href="#prepare-a-change" aria-label="Permalink to &quot;Prepare a change&quot;">​</a></h2><ol><li><p>Make a focused change and update the relevant user or developer documentation.</p></li><li><p>For database work, keep migrations compatible with SQLite, D1, MySQL, and PostgreSQL, and run the applicable database matrix. Never run destructive integration tests against data you need to keep.</p></li><li><p>Run the relevant checks from the repository root:</p><div class="language-sh vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">sh</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">npm</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> run</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> check</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">npm</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> test</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">npm</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> run</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> build</span></span>
<span class="line"><span style="--shiki-light:#6F42C1;--shiki-dark:#B392F0;">npm</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> run</span><span style="--shiki-light:#032F62;--shiki-dark:#9ECBFF;"> docs:build</span></span></code></pre></div><p>Include the exact checks run and their results in the pull request. If a check could not run, say why.</p></li><li><p>Open a pull request against the QuorumWorks repository. Describe the user-visible behavior, any migration or configuration changes, and how the change was checked.</p></li></ol></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("development/contributing.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const contributing = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  contributing as default
};
