# Filter & Search 1.1: release notes

Visual version **1.1.0.0**, the next number after the published 1.0.1.0. By the owner's decision every fix before submission keeps 1.1.0. Before each import, remove the visual from the page and the Visualizations pane and reopen the report, so Desktop does not keep an older copy. GUID `fieldFindScope6F2E2BC419F64B839AFD02C06EFD2148` is unchanged, so 1.1.0 is an update of the listed visual and not a new one. Date Filter Pro licensing, the Service ID and the one Basic "In" filter on the Record key are also unchanged.

Existing reports look and behave the same after the update. Every new setting starts at 1.0's behaviour. The only visible additions are the **?** tips button and the Dates and Help cards in the Format pane.

## What is new

### Fixes
- The field well is now called **Record key**, without "(prototype)". Every field well has a short description, in English and Dutch.
- The support link in the package points at `main` instead of the `fix/0.6.2-build-validation` branch.
- Updated build tools: `websocket-driver` 0.8.3 (override), ESLint 10.17.0, `@typescript-eslint/parser` 8.76.0 and minimatch 11.0.19, plus lock-file updates from `npm audit fix` without `--force`. `npm audit` reports 0 vulnerabilities, and the full `npm run package` gate passes again.
- Messages no longer call the visual a prototype.

### Help inside the visual
- **Welcome screen.** While the Record key or the search/date fields are missing, the visual shows three steps and ticks each one off as its field well is filled. This replaces 1.0's cut-off red error. A visual shorter than 150 px shows the same steps on one line, with the full text on hover. The screen can be switched off under Format › Help.
- To make this work, the data mapping now accepts any well being filled first (one condition, no minimums). Before, Power BI sent no data until a search or date field was present, so the visual could not tell which step was done.
- **Plain set-up notes.** A date hierarchy gives one note per date column, saying what to click ("“Delivery date” was added as Year, Quarter, Month, Day. In Date fields, click the arrow next to it and choose Delivery date."). A column from another table now says so and says what to do. These notes show in amber in the options row until a search shows a count, and they never block searching.
- **? tips.** Three tips (Search, Clear, Dates). The options row shows one at a time with ‹ ›. A visual at least about 170 px high shows all three under the bar. The button can be switched off under Format › Reader options › Tips (?).

### Format pane
- Search: **Start after (characters)** 1–5 (default 1) and **Wait after typing (ms)** 0–2000 (default 400, as in 1.0). Enter always searches.
- Reader options: **Dropdown (needs about 200 px)** as a fourth style, **Count word** (for example "deliveries"), **Clear button (×)** and **Tips (?)**.
- Dates (new card): **Date format** (20 Dec 2026, 20-12-2026 or 2026-12-20) and a switch for each quick date.
- Help (new card): **Welcome screen** and **Language** (Follow Power BI, English, Nederlands).

### Dropdown options style
The search bar is one line with an **Options** button. Its ·N badge counts the options that differ from the defaults. The panel opens down inside the visual. It lists Match, Search in, Match in and Date with their values, the two switches, Reset, Clear all, the count and the ?. Esc, the button or a click elsewhere closes it. If the visual is shorter than 200 px, it falls back to the inline second row by itself, and to the options button below about 70 px.

### Date Filter Pro quick dates
Today, Last 7 days, This month, Last month and This year. In the options row they sit behind a **Quick dates** chip in the date editor, so the date field stays visible. In the dropdown panel they show directly. A quick date applies at once as a fixed range worked out from today, and the chip shows its name ("Delivery Date · This month"). Readers without a licence get Microsoft's notice, exactly as for the other date actions.

### Dutch and English
All text in the visual, the Format pane and the field-well names is in English and Dutch. The visual follows the reader's Power BI language. The author can force one language under Format › Help. Field names come from the model and are not translated. Dutch month names are used in dates ("8 okt 2026"). The licence notes keep their French and Arabic versions when the language follows Power BI. The SDK warning "Localizations" is gone.

### Fixes from the owner's Desktop test (20 Dec 2026)
- **Count in a short visual.** In the one-row bar (and the dropdown bar), 1.0 showed the count only from 460 px wide. Now the bar shows the full count ("32 matches") when there is room and only the number ("32", full text on hover) when it is tight. Below about 260 px it shows no count. The Match count switch still turns it off.
- **Notes in a short visual.** An amber ⚠ appears in the one-row bar when a column was added wrongly. Before, the note was only behind the options button. Clicking the ⚠ shows the full note.
- **The note names the right well.** A date hierarchy dropped in Search fields now says "In Search fields, click the arrow…" instead of always saying Date fields. The same applies to the welcome screen and the Dutch text.
- **Format pane labels no longer cut off.** Show field names (was "Field names in placeholder"), More button (···) (was "Accents and live search"), Hint colour, Welcome screen, Quick: Today … This year. The Show options values are now Second row, Options button, Hidden and Dropdown, with the height rules in the tooltip. Dutch labels were shortened the same way. A browser check keeps every label within the width the Format pane shows.

### From the owner's second Desktop round (20 Dec 2026)
- **Narrow visuals (under 560 px).** The options row uses short words (Starts, All, Any; Begint, Alle, Eén). The date chip shows only the date ("This year") and the count only the number ("3,432"), each with the full text on hover. The chips scroll before the count is ever cut off. In the date editor the column name becomes the 📅 icon and Between becomes one box ("1 Jan – 31 Dec 2026", which you can also type). Remove becomes ×, so the dates, Apply and × always fit.
- **Clearer options in a short visual.** The bar has a labelled **Options** button with a ·N badge for changed options. The open options get a light tint, a **‹ Search** back button and, with room, an **Options:** title and small labels (Match, In). Inside a choice the row says where you are (Date:, Match:) and the back button says where it goes.
- **Welcome steps side by side** in a wide, low visual (from 480 px wide and 96 px high). The explanation under each step title shows whenever it fits, measured in the visual: a 150 px box in Desktop has room for it (found while testing the sample report). The vertical card now starts at about 190 px. The one-line version sits at the top.
- **Paste a list.** Paste a column or row of codes from Excel and the lines become "a; b; c" and are searched at once. A record matches when any item matches. You can also type ; between items. Commas stay part of the text, because product names contain them. Up to 500 items and 10,000 characters (was 512). The count shows "N not found" in amber; clicking it lists the missing items. A new tip, **Paste a list**, explains it. Exact lists use a fast lookup.
- **Numbers in a pasted list ignore leading zeros and match whole codes.** Excel drops leading zeros, so 498028 now finds 00498028 in a text column with every match type. A short number such as 4980 no longer matches inside longer codes (14980555) or names. Items with letters keep the chosen match type. A single search without ; is unchanged.
- **A hint when nothing matches.** One clickable next step, in this order: Clear the date, Try Contains, Search all fields, Try Any field, Ignore accents. It only suggests options the author lets readers change.
- **Changed chips explain themselves.** Hovering a blue chip says "Changed from the report default. Reset it under ···."
- **The date never disappears in a narrow row** (found while testing the sample, 20 Dec). The date box and **Apply** now stay put; only the chips before them scroll. Below 720 px the date row uses short words (Quick, Before) and Between becomes one range box. Below 560 px the ‹ › day buttons go (↑ ↓ still change the day). When a row does not fit, its title ("Quick dates:") steps aside first, then small ‹ › buttons show there is more. In the owner's 470 px report all five quick dates now fit.
- Not in this build: bookmarks restoring the typed text. That would mean writing the reader's search into the report on every search, which the visual deliberately never does; it needs its own decision for 1.2.

## Where 1.1.0 differs from the approved sketches
- **Licence message.** The sketch drew a lock note inside the visual. 1.1.0 keeps 1.0's rule: a missing licence shows only Microsoft's own notice (`notifyFeatureBlocked`), with no sales prompt inside the visual. The certified 1.0 was approved this way.
- **Too many matches.** The real behaviour is "the previous filter was kept", not "the report is not filtered yet", and the message says so.
- **Quick dates in bookmarks.** The sketch said a bookmark keeps meaning "the current month". The visual saves only the resulting filter, never the query (by design: reader actions never write report properties), so a saved quick date keeps its dates.
- **Wait after typing.** The default is 400 ms, as in 1.0, not the 300 ms in the sketch. That way existing reports are unchanged.
- **Reader controls.** The existing Reader options switches already do this: switched off, the author's setting applies and readers cannot change it. Their description now says so, and no second card was added.
- **Dutch "Any field".** The sketch said "Elk veld". That means "every field", so Any field is "Eén veld" and Every field is "Elk veld".

## Evidence (simulated host, not Power BI Desktop or Service)
- `npm run package`: licensing check, metadata, toolchain, certification precheck, ESLint, typecheck, 659 unit tests, `npm audit` (0 vulnerabilities) and `pbiviz package --certification-audit` (no external requests). It produced `dist/Filter_Search_1.1.0.pbiviz`.
- `scripts/test-ui.py`: 126 of 126 existing browser checks pass. Some checks were updated on purpose (Between at 600 px is now one range box): the card list now includes Dates and Help, and a missing key now shows the welcome screen instead of a red error.
- `scripts/test-ui-110.py`: 114 of 114 new browser checks pass, including the date box and Apply fully visible at every width from 300 to 700 px (one and two rows), and the Desktop-test fixes at the owner's sizes (470 px two-row and one-row, 1150 × 145 and 1150 × 115 welcome, and no step cut off from 96 to 150 px). They cover the welcome screen, notes, tips, the dropdown and its fallback, quick dates, date formats, search settings, Dutch/English (author choice and nl-NL host) and readers without a licence. No console errors and no network requests.
- `scripts/test-render-lifecycle.py`: 13 checks. `scripts/test-release-smoke.py`: 22 checks.
- `scripts/test-licensing-browser.py`: the unconfigured-package part passes (10 checks). Its in-memory fixture part cannot run against minified SDK builds, because the Service ID constant is inlined. This limitation predates 1.1.0; the 1.0.1 build has it too. The licensed and unlicensed paths are covered instead by `test-ui-110.py` with the host licence simulator.

## Owner tests before submitting (Power BI Desktop and Service)
1. Open an existing 1.0.1 report and import 1.1.0. The report should look the same apart from the **?**.
2. Start a new visual and add the wells one by one. Each step should tick and the bar should appear after the key and a search field.
3. Drag a date with its hierarchy into Date fields. Check the note and switch the field to the plain column.
4. Reader options › Show options › Dropdown on a tall visual, then make it short. It should fall back to the inline row.
5. With the Date Filter Pro test licence: Date › Quick dates › This month. Then without a licence, check that Microsoft's notice appears.
6. Set Power BI Desktop to Nederlands (File › Options › Regional settings) and check the visual and the Format pane.
7. Publish to the Service and repeat 5 with the Visual Tester account.
