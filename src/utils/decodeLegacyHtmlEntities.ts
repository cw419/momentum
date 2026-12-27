/**
 * Restores the 5 ASCII punctuation characters that older builds manually
 * HTML-escaped before persisting plain-text completion descriptions and notes.
 */
export function decodeLegacyHtmlEntities(text: string): string {
  if (!text || !text.includes('&')) return text;
  return text
    .replace(/&#x2F;/gi, '/')
    .replace(/&#x27;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}
