import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSafeOutputFields,
  escapeHtml,
  safeSpreadsheetValue,
} from "./experience-security.js";

test("escapes public text before HTML email rendering", () => {
  assert.equal(
    escapeHtml('<img src=x onerror="alert(1)">&\''),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;",
  );
});

test("neutralizes spreadsheet formulas without changing normal text", () => {
  for (const malicious of ["=IMPORTXML(\"https://example.invalid\")", "+1+1", "-2+3", "@SUM(A1:A2)"]) {
    assert.equal(safeSpreadsheetValue(malicious), `'${malicious}`);
  }
  assert.equal(safeSpreadsheetValue("\t=1+1"), "'=1+1");
  assert.equal(safeSpreadsheetValue("Experiencia normal"), "Experiencia normal");
});

test("builds context-specific safe projections and preserves line breaks for HTML", () => {
  const fields = buildSafeOutputFields({
    nombre: "<b>Persona</b>",
    email: "persona@example.com",
    celular: "+57 300 000 0000",
    ciudad: "=1+1",
    experiencia: "Primera línea\n<script>segunda</script>",
    pageUrl: "https://example.com/?q=<tag>",
  });

  assert.equal(fields.html.nombre, "&lt;b&gt;Persona&lt;/b&gt;");
  assert.equal(fields.html.experiencia, "Primera línea<br>&lt;script&gt;segunda&lt;/script&gt;");
  assert.equal(fields.sheet.ciudad, "'=1+1");
  assert.equal(fields.sheet.email, "persona@example.com");
});
