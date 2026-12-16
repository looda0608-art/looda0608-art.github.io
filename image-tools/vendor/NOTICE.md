# vendor/ — third-party files

## `heic2any.min.js`

- Version: **0.0.4** (`https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js`, unmodified)
- Project: https://github.com/alexcorvi/heic2any
- License: **MIT**
- What it does here: decodes HEIC/HEIF photo data in the browser so
  `/image-tools/heic-converter/` and `/image-tools/exif-stripper/` can read iPhone
  photos without any server. Loaded only when a HEIC file is actually dropped in
  (`ImgUtil.loadHeicLib()` in `assets/imgutil.js`).

`heic2any` bundles **libheif** (https://github.com/strukturag/libheif, **LGPL-3.0**)
compiled to WebAssembly, together with its HEVC decoder (libde265, LGPL-3.0).
The bundled code is served to the browser as the same unmodified file that npm
publishes, so the library stays replaceable by anyone who wants to relink it; the
corresponding sources are the upstream repositories above.

Note: no image data is involved in fetching this file — it is the decoder, not the
photo. All conversion still happens inside the visitor's browser tab.
