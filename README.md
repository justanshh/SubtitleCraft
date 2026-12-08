<p align="center">
  <img src="assets/banner.svg" alt="SubtitleCraft - subtitle generator for EffectCraft" width="100%">
</p>

# SubtitleCraft

**SubtitleCraft** turns narration or SRT text into editable, animated subtitle layers inside **EffectCraft**. It is a ScriptUI panel: paste your text, choose a look, and generate.

Version **1.0.0** · Free · Desktop EffectCraft only · by **justAnsh**

---

## Install

1. Download `SubtitleCraft-v1.0.0.zip` and unzip it.
2. In EffectCraft, choose **File > Scripts > Install ScriptUI Panel...**  
   (the PluginCraft install guide calls this **Scripts > Install UI Panel**).
3. Select `SubtitleCraft.jsx`.
4. Open **SubtitleCraft** from the **Window** menu, or run it from **File > Scripts** as a floating palette.

> If Windows blocks the file, right-click `SubtitleCraft.jsx`, open **Properties**, and choose **Unblock**.

---

## Quick start

1. Select the composition you want subtitles in.
2. Paste plain narration **or** the contents of an `.srt` file into the text box.
3. Pick a preset, then adjust the font, colors, outline, shadow, and animation if needed.
4. Set **Split** and **Words** for plain text, or let SRT timings drive the result.
5. Click **GENERATE SUBTITLES**.

Generated layers are normal, fully editable text layers named `SUB_001`, `SUB_002`, and so on. The whole run is a single undo step.

### Plain text

| Control | What it does |
| --- | --- |
| **Split** | Split by sentences, by words, or treat each manual line as its own subtitle. |
| **Words** | Maximum words in each subtitle chunk (ignored in Manual lines mode). |
| **Lines** | Wrap a chunk into 1, 2, or 3 balanced lines. |

### SRT

Paste the **entire** SRT file contents into the text box. SubtitleCraft detects the timestamp lines automatically and:

- uses the cue start/end times,
- keeps the cue text and line breaks,
- ignores **Layer duration** and **Layer gap**,
- still applies the font, colors, outline, shadow, case, and animation,
- reports cues that were skipped because of a bad timestamp or empty text.

The split controls and duration/gap fields are greyed out while SRT text is detected. If timestamp lines are present but no cue can be parsed, the remaining narration is used as plain text instead of blocking the run.

> SRT is pasted rather than loaded from a file dialog, because EffectCraft's scripting file dialogs are non-interactive in current builds. This keeps the panel reliable.

### Start at playhead

When **Start at playhead** is off, the first subtitle begins at the composition start. Turn it on to begin at the current playhead instead. For SRT, every cue is shifted by the same amount.

---

## Features

- **7 presets** — FireShip, Cinematic, Minimal, Terminal, Bold Pop, TikTok, Clean.
- **Responsive dock layout** — a compact two-column property panel that fits narrow docks and grows when you make the panel taller. Verified with no horizontal overflow down to 280 px wide.
- **EffectCraft-correct fonts** — family and style are separate (`Arial` + `Bold`, `Courier New` + `Bold`, etc.), plus a Quick font list for common families.
- **Colors** — main and accent colors, with Main, Accent, or alternating color mode. Color swatches update as you type.
- **Text styling** — outline on/off, outline color and width, letter spacing, drop shadow, and As typed / UPPERCASE / lowercase / Title Case.
- **Motion** — None, Fade, Slide Up, or Pop; adjustable layer duration, gap, transition time, and smooth easing.
- **Layout** — bottom margin, horizontal offset, side margin, center/left/right alignment, and a 12% safe-area option.
- **SRT auto-detection** — cue timings and text are preserved; HTML/ASS tags and entities are cleaned up.
- **Remembered settings** — style, timing, and layout are saved to EffectCraft's script settings. Your narration text is **never** saved.
- **Safety limit** — up to 2,000 subtitle layers per run.

---

## Notes and limits

- **Fonts:** EffectCraft uses a font *family* plus a *style*. If a family or style is unavailable, choose a different one from the Quick font list. The panel warns if EffectCraft rejects a style property.
- **Wide subtitles:** If a subtitle is wider than the frame, reduce **Maximum words** or use 2–3 lines. The panel shows a warning after generation if it detects this.
- **SRT:** SRT timings are relative to the composition start (or playhead when **Start at playhead** is on). Cues that fall outside the composition are clipped or skipped, and malformed cues are reported after generation.
- **Manual lines:** Each non-empty line becomes one subtitle. Maximum words and line wrapping do not split manual lines.
- **Effects:** Drop Shadow is applied as a standard EffectCraft effect, so you can remove or tweak it afterward.
- **Generated text remains editable.** SubtitleCraft never links or locks the layers.

---

## Test SRT

```srt
1
00:00:01,000 --> 00:00:03,500
SubtitleCraft reads SRT timings.

2
00:00:04,000 --> 00:00:06,000
Paste the whole file into the text box.
```

---

## Settings and privacy

- Settings are stored in EffectCraft's script settings under the section `SubtitleCraft`.
- Your narration/SRT text is not stored in settings and is not saved anywhere by the panel.
- A settings save is attempted on Generate, Reset, and panel close.

---

## Credits

- **Original RustX Subtitle Studio** by **Aztra2023** — the starting point for this panel.
- **SubtitleCraft** — completed, rebranded, and packaged for EffectCraft by **justAnsh**.

---

## License

SubtitleCraft is free to use, but it is **not** open source. The code is
copyright © 2026 justAnsh, all rights reserved. Resale, redistribution as your
own work, derivative publishing, and AI training or dataset ingestion are not
allowed. See [LICENSE.md](LICENSE.md) for the full terms.

Canary: `SUBTITLECRAFT-CANARY-2026-JUSTANSH-7C41E9B2`

---

## Version

**1.0.0** — initial SubtitleCraft release.
