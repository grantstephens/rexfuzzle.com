import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DateTime } from "luxon";
import pluginRss from "@11ty/eleventy-plugin-rss";
import { adjacentPosts } from "./eleventy/adjacent.mjs";
import { generateImageHtml, generateOgImageUrl, getImageAspectRatio, getImageDominantColor } from "./eleventy/image.mjs";
import { minifyHtml } from "./eleventy/minify.mjs";
import { minifyCss } from "./eleventy/css.mjs";
import { feedContent } from "./eleventy/feed.mjs";
import { buildSubsetFonts } from "./eleventy/fonts.mjs";
import { firstSentence, readingTime, firstBodyImage, tagOutboundLinks, titleIframes } from "./eleventy/text.mjs";
import site from "./src/_data/site.js";

export default function (eleventyConfig) {
  eleventyConfig.addPlugin(pluginRss);

  eleventyConfig.addPassthroughCopy("_headers");
  eleventyConfig.addPassthroughCopy({ "src/assets/css": "assets/css" });
  eleventyConfig.addPassthroughCopy({ "src/assets/js": "assets/js" });
  eleventyConfig.addPassthroughCopy({ "src/favicon.svg": "favicon.svg" });
  eleventyConfig.addPassthroughCopy({ "src/robots.txt": "robots.txt" });

  eleventyConfig.addFilter("firstSentence", (html) => firstSentence(html || ""));
  eleventyConfig.addFilter("readingTime", (html) => readingTime(html || ""));
  eleventyConfig.addFilter("firstBodyImage", (html) => firstBodyImage(html || ""));

  eleventyConfig.addAsyncFilter("feedContent", (content, featureImage, title) =>
    feedContent(
      eleventyConfig.directories.input,
      eleventyConfig.directories.output,
      site.url,
      content,
      featureImage,
      title
    )
  );

  // Which post (by slug) will render the first image on a card grid -
  // used to eager-load just that one image instead of every card image.
  // featureImage only (not a templateContent-based body-image fallback):
  // reading another page's .templateContent from a plain JS filter is
  // invisible to Eleventy's render-order dependency graph and can throw
  // TemplateContentPrematureUseError depending on render timing - every
  // image-bearing post already has explicit featureImage frontmatter, so
  // this never needed the fallback in practice.
  eleventyConfig.addFilter("firstImagePostSlug", (posts) => {
    const post = posts.find((p) => p.data.featureImage);
    return post ? post.data.slug : null;
  });

  // A post's number is its fixed position in chronological (oldest-first)
  // order, not its position in the newest-first display list - otherwise
  // every post's number would shift each time a new one gets published.
  eleventyConfig.addFilter("postNumber", (post, oldestFirst) =>
    oldestFirst.findIndex((p) => p.data.slug === post.data.slug) + 1
  );

  eleventyConfig.addFilter("adjacentPosts", adjacentPosts);

  eleventyConfig.setServerOptions({
    showAllHosts: true,
  });

  eleventyConfig.addFilter("readableDate", (dateObj) =>
    DateTime.fromJSDate(dateObj, { zone: "utc" }).toFormat("dd LLL yyyy")
  );

  eleventyConfig.addFilter("htmlDateString", (dateObj) =>
    DateTime.fromJSDate(dateObj, { zone: "utc" }).toFormat("yyyy-LL-dd")
  );

  eleventyConfig.addCollection("posts", (collectionApi) =>
    collectionApi
      .getFilteredByGlob("**/content/posts/*.md")
      .sort((a, b) => b.date - a.date)
  );

  eleventyConfig.addCollection("postsOldestFirst", (collectionApi) =>
    collectionApi
      .getFilteredByGlob("**/content/posts/*.md")
      .sort((a, b) => a.date - b.date)
  );

  eleventyConfig.addCollection("tagList", (collectionApi) => {
    const posts = collectionApi.getFilteredByGlob("**/content/posts/*.md");
    const tags = new Set();
    posts.forEach((post) => {
      (post.data.tags || []).forEach((tag) => tags.add(tag));
    });
    return [...tags].sort();
  });

  eleventyConfig.addFilter("postsByTag", (posts, tag) =>
    posts.filter((post) => (post.data.tags || []).includes(tag))
  );

  eleventyConfig.addFilter("postBySlug", (posts, slug) =>
    posts.find((post) => post.data.slug === slug)
  );

  eleventyConfig.addAsyncShortcode("image", (src, alt, sizes, eager, viewTransitionName, backgroundColor) =>
    generateImageHtml(
      eleventyConfig.directories.input,
      eleventyConfig.directories.output,
      src,
      alt,
      {
        sizes: sizes || "100vw",
        eager: !!eager,
        viewTransitionName: viewTransitionName || null,
        backgroundColor: backgroundColor || null,
      }
    )
  );

  eleventyConfig.addAsyncShortcode("ogImageUrl", (src) =>
    generateOgImageUrl(
      eleventyConfig.directories.input,
      eleventyConfig.directories.output,
      src
    )
  );

  eleventyConfig.addAsyncFilter("imageAspectRatio", (src) =>
    getImageAspectRatio(
      eleventyConfig.directories.input,
      eleventyConfig.directories.output,
      src
    )
  );

  eleventyConfig.addAsyncFilter("imageDominantColor", (src) =>
    getImageDominantColor(eleventyConfig.directories.input, src)
  );

  eleventyConfig.addTransform("bodyImages", async function (content) {
    if (!this.outputPath || !this.outputPath.endsWith(".html")) return content;
    const imgTagPattern = /<img src="(\/assets\/images\/[^"]+)" alt="([^"]*)">/g;
    const matches = [...content.matchAll(imgTagPattern)];
    let result = content;
    for (const match of matches) {
      const [fullTag, src, alt] = match;
      const backgroundColor = await getImageDominantColor(eleventyConfig.directories.input, src);
      const picture = await generateImageHtml(
        eleventyConfig.directories.input,
        eleventyConfig.directories.output,
        src,
        alt,
        { sizes: "(max-width: 680px) 100vw, 620px", backgroundColor }
      );
      result = result.replace(fullTag, picture);
    }
    return result;
  });

  const siteHost = new URL(site.url).host;
  eleventyConfig.addTransform("outboundLinks", function (content) {
    if (!this.outputPath || !this.outputPath.endsWith(".html")) return content;
    return tagOutboundLinks(content, siteHost);
  });

  eleventyConfig.addTransform("iframeTitles", function (content) {
    if (!this.outputPath || !this.outputPath.endsWith(".html")) return content;
    return titleIframes(content);
  });

  eleventyConfig.addTransform("minifyHtml", function (content) {
    if (!this.outputPath || !this.outputPath.endsWith(".html")) return content;
    return minifyHtml(content);
  });

  // Passthrough copy doesn't process file contents, so the stylesheet is
  // minified as a post-build step instead, once the raw copy is in place.
  // Font subsetting also runs here: it needs the full built HTML output to
  // scan for the site's actual character set, so it can only happen after
  // every page has been written.
  eleventyConfig.on("eleventy.after", async ({ dir }) => {
    const cssPath = path.join(dir.output, "assets/css/style.css");
    if (!existsSync(cssPath)) return;
    const fontFaceRules = await buildSubsetFonts(dir.output);
    // Read the source, not the copy in the output: a build that reuses an
    // output directory would otherwise stack another set of @font-face rules.
    const raw = readFileSync("src/assets/css/style.css", "utf8");
    writeFileSync(cssPath, minifyCss(fontFaceRules + raw));
  });
}
