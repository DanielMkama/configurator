# Shower configurator

Upload a photo of a shower or bathroom, then try tile, metal finish and time-of-day light on it.

```bash
npm install
npm run dev        # http://localhost:3000
```

## How it works

- **Preview mode (default, no key needed).** On-device canvas rendering in `src/lib/preview.ts`. The tile pass recolours the masked surfaces and keeps the photo's own shading, the metal pass gradient-maps the masked fixtures, and the light pass grades the whole frame continuously from Morning (0) through Late afternoon (1) to Night (2).
- **Masks.** Use *Paint mask* to mark surfaces to re-tile (blue) and metal fixtures (amber). The two sample scenes come with masks built in. Your own uploads start empty.
- **Generate.** `POST /api/apply` builds a prompt from the configuration and calls the configured provider (`src/lib/providers/`). The API key never leaves the server. If no provider is configured, the route returns `501` and the UI stays in Preview mode.
- **Shareable state.** Tile, metal, light, pins, dimensions and photo ID are kept in the URL hash, for example `#photo=walk-in&tile=sage&metal=black&light=0.4`. Uploaded photos and masks are saved only in this browser's IndexedDB and are never put in links.

## Enabling AI generation

Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY`. To add another provider, implement `ImageEditProvider` in `src/lib/providers/types.ts` and register it in `src/lib/providers/index.ts`.
