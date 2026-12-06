// Photos and PDFs of a contract: made small in the browser, then read into text by the
// site's reader. The text comes back for the visitor to check against the paper before
// it goes on the table, because a model copying out a page can misread a digit.
import { CONFIG } from "./config.js";

const MAX_FILES = 6;
const MAX_SIDE = 1800; // pixels on the long side: enough to read print, small enough to send
const MAX_DATA = 6_500_000; // base64 characters for all pages together

function fail(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

async function base64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Shrink a photo to a JPEG no larger than MAX_SIDE on its long side. */
async function shrink(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
}

export class Pages {
  /**
   * Read photos or a PDF into text.
   *
   * :param files: File objects from a file input.
   * :return: A promise of {text, truncated}.
   * :raises Error: With `code` set to a message key the page can show.
   */
  static async transcribe(files) {
    if (CONFIG.readerRouter === CONFIG.scriptedRouter) throw fail("paste_read_unavailable");
    if (files.length > MAX_FILES) throw fail("paste_too_many");
    const pages = [];
    let size = 0;
    for (const file of files) {
      const pdf = file.type === "application/pdf";
      const data = await base64(pdf ? file : await shrink(file));
      size += data.length;
      if (size > MAX_DATA) throw fail("paste_too_large");
      pages.push({ media_type: pdf ? "application/pdf" : "image/jpeg", data });
    }
    const response = await fetch(`${CONFIG.readerRouter}/transcribe`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pages }) });
    if (!response.ok) throw new Error((await response.text()).slice(0, 240) || `HTTP ${response.status}`);
    const result = await response.json();
    if (!result.text || /^NOT_A_CONTRACT\b/.test(result.text.trim())) throw fail("paste_not_contract");
    return { text: result.text.trim(), truncated: Boolean(result.truncated) };
  }
}
