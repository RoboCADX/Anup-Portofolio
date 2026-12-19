# Anup Kumar Singh | CAD Design & Robotics

[View the live portfolio](https://anup-kumar-singh-portfolio.vercel.app/)

A personal engineering portfolio for mechanical design, manufacturing and robotics work at Marwadi University. Visitors can inspect the geometry of five designs, download the original STEP AP214 exchange files and explore projects including the [Robotic Arm Tutor](https://6-axis-robotics-arm-tutor-vxcicxn5u4oakcsxd4u5nf.streamlit.app/).

## Features

- The homepage pairs an expandable portrait with an introduction, résumé and contact links.
- Light, dark and system modes work with blue, violet, teal and amber accents. The browser remembers both choices.
- The CAD gallery includes a coil spring, bevel gear pair, belt drive, cylindrical sleeve and leaf spring. Select a model and choose **View in 3D**. Drag to orbit and scroll or pinch to zoom. With the canvas focused, use the arrow keys, plus, minus and Home.
- The public build is read-only. Password-protected local tools let the owner update the portrait and add STEP files.

## Run locally

Use Node.js 22.12 or newer in the 22.x line, or a compatible recent LTS release. Use npm with the committed lockfile.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite. On Windows, `start-portfolio.cmd` also starts the development server using the portable Node runtime if available.

## Build and preview

```sh
npm run build
npm run preview
```

The build writes a static site to `dist/`. It checks each STEP file against its SHA-256 directory name, triangulates it using Open CASCADE through occt-import-js, and writes a GLB with glTF Transform. Three.js loads the GLB only when a visitor opens the interactive viewer. The STEP download remains byte-for-byte identical to the original. Browsers without WebGL can use the saved previews.

The Vite preview command also mounts local management routes. To test the exact public experience, serve only `dist/` with a static file server.

## Update the gallery

Run `npm run owner` or `CAD-Owner.cmd` to set a local owner password. Open **CAD → Owner access** on the development server. See [the gallery guide](CAD-GALLERY.md) for file limits and sign-in details.

Check that each new design is cleared for publication before committing. Keep unredacted documents, credentials, private CAD sources and archives outside `static/`. Every file in that folder can become public. Verify that the résumé contains only approved contact details.

## Deployment

The Vercel configuration uses the Vite preset, `npm ci`, `npm run build` and `dist/`. No client-side secrets or environment variables are required. With the GitHub integration connected, pushing a reviewed commit to `main` triggers production deployment. Local uploads become public only after their files are committed, pushed and deployed.

## Project map

| Path | Purpose |
| --- | --- |
| `src/App.jsx` | Content, project links and navigation |
| `src/Appearance.jsx`, `src/Portrait.jsx` | Theme controls and profile interaction |
| `src/CadGallery.jsx`, `src/StepViewer.jsx` | Downloads, interactive model viewer and local owner controls |
| `tools/` | Local authentication, STEP checks and geometry conversion |
| `static/cad/` | Approved STEP files, saved previews, portrait and model metadata |
| `static/` | Public résumé, project illustrations, fonts and font licenses |

## Credits

The project originated from [Anish Thakur’s portfolio](https://github.com/anish-thakur-code/anish-thakur-portfolio). The current design and content focus on Anup Kumar Singh’s engineering work. Manrope and IBM Plex Mono are hosted locally with their license files. The project illustrations are concept renders. The CAD viewer is generated from the downloadable models.
