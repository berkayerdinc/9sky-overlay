# What the license covers, and what it doesn't

The code in this repository is © 2026 9SKY and contributors, under the [GNU GPL, version 3](LICENSE).

## Not covered by the GPL

- **Game art, names and texts.** Path of Exile 2 images (`src/alem/alem`, `src/alem/poe`, `src/img`) and the names and stat texts in the data files belong to Grinding Gear Games. They are here only so the overlay can show the game's items and characters. We can't give you a license for them. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
- **The 9SKY name and logo** (`build/`, `src/tray.png`). A changed version you share needs its own name and icon.
- **The build guides** on ninthskygames.com, which the app loads while it runs.

## Not in this repository

The tables that translate item texts copied from a non-English game client ship with the installer, not with the source. Without them the app reads English item texts.

## Other people's work

| What | Where | License |
|---|---|---|
| [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2), © 2020 Alexander Drozdov and contributors | rune socket table in `src/mods.mjs`, test items `test/fixtures/items/ee2-*.txt` | [MIT](licenses/exiled-exchange-2-MIT.txt) |
| [Remix Icon](https://remixicon.com) 4.6, © Remix Design | icon paths in `src/alem/ikon.js` and a few pages | [Apache 2.0](licenses/remix-icon-4.6-Apache-2.0.txt) |
| Marcellus SC, © 2012 Brian J. Bonislawsky DBA Astigmatic | `src/alem/fonts/marcellus-sc*.woff2` | [SIL OFL 1.1](src/alem/fonts/MARCELLUS-OFL.txt) |
| [TikTok Sans](https://github.com/tiktok/TikTokSans), © 2024 TikTok Inc. | `src/alem/fonts/TikTokSans.woff2` | [SIL OFL 1.1](licenses/tiktok-sans-OFL.txt) |
| Electron, electron-updater, linkedom and their dependencies | npm packages | MIT, ISC and similar: see each package |

## Additional permission (GPL section 7)

You may combine and share this code together with the game art, names and texts and the 9SKY name and logo listed above, although they are not under the GPL. This permission is only about the code: it gives no rights to those files themselves.
