# Watchword

Watch YouTube videos, read synchronized transcripts, and add timestamps or screenshots to your notes in desktop Obsidian.

> **Screenshot placeholder:** A note, video player, and synchronized transcript side by side.

Your transcripts live in your notes, ready to read and search even when you're offline.

## Get started

1. Enable Watchword under **Settings → Community plugins** in desktop Obsidian 1.14 or newer.
2. Open or create a note and add a YouTube URL.
3. Run **Watchword: Transcript: create or update from YouTube** to save captions. Choose a linked video or enter a URL in the dialog.
4. Run **Watchword: Video: open or change workspace...** and choose a layout. Assign any desired shortcuts under **Settings → Hotkeys**.

No other plugins are required.

## Your video workspace

Choose **Note + video**, **Note + transcript** (background audio), **Note + video + transcript**, or **Note only**. The note's header button opens or closes its workspace; **Video tools** offers individual player and transcript controls. Watchword uses the note's first YouTube link for its video session.

The last layout, pane sizes, pop-out positions and playback progress are remembered per note and video. Reopening a workspace starts paused; when you play, choose whether to resume or start at the beginning. Clicking a timestamp plays at that time immediately. Changing the video URL starts a separate session.

Drag panes into other windows or monitors as needed. **Video: cycle panes** moves focus between visible associated panes, and a subtle focus indicator marks the active pane. The transcript can sit in the sidebar, below or beside the video; use its placement button or **Transcript: toggle below / beside video**. Enable **Show pane tabs and navigation** in the transcript toolbar when you need its native tab controls.

The player toolbar provides playback, speed, transcript navigation, timestamp and screenshot actions. Click the time display or use **Video: go to time...** to seek by seconds, `m:ss`, `h:mm:ss` or a timestamped URL. The timeline marks timestamps in your note. Zoom with the mouse wheel, drag to pan, and double-click to reset. YouTube captions over the picture are off by default and can be enabled in settings; captions burned into the video cannot be removed.

### Player keys

These keys apply only while the player has focus, so they do not interrupt typing in a note. The player's **?** button shows its keyboard help.

| Key | Action |
| --- | --- |
| Space / K | Play or pause |
| J / L | Back or forward 10 seconds |
| ← / → | Back or forward 5 seconds |
| Page Up / Page Down | Back or forward one minute |
| Home / End | Start / end of video |
| `[` / `]` | Previous / next transcript timestamp |
| `<` / `>` | Slower / faster |
| `+` / `-` / `0` | Zoom in / out / reset |
| C | Show or hide transcript |

## Read and search transcripts

**Video: show or hide transcript** opens the note's saved transcript. Choose **Paragraphs**, **Sentences**, or the original **Captions**; changing the view does not rewrite the note. Paragraphs group complete sentences for reading; sentences and captions show timestamps and playback highlighting. Approximate sentence starts are marked **≈**.

For recognized `>>` caption turns, Paragraphs starts a new paragraph and both reading views show a subtle turn marker. Markers do not identify speakers, and captions may omit turns. The original notation remains in Captions and in the saved note.

Watchword uses caption language metadata when available. Other or unknown languages use a simpler paragraph grouping; text without sentence punctuation may be grouped as captions instead. Older transcripts remain readable. Changing their text or timing links can invalidate saved word timings.

The panel normally follows playback. Browsing or searching temporarily holds automatic scrolling without changing the follow preference. Press **Esc** on a row, play a selected row, or use **Follow video** / **Show playing passage** to return to the playing passage. Selecting a sentence does not seek or start playback.

Select transcript text across one or more passages and press **Ctrl+C** (or **Cmd+C** on macOS) to copy it without timestamps, or choose **More → Copy selection with timestamp**. The timestamp is a Markdown link to the start of the first selected passage; a partial passage or uncertain timing is marked **≈**. Clicking a sentence or caption also offers **Copy selected sentence/caption** and, under **More**, a timestamped version. These actions copy text without changing the note or playback.

### Search and navigation

Open search with the magnifying glass, **Ctrl/Cmd+F** in the transcript, or **Video: search transcript**. Search matches all words in any order by default; settings can require a literal phrase or change highlighting. The search bar's filter button shows only matching rows.

> **Screenshot placeholder:** Transcript search with highlighted matches and filtering enabled.

| Key | Action |
| --- | --- |
| Enter / Shift+Enter | Next / previous match in Obsidian-style search |
| F3 / Shift+F3 | Next / previous match in either search mode |
| Tab | Accept the match without playing and restore the full transcript |
| Ctrl/Cmd+Enter | Play from the match |
| Ctrl/Cmd+G | Cancel and return to the previous position |
| ↑ / ↓ or Ctrl+P / Ctrl+N | Move through transcript rows |
| Home / End | Select the first / last visible row |
| Enter / Shift+Enter on a row | Play from the row / seek without playing |
| Esc on a row | Clear selection and return to the playing passage |

In **Emacs-style** search, Enter accepts and Esc cancels; repeating a directional shortcut before typing recalls the last query. In **Obsidian-style**, Esc accepts. Search hints and **More → Keyboard help** show available shortcuts.

For transcript-only Emacs shortcuts, open **Watchword settings → Transcript panel**, click the forward or reverse shortcut field, and press the keys—for example, Ctrl+S or Ctrl+R. Use the clear button to remove a binding. These shortcuts are unassigned by default and work only while the transcript pane has focus, so the same keys can search notes. Use Ctrl, Cmd or Alt with a letter, digit or F1–F12, optionally with Shift; built-in transcript keys and duplicate forward/reverse bindings are reserved.

Alternatively, assign Watchword's directional commands in **Settings → Hotkeys**. If using [Incremental Search](https://github.com/notuntoward/obsidian-incremental-search), its directional commands can search both notes and transcripts. Do not assign the same **global** hotkey to both plugins; transcript-only shortcuts can reuse a global note-search binding.

### Transcript safety and timing

Transcripts are folded on opening by default and protected from editing in Source mode and Live Preview. Enable Obsidian's **Settings → Editor → Fold heading** to use the heading arrow. Selection and copying remain available. To edit, use the padlock beside the heading or **Unlock transcript for editing**, confirm the timing warning, and relock when finished. Protection resets when the editor closes and cannot prevent external edits or another plugin from replacing the file.

Creating or updating a transcript replaces only its recognized transcript section, preserving the rest of the note and its properties. The **Transcript heading** setting defaults to `Transcript`; older recognizable transcripts remain supported. If multiple candidate sections make the choice ambiguous, Watchword asks you to resolve it. **Transcript: rename other transcript headings to the current name** previews unambiguous candidates before changing headings.

YouTube caption downloads include available word timings. If a transcript needs repair, Watchword offers **Redownload transcript**; you can also use **More → Get timings** or **Transcript: time sentences from YouTube captions**. You must approve the download and any replacement when wording or timing differs. Cancel leaves the note unchanged; no note text is uploaded. Older captions and compatible saved timings still work offline, and **Compact saved timings** can migrate an old timing property without downloading captions.

## Add timestamps and screenshots

Use the player or transcript buttons, or the commands below, to copy or insert a timestamp. The main controls use the selected transcript time when available, otherwise the current playback time. Transcript-row controls use that row's time. Choose separate formats for insertion and copying in settings.

Click the camera and drag an area, or Shift-click for the whole picture. Screenshots are saved as PNG attachments and can be inserted into the note or copied with a timestamp. Right-click the camera for explicit capture and destination choices. The captured frame's time is used for screenshots, even when a transcript row is selected.

YouTube's player overlays (including paused-play buttons, titles, menus and recommendations) are hidden before the video is revealed and stay hidden during timestamp seeks, playback and screenshots. The player retains enabled captions, the initial poster and playback errors; screenshots retain enabled captions and the current zoom/crop. If the embedded frame cannot be prepared safely, Watchword reports the failure instead of revealing unsuppressed controls.

> **Screenshot placeholder:** A note showing an inserted timestamp and video screenshot.

Insertion works in ordinary Markdown notes as well as literature notes. Watchword preserves list structure and selected text, and moves an insertion outside unsafe blocks or the protected transcript. A marker shows the next insertion target while the note is unfocused; the inserted line briefly flashes. If the note cannot be edited or the editing target is ambiguous, Watchword copies the timestamp or saved screenshot link instead and explains why. Conflicting transcript selections are reported rather than guessed. Playback pauses for timestamp and screenshot actions by default; this can be disabled.

Clicking a timestamp opens the associated workspace and plays at that time. Ctrl/Cmd-click opens the alternative destination, according to **Timestamp link click**. From the keyboard, use Obsidian's **Follow link under cursor** (usually Alt/Option+Enter). With [Steady Links](https://github.com/notuntoward/obsidian-steady-links), Enter can follow a timestamp in Live Preview.

### Preview a timestamp or screenshot

Hold Ctrl (Cmd on macOS) with the cursor on a timestamp link, or on a bare YouTube URL that includes a time, to see a preview without leaving the note. The preview shows the note's saved transcript around that moment, with the current passage highlighted, plus the screenshot saved for that timestamp when the note has one. Nothing is downloaded and no video plays while you peek.

Hold Ctrl and press Enter (Cmd+Enter) to pin the preview open. While pinned, the arrow keys, Page Up/Down, Home/End and the Emacs scrolling keys scroll the transcript; Esc or Ctrl+G closes the preview and returns the cursor to the note. Enter opens the video at that timestamp exactly as clicking the link would, including the **Timestamp link click** setting, and Ctrl/Cmd+Enter behaves like Ctrl/Cmd-click. The network is used only when you open the video this way.

Holding Ctrl on a Watchword screenshot embed shows the image itself. Pinned, Enter opens the video at the screenshot's time when the same list item or paragraph has a timestamp for that moment. Screenshots are recognized by Watchword's file name pattern (for example `My Note 2026-12-13 @2m05s.png`). A renamed screenshot is neither previewed nor paired with a timestamp.

Previews work in Source and Live Preview. Reading view is not supported.

## Commands

These shortcuts are suggestions, not defaults. Assign commands in **Settings → Hotkeys** and check for conflicts; adapt Ctrl to Cmd on macOS where appropriate. A dash means no suggestion. Legacy aliases appear only when already bound.

| Command (prefixed `Watchword:`) | Suggested shortcut | Description |
| --- | --- | --- |
| Transcript: create or update from YouTube | — | Download or replace the transcript. |
| Transcript: time sentences from YouTube captions | — | Repair sentence timing from captions. |
| Transcript: cancel caption timing | — | Cancel a timing request. |
| Transcript: rename other transcript headings to the current name | — | Rename recognized transcript headings. |
| Unlock transcript for editing / Lock transcript | — | Allow or prevent transcript edits. |
| Video: open or change workspace... | Ctrl+Alt+W | Choose note, player and transcript panes. |
| Video: cycle panes | Ctrl+Alt+M | Focus the next associated pane. |
| Video: close player and transcript | Ctrl+Alt+Q | Close media and save progress. |
| Video: show or hide transcript | Ctrl+Alt+T | Toggle the transcript panel. |
| Transcript: toggle below / beside video | — | Change transcript placement. |
| Video: search transcript | Ctrl+Alt+F | Open and search the transcript. |
| Transcript search: Forward Emacs / Reverse Emacs | — | Search in the focused transcript. |
| Video: play or pause | Ctrl+Alt+P | Toggle playback. |
| Video: back 10 seconds / forward 10 seconds | Ctrl+Alt+J / Ctrl+Alt+L | Seek without changing playback state. |
| Video: go to time... | Ctrl+Alt+G | Seek to a time or timestamped URL. |
| Video viewer: faster playback / slower playback / normal speed | — | Change playback speed. |
| Video: previous transcript timestamp / next transcript timestamp | — | Seek to the adjacent transcript unit. |
| Video: copy timestamp / insert timestamp | Ctrl+Alt+C / Ctrl+Alt+I | Copy or insert the selected or current time. |
| Video viewer: open in browser at the current time | — | Open playback in a browser. |
| Video viewer: screenshot (drag an area) / screenshot of the whole picture | — | Capture and copy a screenshot. |
| Video viewer: insert screenshot (drag an area) / insert screenshot of the whole picture | — | Capture and insert a screenshot into the note. |

Playback and timestamp commands work from the associated note, player or transcript. Screenshot commands require an open video pane.

## Settings at a glance

| Area | Options and defaults |
| --- | --- |
| YouTube transcripts | Initial workspace: **note + video**; collapse transcript on open: **on**; transcript heading: **Transcript**; focus indicator: **on**. |
| Transcript panel | Search behavior: **Obsidian-style**; matching: **all words**; highlight all: **always**; initial location: **right sidebar**; follow playback: **on**. Set transcript-local search shortcuts here. |
| Video viewer | Initial location: **split next to note**; YouTube captions: **off**; timestamp click: **play in workspace**; screenshot action: **insert into note**; pause for timestamp and screenshot actions: **on**. |
| Timestamp formats | Insert: **match current list**, with unordered, ordered, task and plain-link options. Copy: **timestamp link only**, with list alternatives. |
| Insertion marking | Target marker and insertion flash: **on**. Adjust flash direction, duration, width and theme or custom colors. |

## Captions and offline use

Watchword gets transcripts from YouTube captions when they're available. Saved transcripts can be read offline; downloading captions and playing videos require an internet connection.
