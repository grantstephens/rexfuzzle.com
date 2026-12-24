import { generateOgImageUrl } from "./image.mjs";

const escapeAttribute = (value) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// A post's body as feed readers need it. They see neither the post layout nor
// the site's own URL, so the feature image has to be part of the content and
// every URL absolute. Images point at a generated JPEG because the source
// files under /assets/images are never published.
export async function feedContent(inputDir, outputDir, siteUrl, content, featureImage, title) {
  let html = content;
  if (featureImage && !html.includes(featureImage)) {
    html = `<p><img src="${featureImage}" alt="${escapeAttribute(title)}"></p>\n${html}`;
  }
  const sources = new Set([...html.matchAll(/<img\s[^>]*?src="(\/assets\/images\/[^"]+)"/g)].map((m) => m[1]));
  for (const source of sources) {
    const published = await generateOgImageUrl(inputDir, outputDir, source);
    html = html.replaceAll(`src="${source}"`, `src="${siteUrl}${published}"`);
  }
  return html.replace(/\s(href|src)="\/(?!\/)/g, ` $1="${siteUrl}/`);
}
