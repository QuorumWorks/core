import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"License","description":"","frontmatter":{},"headers":[],"relativePath":"development/license.md","filePath":"development/license.md"}');
const _sfc_main = { name: "development/license.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="license" tabindex="-1">License <a class="header-anchor" href="#license" aria-label="Permalink to &quot;License&quot;">​</a></h1><p>QuorumWorks is distributed under the MIT License. The repository-root <code>LICENSE</code> file contains the full terms; this page summarizes them in plain language. You can also read the <a href="https://opensource.org/license/mit" target="_blank" rel="noreferrer">OSI&#39;s MIT License text</a>.</p><h2 id="what-you-may-do" tabindex="-1">What you may do <a class="header-anchor" href="#what-you-may-do" aria-label="Permalink to &quot;What you may do&quot;">​</a></h2><p>You may use, copy, modify, merge, publish, distribute, sublicense, and sell the software and its documentation. You may use it in personal or commercial projects, including a paid or hosted product. The MIT License does not require you to publish your modified source code or license your own changes under MIT.</p><h2 id="what-you-must-do-when-redistributing" tabindex="-1">What you must do when redistributing <a class="header-anchor" href="#what-you-must-do-when-redistributing" aria-label="Permalink to &quot;What you must do when redistributing&quot;">​</a></h2><p>Include the copyright notice and MIT permission notice in copies or substantial portions of the software. Keep the applicable notices with redistributed source or binaries and documentation.</p><h2 id="what-the-license-does-not-grant" tabindex="-1">What the license does not grant <a class="header-anchor" href="#what-the-license-does-not-grant" aria-label="Permalink to &quot;What the license does not grant&quot;">​</a></h2><p>The MIT License does not grant rights to use the QuorumWorks name, logos, or other trademarks in a way that suggests official sponsorship or endorsement. It also does not grant rights to third-party dependencies beyond the terms of their own licenses; check those licenses when redistributing them.</p><p>The software is provided &quot;as is,&quot; without warranties. The license also disclaims liability for claims or damages arising from use of the software. The full text in the repository&#39;s <code>LICENSE</code> file controls if this summary differs from it.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("development/license.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const license = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  license as default
};
