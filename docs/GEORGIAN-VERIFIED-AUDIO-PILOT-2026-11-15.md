# Georgian ka-GE — manually reviewed audio pilot
> Date: 2026-11-15. Preview-only. No production merge, credential, billable service or TTS batch job.

## Current status
- **13 curated phrases** in `destination-guides-data.js`, all with `audioUrl: null`: **0 real audio clips approved or attached**.
- Device `speechSynthesis` still works only when a genuine Georgian voice is installed. Never fall back to another language's voice.
- A controlled frontend audio player has been added in this feature branch. It accepts a *same-origin* recording only when all conditions hold: matching `audioLocale` (`ka-GE`), `audioText` exactly equal to `native`, `audioReviewed: true`, and the approved path `assets/audio/ka-GE/<phrase-id>.mp3` or `.ogg`.
- This change does **not** approve any Georgian translations or generated recordings by itself. A speech sample, downloaded MP3 and an actual native-speaker review are separate steps.

## Manual no-account production
1. Open [Speechma Georgian voices](https://speechma.com/voices/georgian) and preview the HD voices, or [WevoLabs Georgian](https://wevolabs.com/text-to-speech/georgian) with Eka/Giorgi.
2. Generate just **გამარჯობა** (Hello). **Manually** listen before downloading. Avoid the earlier robotic offline voice.
3. Download the MP3. Record the selected voice, vendor, generation date, and actual text. Do not share passwords, API keys or login credentials. Upload a clip to the conversation for review.
4. Once the clip is checked with a Georgian speaker, store it as `assets/audio/ka-GE/hello.mp3` and edit **only that phrase**: `audioUrl: 'assets/audio/ka-GE/hello.mp3', audioLocale: 'ka-GE', audioText: 'გამარჯობა', audioReviewed: true`.
5. Run `npm test`, `npm run build`, verify downloaded media exists under `dist/assets/audio/ka-GE`, then listen on actual Android and iPhone **in a preview**, stop/replay/switch-language, handle 404/offline.
6. Repeat for the other 12 after user approval. No automation of provider web requests: WevoLabs terms prohibit automated requests/scraping. License claims are provider's representations; review third-party voice rights before scaling commercially.

## Source and licenses, checked 2026-11-15
- [Speechma terms](https://speechma.com/terms): provider states personal + commercial use, redistribution in apps; site uses a manual 5-digit verification code to generate.
- [WevoLabs terms](https://wevolabs.com/terms-service): provider states personal + commercial output use, no attribution; explicitly prohibits scraping/automating generation requests, and says third-party voices may change.
- **Not a completed legal clearance**: check vendor and upstream rights, preserve a dated terms record for each asset.
- Curated source citations in `destination-guides-data.js` (Georgia Travel, Omniglot, Wikivoyage); source checking ≠ native-speaker review.

## Exact phrase manifest (all pending)
| ID / proposed filename | Hebrew | Georgian native | Existing Hebrew phonetics | Status |
|---|---|---|---|---|
| `hello.mp3` | שלום | გამარჯობა | גַמַרְג׳וֹבַּה | Not reviewed / no audio |
| `good-morning.mp3` | בוקר טוב | დილა მშვიდობისა | דִילַה מְשְוִידוֹבִּיסַה | Not reviewed / no audio |
| `good-evening.mp3` | ערב טוב | საღამო მშვიდობისა | סַע׳ַמוֹ מְשְוִידוֹבִּיסַה | Not reviewed / no audio |
| `good-night.mp3` | לילה טוב | ღამე მშვიდობისა | ע׳ַמֶה מְשְוִידוֹבִּיסַה | Not reviewed / no audio |
| `thank-you.mp3` | תודה | მადლობა | מַדְלוֹבַּה | Not reviewed / no audio |
| `thank-you-very-much.mp3` | תודה רבה | დიდი მადლობა | דִידִי מַדְלוֹבַּה | Not reviewed / no audio |
| `please.mp3` | בבקשה | თუ შეიძლება | תוּ שֵידְזְלֶבַּה | Not reviewed / no audio |
| `excuse-me.mp3` | סליחה | უკაცრავად | אוּקַצְרַבַד | Not reviewed / no audio |
| `goodbye.mp3` | להתראות | ნახვამდის | נַחְוַמְדִיס | Not reviewed / no audio |
| `yes.mp3` | כן | დიახ | דִיאַח | Not reviewed / no audio |
| `no.mp3` | לא | არა | אַרַה | Not reviewed / no audio |
| `how-much.mp3` | כמה זה עולה? | რა ღირს? | רַה ע׳ִירְס | Not reviewed / no audio |
| `toilet.mp3` | איפה השירותים? | სად არის ტუალეტი? | סַד אַרִיס טוּאַלֶטִי | Not reviewed / no audio |

**Definition of done:** 13/13 translation reviewed + phonetics reviewed + source/license recorded + audible MP3 associated with exact native text + real Android/iPhone QA; do not mark completed based on a screenshot or a TTS marketing demo.
