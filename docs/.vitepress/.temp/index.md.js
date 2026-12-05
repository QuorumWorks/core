import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"","description":"","frontmatter":{"layout":"home","hero":{"name":"QuorumWorks","text":"Election management for homeowners associations","tagline":"Set up elections, manage proxies, and report results with a clear audit trail.","actions":[{"theme":"brand","text":"Explore features","link":"/getting-started/features"},{"theme":"alt","text":"Run with Docker","link":"/getting-started/self-hosting/docker"}]},"features":[{"title":"Set up an election","details":"Create ballots, import homeowner records, and configure voter access.","link":"/elections/creating-an-election"},{"title":"Self-host QuorumWorks","details":"Run QuorumWorks on your own infrastructure with Docker or Cloudflare Workers.","link":"/getting-started/self-hosting/docker"},{"title":"Develop and verify","details":"Review supported databases, email providers, and configuration.","link":"/getting-started/configuration/supported-databases"}]},"headers":[],"relativePath":"index.md","filePath":"index.md"}');
const _sfc_main = { name: "index.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h2 id="documentation" tabindex="-1">Documentation <a class="header-anchor" href="#documentation" aria-label="Permalink to &quot;Documentation&quot;">​</a></h2><ul><li><a href="/docs/getting-started/features">Features</a></li><li><a href="/docs/elections/creating-an-election">Create an election</a></li><li><a href="/docs/getting-started/self-hosting/docker">Self-host with Docker</a></li><li><a href="/docs/getting-started/configuration/environment-variables">Configuration</a></li><li><a href="/docs/development/">Development guides</a></li></ul></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("index.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const index = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  index as default
};
