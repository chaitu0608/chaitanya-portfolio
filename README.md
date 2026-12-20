# Chaitanya Dhamdhere — Portfolio

Terminal-inspired engineer log portfolio built with React, Vite, TypeScript, and Tailwind CSS.

**Live:** [cdhamdhere.xyz](https://www.cdhamdhere.xyz)

## Sections

- **About** — identity dossier, typewriter bio, polaroid photos
- **Experience** — roles + education
- **Projects** — flagship work with live previews
- **Skills** — logo marquee by category
- **Contact** — email, socials, message form

## Tech stack

- React 19 + Vite 5 + TypeScript
- Tailwind CSS + Framer Motion
- React Router (SPA)
- Vercel Analytics
- Vercel serverless `/api/contact` + Resend

## Project structure

```
src/
├── components/
│   ├── log/          # Main sections (About, Work, Experience, Skills, Contact, LogNav, …)
│   ├── loader/       # Boot gate + pen signature
│   ├── ui/           # shadcn-style primitives
│   ├── ContactModal.tsx
│   └── CommandPalette.tsx
├── data/
│   ├── portfolio.ts  # Personal info, experience, projects
│   ├── skills.ts     # Skill categories
│   └── photos.ts     # Polaroid album
├── lib/
│   └── resume.ts     # Resume URL helpers
├── pages/
│   ├── Index.tsx
│   └── NotFound.tsx
api/
└── contact.ts        # Resend email handler
public/
└── ChaitanyaResume.pdf
```

## Local development

```bash
npm install --legacy-peer-deps
npm run dev          # http://localhost:8000
npm run build
npm run typecheck
npm run lint
```

**Contact API locally:** `npx vercel dev` (plain `npm run dev` does not serve `/api/contact`).

## Cloudinary image delivery

The site uses cloud `dlejfav7z`. Images without a verified upload still load from
`public/`. The browser asks for a size appropriate to each component and retries
the original file if the optimized version fails. The gallery video already uses
Cloudinary. Keep the resume, metadata, fonts and application files on the site.

1. Run `npm run media:plan` with Node 22.1+ to check the image list and size without uploading.
2. In [Cloudinary API Keys](https://console.cloudinary.com/settings/api-keys), copy
   the environment variable for this cloud into the Git-ignored `.env.local` at the
   project root. Use `CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@dlejfav7z`.
   Never use a `VITE_` prefix or commit credentials. An existing unsigned preset
   that accepts custom public IDs also works via `CLOUDINARY_UPLOAD_PRESET`.
3. Run `npm run media:upload` to publish the listed portfolio images. The script
   uses content hashes, disables overwrites and verifies image delivery before
   updating `src/data/cloudinary.json`. Rerun after an interruption to resume.
4. Run `npm run media:plan` again, then `npm run build`. Commit the updated
   manifest alongside any changed images. The deployed site needs no upload secrets.

To add a photo, include its public path in `scripts/cloudinary.mjs` and render it
with `MediaImage`. To revert one image to local delivery, remove its manifest entry.
This does not delete the cloud copy.

## Deployment (Vercel)

1. Connect repo to Vercel
2. Build: `npm run build` · Output: `dist`
3. [`vercel.json`](vercel.json) includes SPA rewrites and security headers

### Contact form env vars

Add in Vercel → Settings → Environment Variables (see [`.env.example`](.env.example)):

| Variable | Purpose |
|----------|---------|
| `RESEND_API_KEY` | Resend API key |
| `CONTACT_TO_EMAIL` | Your inbox |
| `CONTACT_FROM_EMAIL` | Verified sender |

Redeploy after adding variables. Test **Send a message** on the live site.

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `⌘K` / `/` | Command palette |
| `j` / `k` | Next / prev section |
| `g` then `a/w/e/s/c` | Jump to about / work / experience / skills / contact |

## License

Private — © Chaitanya Dhamdhere
