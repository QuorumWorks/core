import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Importing addresses","description":"","frontmatter":{},"headers":[],"relativePath":"elections/importing-addresses.md","filePath":"elections/importing-addresses.md"}');
const _sfc_main = { name: "elections/importing-addresses.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="importing-addresses" tabindex="-1">Importing addresses <a class="header-anchor" href="#importing-addresses" aria-label="Permalink to &quot;Importing addresses&quot;">​</a></h1><p>In the election workspace, open <strong>Addresses</strong>, choose the add/import action, and select a CSV or Excel workbook. For Excel, the first worksheet is used. Map the property-address column and any optional columns for mailing address, homeowner name, email, phone, and good standing.</p><p>Email and phone cells can contain multiple comma-separated values. You may map one source column to both contact fields. The original source row is retained on each property as JSON, keyed by the first row&#39;s headers. Blank or repeated headers are given unique names.</p><p>The import preview lists new or changed records and the values that will change. Existing properties match without regard to letter case or repeated whitespace. Mapped fields update; unmapped fields remain unchanged. Duplicate rows in one file are skipped. CSV and XLSX files can contain up to 5,000 rows and be up to 10 MB. Split larger lists into separate imports.</p><p>For good standing, recognized text includes <code>yes/no</code>, <code>true/false</code>, <code>1/0</code>, <code>good</code>, <code>current</code>, <code>eligible</code>, <code>delinquent</code>, and <code>blocked</code>. You can also map a numeric range; blank, non-numeric, and out-of-range values are ineligible. For a column that describes delinquency, choose the option that treats the values as a voting block. Review flagged unrecognized values before importing.</p><p>Direct address selection on an open ballot asks the voter for an email or phone already stored for that property. A homeowner-specific code can preselect the property instead. Keep contact information current if homeowners will use direct selection.</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("elections/importing-addresses.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const importingAddresses = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  importingAddresses as default
};
