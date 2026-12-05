import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Development","description":"","frontmatter":{},"headers":[],"relativePath":"development/index.md","filePath":"development/index.md"}');
const _sfc_main = { name: "development/index.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="development" tabindex="-1">Development <a class="header-anchor" href="#development" aria-label="Permalink to &quot;Development&quot;">​</a></h1><p>QuorumWorks uses a shared TypeScript API and Vue site, with database adapters for Node/container deployments and Cloudflare Workers. This section covers local setup, database drivers, email and logs, contributing, and the project license.</p><ul><li><a href="./local-development">Local development</a>: install dependencies, run the app, and check changes.</li><li><a href="./database-drivers">Database drivers</a>: understand the supported databases or add another Kysely driver.</li><li><a href="./email-and-logs">Email and API logs</a>: test email locally and diagnose API requests.</li><li><a href="./contributing">Contributing</a>: prepare a code or documentation contribution.</li><li><a href="./license">License</a>: read the plain-language summary of the repository&#39;s MIT license.</li></ul><p>For app setup and deployment, see <a href="/docs/getting-started/features">Getting Started</a>. The repository guidance files are <a href="https://github.com/QuorumWorks/quorum-works-core/blob/main/AGENTS.md" target="_blank" rel="noreferrer">root <code>AGENTS.md</code></a>, <a href="https://github.com/QuorumWorks/quorum-works-core/blob/main/api/AGENTS.md" target="_blank" rel="noreferrer"><code>api/AGENTS.md</code></a>, and <a href="https://github.com/QuorumWorks/quorum-works-core/blob/main/site/AGENTS.md" target="_blank" rel="noreferrer"><code>site/AGENTS.md</code></a>.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("development/index.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const index = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  index as default
};
