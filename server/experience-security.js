export const cleanString = (value) =>
  typeof value === "string" ? value.trim() : "";

export const escapeHtml = (value) =>
  cleanString(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export const safeSpreadsheetValue = (value) => {
  const text = cleanString(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
};

export const buildSafeOutputFields = ({
  nombre,
  email,
  celular,
  ciudad,
  experiencia,
  pageUrl,
}) => ({
  html: {
    nombre: escapeHtml(nombre),
    email: escapeHtml(email),
    celular: escapeHtml(celular),
    ciudad: escapeHtml(ciudad),
    experiencia: escapeHtml(experiencia).replaceAll("\n", "<br>"),
    pageUrl: escapeHtml(pageUrl),
  },
  sheet: {
    nombre: safeSpreadsheetValue(nombre),
    email: safeSpreadsheetValue(email),
    celular: safeSpreadsheetValue(celular),
    ciudad: safeSpreadsheetValue(ciudad),
    experiencia: safeSpreadsheetValue(experiencia),
    pageUrl: safeSpreadsheetValue(pageUrl),
  },
});
