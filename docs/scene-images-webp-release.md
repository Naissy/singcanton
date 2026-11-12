# 96-scene WebP integration

All 96 course scenarios use the approved clear-color-block illustration series. The original 10 approved images are preserved; the remaining 86 were generated for their respective lesson dialogue. Original PNG files and complete prompts remain in `output/hong-kong-clear-blocks-96-v1/`.

The website uses only optimized WebP files, copied from `output/hong-kong-clear-blocks-96-webp-v1/`. Provenance, dimensions and hashes are retained in `scene-images-webp-manifest.json`.

- `web/learn/scene-images.mjs` maps every lesson ID to 480 × 320 and 960 × 640 images.
- Both image sizes are under the versioned `web/learn/images/scenes/clear-blocks-v1/` directory, with immutable caching. Use a new versioned path if any image changes later.
- Scene lists, the dialogue sidebar and saved scenes use small thumbnails with lazy loading. The dialogue cover uses responsive image selection, eager loading and high priority.
- Fixed dimensions reserve image space; a missing image falls back to the lesson title. Character avatar behavior, dialogue, pronunciation, recording and favorites are unchanged.
- The 960px set totals 3,282,298 bytes, 52% less than the previous 960px WebP set. The 480px set totals 1,376,522 bytes. These are file-size comparisons, not measured page-load timings.

Validation and release deployment results will be recorded after the matching Preview and Production checks.
