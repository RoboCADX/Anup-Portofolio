# CAD gallery

Start the portfolio with `start-portfolio.cmd` or `npm run dev`. Use the loopback address printed by Vite and choose **CAD**.

## Add models

1. Open **Owner access** on the local CAD page and enter your password.
2. Click **Unlock uploads** and select one or more STEP AP214 files up to 100 MB each. Select a single file to add a custom title or preview.
3. Click **Add to gallery**, then **Lock uploads** when finished.

Your password stays valid until you change it. Sign in again after refreshing the page, restarting the server or reaching the eight-hour session limit. To reset the password, run `CAD-Owner.cmd` under the Windows account that runs the portfolio. Type your new password twice. The terminal hides your typing. Anyone with access to that Windows account can reset the password.

## Storage and publishing

The server checks the owner session and the STEP exchange header before saving. It checks the AP214 schema and file structure, not geometric correctness. Use **View in 3D** to inspect the generated mesh. Download the original STEP file for measurements and detailed CAD work.

The library lives in `static/cad`. Back up that folder with the project. Run `npm run build` after adding files. Only the generated `dist` folder is intended for static publishing. Visitors can preview and download every model in that build. To make later changes visible on a hosted site, publish a fresh build. Keep Vite and the owner workflow local.
