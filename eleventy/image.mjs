import fs from "node:fs";
import path from "node:path";
import Image from "@11ty/eleventy-img";
import sharp from "sharp";

// Encoding the site's photos is nearly all of the build time, and eleventy-img
// skips any file that already exists. Encode into .cache, which outlives the
// output directory (Cloudflare Pages keeps it between builds when build
// caching is on), and copy only what this build references, so a deleted
// photo cannot linger on the site.
const CACHE_DIR = ".cache/@11ty/img/";

async function buildImage(inputDir, outputDir, src, widths, formats) {
  const metadata = await Image(path.join(inputDir, src), {
    widths,
    formats,
    outputDir: CACHE_DIR,
    urlPath: "/assets/generated/",
  });
  const publishDir = path.join(outputDir, "assets/generated/");
  fs.mkdirSync(publishDir, { recursive: true });
  for (const { filename, outputPath } of Object.values(metadata).flat()) {
    // Names are content hashes, so an existing file is already the right one.
    const published = path.join(publishDir, filename);
    if (!fs.existsSync(published)) fs.copyFileSync(outputPath, published);
  }
  return metadata;
}

export async function generateImageHtml(inputDir, outputDir, src, alt, { sizes = "100vw", eager = false, viewTransitionName = null, backgroundColor = null } = {}) {
  const metadata = await buildImage(inputDir, outputDir, src, [400, 800, 1200], ["avif", "webp", "jpeg"]);
  const style = [
    // Same name on a post's hero image and its card thumbnail is what
    // tells the browser to morph the actual photo across the navigation
    // instead of just cross-fading the whole page.
    viewTransitionName && `view-transition-name: ${viewTransitionName}`,
    // Paints the picture's own average color immediately, so there's no
    // flash of blank space while the real image is still loading.
    backgroundColor && `background-color: ${backgroundColor}`,
  ].filter(Boolean).join("; ");

  return Image.generateHTML(
    metadata,
    {
      alt,
      sizes,
      loading: eager ? "eager" : "lazy",
      decoding: "async",
      ...(eager ? { fetchpriority: "high" } : {}),
    },
    style ? { pictureAttributes: { style } } : {}
  );
}

// Average color of the source image (downsampled to a single pixel), for
// use as a placeholder background while the real image is still loading -
// closer to the actual photo than a flat gray box.
export async function getImageDominantColor(inputDir, src) {
  if (!src) return null;
  const inputPath = path.join(inputDir, src);
  const { data } = await sharp(inputPath)
    .resize(1, 1, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [r, g, b] = data;
  return `rgb(${r} ${g} ${b})`;
}

// Just the URL of a single optimised JPEG, for use in og:image/twitter:image
// meta tags (social platforms fetch these directly and don't run <picture>
// negotiation, so they need one concrete URL, not a responsive source set).
export async function generateOgImageUrl(inputDir, outputDir, src) {
  const metadata = await buildImage(inputDir, outputDir, src, [1200], ["jpeg"]);
  return metadata.jpeg[0].url;
}

// height/width ratio of the source image, so callers can compute a real
// contain-intrinsic-size instead of guessing one flat placeholder height
// for every card regardless of what the actual photo's shape is.
export async function getImageAspectRatio(inputDir, outputDir, src) {
  if (!src) return 0.75;
  const metadata = await buildImage(inputDir, outputDir, src, [400], ["jpeg"]);
  const { width, height } = metadata.jpeg[0];
  return height / width;
}
