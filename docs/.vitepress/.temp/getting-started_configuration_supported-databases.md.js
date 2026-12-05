import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Supported Databases","description":"","frontmatter":{},"headers":[],"relativePath":"getting-started/configuration/supported-databases.md","filePath":"getting-started/configuration/supported-databases.md"}');
const _sfc_main = { name: "getting-started/configuration/supported-databases.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="supported-databases" tabindex="-1">Supported Databases <a class="header-anchor" href="#supported-databases" aria-label="Permalink to &quot;Supported Databases&quot;">​</a></h1><p>The API uses Kysely and supports these database targets:</p><table tabindex="0"><thead><tr><th>Target</th><th>Configuration</th><th>Runtime</th></tr></thead><tbody><tr><td>SQLite</td><td><code>DATABASE_DRIVER=sqlite</code>, <code>DATABASE_URL</code> is a file path</td><td>Node and Docker</td></tr><tr><td>MySQL 8</td><td><code>DATABASE_DRIVER=mysql</code>, <code>DATABASE_URL</code> is a <code>mysql://</code> URL</td><td>Node and Docker</td></tr><tr><td>PostgreSQL</td><td><code>DATABASE_DRIVER=postgres</code>, <code>DATABASE_URL</code> is a <code>postgres://</code> URL</td><td>Node and Docker</td></tr><tr><td>Cloudflare D1</td><td><code>DB</code> binding in the Worker configuration</td><td>Cloudflare Workers</td></tr></tbody></table><p>The project migration set and shared election integration flow have been exercised on SQLite, MySQL 8, PostgreSQL, and local D1. To repeat the MySQL/PostgreSQL integration flow, follow the disposable database instructions in <a href="/docs/development/database-drivers">development database drivers</a>. That page also explains how to add a Kysely dialect for another Node database. The test drops and recreates application tables; never point it at data you need to keep.</p><p>Changing <code>DATABASE_DRIVER</code> does not copy existing election data to a different database. Back up the current database and plan a separate data migration before changing engines.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("getting-started/configuration/supported-databases.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const supportedDatabases = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  supportedDatabases as default
};
