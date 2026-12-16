# Claude Code — Project Instructions
# English Teaching Games (ESL)

## What this project is
A series of browser-based ESL games for Dr. Sapna's students, hosted free on GitHub Pages.

## Technical rules
- Each game is self-contained in `games/<game-name>/index.html` (HTML + CSS + JS, no build step, no server)
- Must work on phones, tablets, laptops and classroom projectors
- No logins, no tracking, no student data collected
- Shared styles/helpers (if any) live in `shared/`
- The root `index.html` is the games menu — add a card for every new game
- External libraries only from cdnjs/jsdelivr with pinned versions

## Content rules
- Clear, level-appropriate English; label each game with its CEFR level (A1–C2)
- Instructions short enough for a student to read in 10 seconds
- Friendly, encouraging feedback for wrong answers — never punishing
- Original games only (no copies of existing branded games)

## Publishing
- Repo: GitHub (account: sapnasehgal) → GitHub Pages
- Only commit/push when Dr. Sapna asks

## Decisions (Nov 25, 2026)
- Set of 6 games; every game has a Solo mode AND a Multiplayer mode
- Games are public on GitHub Pages; students must log in to play
  - Dec 12 (updated): FREE without login = the map + London & New York (Sadie's Big City Race, London/New York lessons), shown with a yellow "Free! Try me!" label on the map, place cards and Explore cards. Everything else needs a login (accounts Dr. Sapna creates in Supabase). Set in `FREE` in shared/cove-auth.js. Later: paywall for the rest (Dr. Sapna's plan)
  - The gate is in the browser: page files are public on GitHub, but student data is protected by Supabase row-level security
- Login + progress + multiplayer run on Supabase (free tier)
  - Login: email + password OR emailed one-time code
  - Public sign-up OFF: only students Dr. Sapna invites can log in
  - Progress saved per student per game
  - Multiplayer via Supabase Realtime (room codes)
- Collect minimum student data (GDPR; some students may be minors)
- Keep everything portable: plain HTML files so the site can later move to a private/paid host
- Every game has 4 levels: A2, B1, B2, C1 (C1 added Dec 9) — same game mechanics, different content per level
  - Content kept separate from game code: `games/<game>/content/a2.json`, `b1.json`, `b2.json`, `c1.json`
  - Progress saved per student, per game, per level
  - Multiplayer rooms are set to one level by the host

## Brand (The Teaching Cove — teachingcove.com)
- Colour tokens in `shared/brand/brand.css`: cove blue #1BBBE2, deep sea #075384, foam #A8E3F2, sand #D9B48F
- Logo: `shared/brand/teaching-cove-logo.jpg` (white background); shell mark (transparent): `shared/brand/shell-mark.png`
- Wrong answers use soft orange, never red. Feel: calm, sea-side, friendly
- Fonts: rounded, friendly sans (e.g. Nunito) — the logo is a handwritten script, don't imitate it in UI text
- Dec 12: titles (h1, h2, game names) use Fredoka (@fontsource-variable/fredoka@5.1.0, `--font-display` in cove-game.css); body text stays Nunito
- Dec 12: map land = climate colour gradient + soft texture + dashed country borders (world-atlas@2.0.2 countries-110m + topojson-client@3.1.0 from jsdelivr, loaded after the map, clipped to our coastlines). City labels New York, Halifax, Malta, Gibraltar link to their lessons (NY has a Free tag)
- Dec 12: world map water = depth gradient + turquoise coastal shallows (`data-shallows`) + static ripple filter + slow wave glints. Avatar maker: 8 animals (turtle, seal, crab, otter, fish, seagull, penguin, octopus), all use the chosen colour, same face style as the characters, accessories placed per animal

- Dec 14: profile.html has a "Which level should I choose?" guide under Level: CEFR can-do lines + native speakers by grade (Grades 3-4 A2, 5-6 B1, 7-9 B2, 10+ C1; writing hard = one level lower). Rough guide only: CEFR is for second-language learners
- Dec 14: logged-in students see level buttons only up to their profile level on EVERY page (map, games, online rooms, lessons): cove-auth.js limitLevels() injects a style hiding [data-level]/[data-olevel]/[data-orlevel] above it; Cove.level.get() also caps the saved level. Leaderboard keeps all levels (container has data-all-levels). Logged out = all levels

- Dec 16: RECORDINGS can replace browser voices in any lesson (built + tested, shared/cove-speech.js speak({audio, speed})): add "audio": "audio/<file>.mp3" to listening / reading (lessons/content/<place>/<level>.json) or model (speaking-<level>.json); path is relative to lessons/content/<place>/. Speed buttons change playback speed; missing file = browser voice reads instead. No transcript highlighting (none existed).
  LATER (Dr. Sapna, Dec 16): try ElevenLabs for realistic accented voices, pilot = Jiwoo A2 Seoul (voice: young Korean woman, fluent bilingual English, light accent, friendly). Wait until her A2 Seoul edits are done, then give her the final script + voice description. Check the plan's licence allows commercial use (free plan doesn't). Then other speakers (Singapore, Malta, Jamaica…) and Sound Stage singing.

- Dec 16 (Dr. Sapna): word-order questions always show the end mark (? . !) after the tiles (taken from the punctuated version in accept[], so ALWAYS include one, e.g. "Do we have to book a ticket?"); questions say "Tap the words to make a question". Writing Plan step shows "Your ideas from Step 2 (Think)" with each question + the student's answer. Grammarly/LanguageTool/spellcheck/autocorrect are switched off in every text box on every page (cove-kit.js), so students' writing and mistakes are their own.

- Dec 16 STAMPS (Dr. Sapna): level stamps = round ink stamp + drawn flag (Cove.flagSVG, no emoji: Windows shows emoji flags as letters). Country stamp = perforated POSTAL STAMP with a landmark picture (SCENES in shared/passport.js: London Big Ben + bus, New York Statue of Liberty, Halifax Peggy's Cove lighthouse, Seoul palace gate + N Seoul Tower, Singapore Supertrees + Marina Bay, Malta Valletta + luzzu, Gibraltar Rock + macaque, Kingston Blue Mountains + beach), flag, country name, level range, postmark with date. Not earned yet = faded grey preview with 🔒 + level range. New places need a FLAGS + SCENES entry. Country stamp shows the country only (Cove.stampCountry: "Nova Scotia, Canada" -> "Canada"). LATER: when more cities in Canada/USA are added, allow several country stamps for one country (one per place visited). stamps.html = gallery of every stamp (teacher view, not linked yet: link it from the teacher page).

## Points & leaderboards
- One leaderboard per level (A2, B1, B2), with tabs: This Week / All Time
- Same points scale in every game, so the leaderboards are fair:
  - Correct answer: 10 pts (+5 speed bonus if answered in the fast window)
  - Streak bonus: +5 for every 5 correct in a row
  - Finishing a round: +20; perfect round: +30 extra
  - Multiplayer: win +50, 2nd place +30, 3rd +20, taking part +10; Partner puzzle completed together: +40 each
  - First play of the day: +10 (rewards coming back daily)
- Anti-grinding: a game's points count fully for the first 3 rounds per day, half after that
- Leaderboards show first name/nickname only — never email
- Badges (optional, later): e.g. "5-day streak", "Perfect round", "Played all 6 games"

## Students & settings
- Students' first language: mostly Spanish or Catalan (varies). Optional hints/translations in ES/CA are welcome, but English stays the main language on screen
- Nicknames: students choose their own; filter in `shared/nickname-filter.js` blocks swear words in EN/ES/CA/FR
  (must also be enforced in Supabase; teacher can rename any student). Test with the node snippet before changing lists
- Sound effects: ON by default, with a mute button on every screen; mute choice remembered per device
- Site name (provisional): "The Teaching Cove: English Games"

## The Cove world (approved concept, Nov 25 2026)
Cast in `shared/characters.js` (SVG, drawn & checked): Henry the Hermit (boy hermit crab; shells = unlockable rewards),
Inspector Otto (boy otter detective), Samantha the Seal (girl pop star), Sadie the Seagull (girl pilot),
Tess the Turtle (girl sea turtle, memory), and Finn the Crab (boy host of Splash Dash).
Goggles are part of Sadie's pilot style and should sit on or above the cap, not cover her eyes.

## The 6 games (from Dr. Sapna) → planned designs
1. Irregular past (past simple, past perfect, participles, regular -ed) → DETECTIVE game: "The Lighthouse Mystery" with Inspector Otto. Search scenes for clues, complete clue sentences, catch suspects' grammar "lies", order the timeline (past perfect). Multiplayer: Partner puzzle (each detective holds half the clues) + Teams
2. Vocabulary Hangman → "Sandcastle Rescue" with Henry the Hermit: wrong letters = a wave washes part of the castle away (no hanging imagery). Multiplayer: Duel + Live Classroom
3. Pop songs & lyrics on a theme → "Cove Sound Stage" with Samantha the Seal. NO real lyrics (copyright): use song titles/artists, original lyrics we write, teacher plays real songs in class. Ask Dr. Sapna what "on the theme" means
4. History Race, London & New York, British vs American foods/landmarks → "Sadie's Big City Race": runner through London then NYC; BrE/AmE words (chips/fries), foods, landmarks + history facts. Multiplayer: Ghost Race + live race
5. Obstacle race with verbs/tenses (original, Stumble-style genre, NOT a copy) → "Finn's Splash Dash": crabs race over floating platforms in the bay, jump onto the correct verb-form tiles, wrong tile = splash. Multiplayer: real-time race, vs bots in solo
6. Memory game → "Tess's Tide Pools": flip shells to match pairs (base/past, word/picture, BrE/AmE, word/definition). Multiplayer: Pass & Play + online turn-based duel

## Shared building blocks (Dec 9, 2026)
- `shared/cove-game.css`: common look for every game page (header, panels, buttons, dialogs, footer). Font: Nunito via jsdelivr @fontsource-variable/nunito@5.1.0
- `shared/cove-kit.js`: `Cove.sound` (sounds + remembered mute button), `Cove.Score` (the shared points scale incl. daily bonus and anti-grinding, saved in localStorage until Supabase), `Cove.popPoints`, `Cove.shuffle`, `Cove.level`
- Every page has the footer: "© 2026 Sapna Sehgal · The Teaching Cove"
- Games read content with fetch(), so test through a web server or GitHub Pages (opening the file directly won't load the words)

## Status
- Game 1 Tess's Tide Pools: done for Solo + Pass & Play (A2/B1/B2, sounds, mute, points). Only the pairs' first card has a picture, so students match the language, not the emoji. Online duel waits for Supabase
- Game 2 Henry's Sandcastle Rescue: done for Solo + Pass & Play. 24 words per level (8 per round), 6 waves per word, ES/CA hint (hint = no speed bonus). Duel + Live Classroom wait for Supabase
- Game 4 Sadie's Big City Race (built 3rd, Dec 9): quiz race London → New York, 10 stops, 24 questions per level (12 London, 12 NYC: BrE/AmE words, food, landmarks, history), facts shown after each answer. Solo + Pass & Play (first to New York wins). Ghost race / live race wait for Supabase
- Finn's Splash Dash (Dec 10): race 3 bot crabs (Coral, Pip, Sandy) across 10 platforms in Marina Bay, Singapore. 24 verb/tense items per level (first option correct). Wrong = splash + time lost. Solo + Pass & Play (fastest time wins)
- The Lighthouse Mystery (Dec 10, Inspector Otto, Peggy's Cove): one case per level (content/<level>.json): 5 clue gaps in a lighthouse room, 3 suspect interviews (spot the grammar mistake), 4-event timeline, accuse. A2 telescope / B1 light out / B2 ship in a bottle / C1 forged map. Solo + Pass & Play (players take turns per question)
- Cove Sound Stage (Dec 10, Samantha in Seoul): Dr. Sapna chose "topic + grammar": every song has a topic and one grammar point; students pick the word that fits meaning, grammar AND rhyme, then "perform" the song (karaoke highlight + WebAudio backing). 4 ORIGINAL songs per level, 2 per show. Solo + Pass & Play (turns per gap)
  - Dec 10: Samantha "sings" when a song is complete (Dr. Sapna asked). Two buttons: "Hear Samantha sing" (browser voice, en-US female, pitch changes per line = a simple tune, words light up as she says them, backing music quieter) and "Sing it yourself" (music only karaoke). Browser voices can't truly sing: it's talk-singing.
  - REAL singing later: add `"audio": "audio/<file>.mp3"` to a song in content/<level>.json (path relative to games/sound-stage/), plus optional `"times": [0, 3.2, 6.5, …]` = the second each line starts. The game then plays the recording instead of the browser voice. Recordings could be Dr. Sapna's own or made with an AI music tool from our original lyrics (check that tool's licence for classroom use)
- Menu: all six games unlocked on the world map (Dec 10)
- C1 level ADDED Dec 9 at Dr. Sapna's request: every game now has A2/B1/B2/C1 (c1.json per game). New games must include C1 too

## Backups (Dec 13, 2026)
- Website files: all on GitHub (full history). Student data is ONLY in Supabase (free plan: no downloadable backups; project pauses after ~1 week without activity, restore in dashboard)
- Routine (Dr. Sapna agreed): once a month / end of term, export Supabase Table Editor → writing_submissions (and profiles, passport_stamps) → Export to CSV → save to her iCloud/Google Drive. Remind her now and then, and before long holidays
- Supabase Pro ($25/month, Dec 2026) = daily backups kept 7 days + no pausing. Suggested when she has many students or starts charging

## Online multiplayer (Dec 13, 2026): Sadie's Big City Race first
- shared/cove-room.js = Cove.Room: Supabase Realtime room per 4-letter code (channel cove-<game>-<CODE>), no tables. Presence = who is in the room (track ONCE at join: Supabase closes the channel with "Client presence rate limit exceeded" if you track per answer). Game state via room.share() (broadcast). Room.rng/shuffle = same questions for everyone (seed)
- City Race "🌐 Play online": Make a room (level; "I'll race too" = 1-to-1 teacher vs student or pairs; or "Teacher screen" = watch only, big board for projector) or Join with code. Works without login (name checked by nickname filter) and with login (nickname)
- Race ends when 1 of 2 / 2 of 3 / 3 of 4+ racers reach New York, or room maker presses End race. Points: Score.finish extras: 1st +50, 2nd +30, 3rd +20, else Taking part +10 (Round finished only if they arrived)
- Tested with 2 and 3 headless browsers against the real Supabase
- Finn's Splash Dash online (Dec 13): uses the SHARED module shared/cove-online.js (Cove.OnlineRace: room box, lobby, room panel, teacher board, standings, end rules, results; game gives onStart/onPlayers/onEnd/onLeave). Real crabs replace the bots; splashes show on everyone's screen. Splash Dash needs a login (not free). New race games should use cove-online.js; City Race still has its own copy (could be moved to the shared module later)

## World map (approved Dec 9, 2026)
Replace the island menu with an illustrated, stylised world map (not a realistic atlas; same soft sea colours).
- The Cove = home island in the centre: Tess + Henry (Tide Pools, Sandcastle Rescue)
- Sadie: London <-> New York (Big City Race). Otto: CANADA, the lighthouse at Peggy's Cove, Nova Scotia (Lighthouse Mystery is set there). Moved from Brittany on Dec 10: Dr. Sapna wants English-speaking places.
  Finn: SINGAPORE, Marina Bay (Splash Dash). Moved from Sydney on Dec 10 because the Australian voice was poor; English is widely spoken in Singapore. Samantha: Seoul (Cove Sound Stage = her world tour)
- Characters stand at their place; tap = open game; dotted flight paths from the Cove
- Phones: swipe/pan the map or show it as a scrollable list of places
- STAGE 1 (build next): fixed locations + light "where are they now" (e.g. Sadie in London some days, NYC others; status line like "Otto is in France investigating…"). No login needed
- STAGE 2 (after Supabase): student passport with stamps per place played; characters travel as students progress
- PASSPORT PROFILE PAGE (Dr. Sapna's idea, Dec 10; build after login works):
  - Name = first name + surname initial; nationality = country picker shown as a flag (optional, can choose more than one); level; languages spoken; "Cove member since"
  - Fun facts: favourite animal, dream job, favourite food, hobbies, place I'd love to visit. Filled in with level-based sentence starters (A2 "My favourite animal is a ___ because…", C1 "If I could live anywhere…") so it's writing practice
  - Picture = an AVATAR they design in the Cove style (animal, colours, accessories), NOT a real photo (minors, GDPR; Spain: parental consent under 14). Real photos only later, with consent
  - Private: only the student and Dr. Sapna see the full profile (Supabase row-level security). Any leaderboard shows only first name + avatar
  - Avatar maker can be built before login (saved on the device first)

## Speaking (Dec 13, 2026: PUBLISHED, migrations 004 + 005 RUN, tested end to end by Dr. Sapna with a test student)
- lessons/speaking.html?place=&level= ; content lessons/content/<place>/speaking-<level>.json (task, seconds [min,max], model {speaker, accent en-GB/en-US, gender, title, parts}, useful, think, cards [{label,hint}], checklist, discuss = class discussion questions)
- 5 steps Listen (model talk, browser voice, words hidden first) / Think / Cue cards (max 5 words per card, so students don't read) / Speak (student's avatar on a stage, 1-min prep, timer, MediaRecorder recording, listen back) / Check (checklist, reflection, Finish)
- Recordings stay in the browser tab; uploaded ONLY when a student presses Send, and only with consent: Dr. Sapna adds the student to table speaking_consent (migration 004_speaking.sql: speaking_consent, speaking_submissions + feedback, view speaking_for_teacher, PRIVATE storage bucket "speaking" (folder per user id), activity "speaking" allowed in activity_progress). Migration 004 must be RUN by Dr. Sapna. Delete recordings each term (Storage → speaking)
- Stamp: Speaking counts when the practice talk is finished (no upload needed). Added per place via EXTRA_ACTIVITIES in passport.js (only london so far). Cove.activityLinksHTML / Cove.hasActivity build the activity links
- my-writing.html is now "My work": writing + sent talks (signed URLs) + feedback
- Consent IN THE SITE (Dec 13): consent.html (parent/guardian or student 14+ e-signs: name, relationship, 4 ticks, typed signature; form_version) → speaking_consent row approved=false → Dr. Sapna checks (view consent_for_teacher) and ticks approved in speaking_consent. Withdraw button deletes form + recordings. privacy.html = full privacy notice (free page, "Privacy" link added to every footer by cove-auth.js). Contact in shared/privacy-contact.js: info@drsapnaconsulting.com (Dec 13, may change). Migration 005 run Dec 13. Approve: Table Editor → speaking_consent → approved = TRUE. Speaking page: logged-in students without a form get a "👪 Get a parent / Do this later" box once per visit
- Idea for later: teacher page in the site (approve forms, listen, write feedback) + email alerts (needs Resend/Brevo)
- TO DO: speaking for New York, Kingston, then the other places with their grammar/writing batches
- Site-wide (Dec 13): every pop-up (.overlay > .dialog, .modal-backdrop > .modal) gets an ✕ + Esc (cove-auth.js addCloseButtons; closed game boxes leave a "↩ <title>" button to reopen). Every page with cove-auth gets Map + 🛂 Passport in the top bar (games' "Home" renamed Map)

## RESUME HERE (after Dec 13, 2026)
Everything above is published (last commit 9d0da08). Good next builds, in order:
1. DONE Dec 14: speaking for New York + Kingston; Halifax (novascotia) grammar + writing (news report) + speaking, all levels (tested in browser, NOT yet published). Facts for Dr. Sapna: Peggy's Cove first lighthouse 1868; Halifax Explosion 1917 (two ships collided); Pier 21 1928-1971, ~1 million immigrants, WWII troops; Bluenose on the dime since 1937; Sable Island ~420 horses (Parks Canada), 350+ shipwrecks, horses thought to arrive 1700s; Acadian expulsion 1755; maple syrup ~40 L sap per 1 L; most maple syrup made in Canada; goldfish remember for months; coral reefs: ~25% of sea life, <1% of ocean floor
2. DONE Dec 14 (tested, NOT yet published): Seoul grammar (A2 comparatives, B1 must/have to/should, B2 deduction, C1 past modals/Cheonggyecheon), writing (opinion: City or Countryside? / Should School Start Later? / Why Is It So Popular? / A Decision We Got Wrong), speaking (Jiwoo A2 Jeonju vs Seoul, Minho B1 visitor advice, Jess B2 learning Korean trend, Tom C1 Cheonggyecheon). Facts checked: Lotte World Tower 555 m tallest in Korea (CTBUH); free palace entry in hanbok since 2013 (royal.khs.go.kr); Cheonggyecheon reopened 1 Oct 2005, highway removed for safety. Sources feature + Seoul PUBLISHED Dec 14 (9e4c618).
   DONE Dec 14 (tested 10/10, NOT yet published): Singapore (future forms; problem-solution writing; Mei A2, Ravi B1 Botanic Gardens guide GB m, Jess B2, Dan C1), Malta (linking words/conditionals/wish+inversion; compare-two-sides writing; Emma, Daniel, Hannah, Tom), Gibraltar (punctuation/reported speech/reported questions+reporting verbs/relative clauses; balanced argument writing; Claire, Daniel, Jess, Dan). All 8 places now have grammar+writing+speaking at A2-C1, all in EXTRA_ACTIVITIES, all with sources.json.
   Facts checked: Singapore Area Licensing Scheme 1975 = world's first congestion charge (NLB Infopedia), MRT opened 1987, independence 9 Aug 1965, NEWater (PUB), Botanic Gardens open 5 a.m.; "30 by 30" food goal NOT used (replaced 2025). Malta: Great Siege 18 May-8 Sept 1565, relief from Sicily; Renzo Piano City Gate + Parliament (2015) + open-air theatre in Royal Opera House ruins, controversial. Gibraltar: captured 1704; Gorham's Cave UNESCO 2016, Neanderthals ate seals/birds, engraving; Upper Rock Nature Reserve has entry fee (naturereserve.gi); feeding macaques is an offence.
   FACTS CHECKED BY DR. SAPNA Dec 16 (fixed in content): Gyeonghuigung Palace is always free (others free in hanbok); Lotte World Tower 555.7 m; Singapore food goals are now 2035; Botanic Gardens: main/free part opens 5 a.m., some gardens 7-8 a.m.; Great Siege relief came from Spain + Italian states (not 'Sicily'); City Gate by Renzo Piano WITH local architects; Gibraltar captured 1704 by British AND Dutch forces; Nature Reserve fee for age 5+, under 5 free; Gibraltar C1 listening now says: Britain claims sovereignty over the whole territory, Madrid argues historic illegal expansion beyond the Treaty of Utrecht (isthmus).
SOURCES (Dec 14, Dr. Sapna): every lesson activity shows a 📚 Sources box (Cove.showSources in shared/passport.js) from lessons/content/<place>/sources.json → levels.<LEVEL>.<read|grammar|writing|speaking> = [{who,title,url}…] ("original" = model text written by us). Harvard style, first source shown + "more sources". RULE: cite ORIGINAL sources (museums, official/government sites, UNESCO, national tourist boards, encyclopedias, Cambridge Dictionary grammar), NEVER Wikipedia. Find them by web search and check links open. Add sources for every new lesson.
3. PUBLISHED Dec 16 (3d56fa2; tested with a pretend database; waiting for Dr. Sapna to run migration 006 + make her own login): teacher.html = Teacher page. Tabs: Students (all accounts incl. login email via rpc teacher_students, level dropdown, rename with nickname filter, stamps per place), Writing + Talks (Needs feedback / All, filter by student/place, text or recording, their notes labelled from the lesson JSON, feedback box → saves to feedback column), Permission forms (approve / switch off / remove, add a paper form), Backups & clean-up (CSV download per list; delete ALL recordings with "DELETE" prompt), Stamps (stamps.html). Access = table public.teachers + function is_teacher() (migration 006_teacher.sql; teachers get extra RLS policies; only the feedback column / approved+note columns can be updated). cove-auth.js checks is_teacher on refresh and adds a 🧑‍🏫 Teacher button in the top bar. Dr. Sapna needs her OWN site account (Authentication → Add user) and her email on the last line of 006. Still to do: email alerts (Resend/Brevo).
WRITING DRAFTS (Dec 16, Dr. Sapna; migration 007_writing_drafts.sql): teacher corrects the text in a box on teacher.html (corrected_text), the student sees it as TRACK CHANGES (shared/cove-diff.js: word diff, crossed-out soft orange = take out, green = put in) + "💡 Tips for writing your next draft" (feedback column). Teacher then: "↩ Send back for Draft N+1" (status returned) / "✓ Mark as Final Draft" (approved) / "Save without sending". Student (my-writing.html) writes the next draft in place (prefilled with their own last draft, paste blocked, autosave) -> new row with first_id = Draft 1's id, draft N+1, status submitted; after approved -> "final" copy. RLS: function writing_draft_allowed (a policy can't query its own table). Teacher page shows one card per piece (earlier drafts collapsed); Needs feedback = latest draft submitted. Before 007 runs, both pages fall back to plain feedback. Tested in PGlite with all migrations 001-007.
WRITING COMMENTS (Dec 16, Dr. Sapna; migration 009_writing_comments.sql adds jsonb column writing_submissions.comments = [{quote, at, text}]): on teacher.html select words in the correction box -> "💬 Comment on the selected words" -> type or pick from the COMMENT BANK (Moodle-style; saved in her auth user_metadata.comment_bank, most used first, filter as you type, ✕ forgets one; 16 ESL starters). Shown Word-style: yellow highlight + number in the text, comment boxes in a margin column (Cove.markedHTML in shared/cove-diff.js), on teacher.html and my-writing.html. Students cannot insert comments (RLS). Before 009 runs, the button is replaced by "Comments need update 9".
ACCOUNT MENU (Dec 16, Dr. Sapna): the avatar/nickname button in every top bar opens a dropdown (Cove.Auth.openAccountMenu in cove-auth.js): 👤 My profile + 📬 My work (teachers: My profile + 🧑‍🏫 Teacher page); index.html uses it too. profile.html shows "Opening your profile…" until the login check finishes (no flash of the login box). my-writing.html, teacher.html, profile.html, index.html load shared scripts with ?v=<date> so browsers fetch new versions after an update: bump it when those shared files change.
REWARDS BY LEVEL (Dec 16, Dr. Sapna): A2 = colouring postcard (whole shapes); B1 = postcard + wavy bands in big areas (sky/sea/ground) + corner stars (NOT mosaic); B2/C1 = HOLOGRAPHIC COLLECTOR CARD (shared/cove-cards.js): face-down reveal (tap to flip), 3D tilt + rainbow shine following mouse/finger, rarity Common/Rare/Legendary fixed per piece (hash of Draft 1 id; C1 better odds), "Collected by <nickname>", n/8; "My card collection" binder on My work (8 places, locked slots with grey drawn flags). Cards are computed from final pieces: no table. Mosaic code stays in cove-postcard.js but is not used by the site. Demo (not published): .preview-tmp/my-work-demo.html?level=B2&reset.
REWARD POSTCARD (Dec 16, Dr. Sapna; shared/cove-postcard.js, migration 008_postcards.sql): when a student sends a FINAL copy: confetti (Cove.confetti) + 50 bonus points (once per piece, saveLeaderboard) + "Colour your postcard" = the place's stamp landmark (Cove.sceneSVG) as line art with a tile frame. A2 whole shapes; B1/B2/C1 MOSAIC (jittered grid, tiles 9 / 6.5 / 4.6, clipped to each shape) so older students want to colour. Tools: colour in, pen, eraser, undo, start again, save, download PNG. Autosaves (device + table postcards, piece_id = Draft 1 id; newest copy wins), shown on My work and on the Teacher page as <img> (Cove.Postcard.clean whitelists SVG tags/attrs: never innerHTML a stored postcard). Demo page (not published): .preview-tmp/postcard.html.
TEACHER ACCOUNTS (Dec 16, Dr. Sapna): teachers (is_teacher) see EVERY level everywhere (no level limit), have no Passport (header shows 🧑‍🏫 Teacher; passport.html redirects to stamps.html), don't save leaderboard points. Profile page in teacher mode: "Levels I teach" checkboxes (saved in auth user_metadata.teach_levels, used as the default level chips on teacher.html), no level/fun facts/My work/consent; own animals (Cove.AvatarMaker.TEACHER_ANIMALS: whale, dolphin, walrus, pelican, puffin, seahorse; students can't pick them) and several accessories at once (glasses, graduation cap, bow tie, name badge, briefcase, books, coffee mug, apple; avatar.custom.accessories array). Teacher profile is saved with level C1. Cache flag cove-profile-cache.teacher. On the map a teacher's label starts with 🧑‍🏫.
Reminders for Dr. Sapna: delete recordings at the end of each term (Storage → speaking); monthly CSV backup of tables.

## NEXT STEPS (resume here)
- Dec 13: Tess moved to KINGSTON, JAMAICA (8th place, id "jamaica", lessons A2-C1: Shanice turtle-beach guide A2 GB f, Bob Marley Museum audio guide B1 GB m, Jess B2 US f, Tom C1 GB m; British spelling). Henry is alone at the Cove.
  NEW ACTIVITIES per place/level: lessons/grammar.html (content/<place>/grammar-<level>.json: explain, examples, es/ca, 10 questions: mcq first-correct, gap, fix, order) and lessons/writing.html (content/<place>/writing-<level>.json: task, words [min,max], model parts with notes, think questions, plan with starters, checklist, improve). Writing = 5 steps Model/Think/Plan/Write/Check, paste blocked, autosave on device, saved to Supabase writing_submissions (migration 003, Dr. Sapna reads it in Table Editor / view writing_for_teacher). Points via Cove.Score games "grammar-<place>" / "writing-<place>". STAMP RULE (Dec 13, Dr. Sapna chose "option A"): a level stamp needs EVERY activity that exists for that place+level: Listen & read 80%+, Grammar 80%+, Writing finished. Places without grammar/writing need only Listen & read. When adding grammar/writing for a place, add it to EXTRA_ACTIVITIES in shared/passport.js. Progress: localStorage "cove-activities" + Supabase table activity_progress (in migration 003). Stamps already earned are kept. Shared message: Cove.stampStatusHTML. Explore cards show ✓ per activity (profile level, or chosen level if logged out).
  Map: every place has a clickable 🎧 label (London, New York, Halifax, Seoul, Singapore, Malta, Gibraltar, Kingston). The Cove island links to characters.html ("Meet the Cove friends": the island + 6 character cards with background, fun fact, game and lesson links; free page, no login).
  Header (cove-auth.js mountHeader): logged-in students get a 🛂 Passport button on every page (skipped if the page already links to passport.html). Games: the start box (#welcome) has an ✕ (also Esc): before the first game it goes back (or to the map), after that it just closes the box.
  Migration 003 RUN by Dr. Sapna on Dec 13 (writing_submissions + activity_progress exist).
  Writing feedback: migration 003 also has feedback + feedback_at (auto date). Dr. Sapna types feedback in Table Editor → writing_submissions → feedback cell; students read it on my-writing.html (login only; linked from profile + writing finish). Students can't edit after saving.
  Explore cards: whole card opens Listen & read (Grammar/Writing links inside still work). Writing tasks must not assume students are from Spain (international students too).
  Sound Stage: a soft word-by-word melody (TUNES) now plays under Samantha's browser voice. Browser voices can't truly sing: real fix = recordings via "audio" in the song JSON. Don't use melodies from real songs (copyright); public-domain folk tunes are OK.
  DONE: London + New York grammar & writing (all levels); Kingston/Jamaica grammar (prepositions) & writing (travel blog) all levels, Dec 13 (facts for Dr. Sapna to check: Bob Marley Museum no photos inside + recorded at 56 Hope Road; Port Royal 'wickedest city', ~2/3 sank in 1692; Hellshire fried fish + bammy). TO DO (later batches): Halifax, Seoul, Singapore, Malta, Gibraltar. Example notes in grammar JSON are plain text (no *asterisks*).
  Grammar plan: London past tenses (A2 past simple, B1 vs past continuous, B2 past perfect, C1 narrative tenses/would/used to); New York present (A2 pres simple vs cont, B1 pres perfect vs past simple, B2 pres perfect cont, C1 inversion & clefts); Halifax (A2 there is/are + some/any, B1 passive present/past, B2 passive all tenses, C1 It is said that / is thought to); Seoul (A2 comparatives/superlatives, B1 must/have to/should, B2 modals of deduction, C1 past modals); Singapore (A2 going to vs will, B1 present cont for arrangements, B2 future cont/perfect, C1 future in the past); Malta (A2 and/but/because/so, B1 1st & 2nd conditionals, B2 3rd & mixed, C1 wish/if only/inverted conditionals); Gibraltar (A2 capitals/punctuation/spelling, B1 reported statements, B2 reported questions & reporting verbs, C1 relative clauses & complex sentences); Jamaica PREPOSITIONS (Dr. Sapna's choice: A2 place, B1 time & movement, B2 dependent prepositions, C1 advanced prepositional phrases).
  Writing genres: London story, New York informative (about the student's OWN town), Halifax news report, Seoul opinion, Singapore problem-solution, Malta compare two sides, Gibraltar balanced argument, Jamaica travel blog / personal recount. Words: A2 60-90, B1 120-160, B2 180-230, C1 250-320. Tasks must need the student's own life/ideas (anti copy-paste).
- RESUME Dec 13: everything up to Dec 12 is published (live site https://sapnasehgal.github.io/english-games/).
  Dr. Sapna's to-dos: Supabase Authentication → URL Configuration (Site URL + redirect https://sapnasehgal.github.io/english-games/**); create student logins (Cove-1234, Auto Confirm); check the Google Form responses reach her Sheet; Gibraltar C1 sovereignty line reworded Dec 16 (done).
  Possible next builds: email service (Resend/Brevo) for "Forgot my password"; nickname filter enforced in Supabase; teacher can rename students; online multiplayer; paywall for non-free places.
- Dr. Sapna to play-test both games and check the ES/CA hints in Sandcastle Rescue
- DONE Dec 9: World map stage 1 is the menu (index.html + shared/world-map.js: continent outlines, places, badge positions, status lines). Sadie: London on even days of the year, New York on odd days. Cards show each place's local time
- When a game is built: remove `locked: true` and add `href` for that character in shared/world-map.js
- DONE Dec 10: "Explore the world" listening + reading lessons with passport stamps (Dr. Sapna's idea)
  - Player: `lessons/index.html?place=<id>&level=<A2|B1|B2|C1>`; content: `lessons/content/<place>/<level>.json`
    (listening: accent + speaker + script + 4 questions; reading: title + paragraphs + glossary with ES/CA + 6 questions; 10 questions total)
  - Question types: mcq (first option is correct, shuffled on screen), tf, tfng (B2/C1)
  - 80% = stamp (`shared/passport.js`, saved in localStorage until Supabase). Passport page: `passport.html`
  - Voices: browser speech (`shared/cove-speech.js`), British (en-GB) and American (en-US) ONLY. Dr. Sapna rejected the Australian browser voice (Dec 10: "awful"), so no en-AU anywhere. She will replace voices with her own recordings over time. Each listening has "gender": "female"/"male" (matched by voice name, see cove-speech.js); Emma (A2) must be a woman's voice
  - DONE Dec 10: all 7 places x 4 levels (28 lessons, 28 level stamps). Completing all levels at one place earns one country flag stamp (35 stamps total). Speakers (our names only, never device voice names):
    London: Emma (A2 GB f), Monument audio guide (B1 GB m), Jess (B2 US f), Dan (C1 US m)
    New York: Maria ferry guide (A2 US f), Ellis Island audio guide (B1 US m), Hannah British podcaster (B2 GB f), Tom British journalist (C1 GB m)
    Nova Scotia: Claire Peggy's Cove guide (A2 US f), Pier 21 audio guide (B1 US m), Hannah (B2 GB f), Dan (C1 US m)
    Seoul: Jiwoo student guide (A2 US f), N Seoul Tower audio guide (B1 GB m), Jess (B2 US f), Tom (C1 GB m)
    Singapore: Mei food-tour guide (A2 GB f), Botanic Gardens audio guide (B1 GB m), Jess (B2 US f), Dan (C1 US m)
    Reading spelling: London + Singapore British, New York + Seoul American, Nova Scotia Canadian (voice en-US; no Canadian browser voice) FUTURE places she suggested: Malta, Gibraltar (or other English-speaking places); set `ready: true` in Cove.PLACES when added
  - All texts are original; facts must be checked by Dr. Sapna before students use them
- All 6 games + all 28 Explore lessons built (Dec 10). Dr. Sapna should review the new mystery cases, song lyrics and lesson facts. Later: better singing/voices (recordings), Malta/Gibraltar lessons, Supabase login
- Dec 10-12 (built partly in another AI chat, reviewed by Claude Dec 12): Supabase project EXISTS (`shared/supabase-config.js`), sign-up disabled, email+password login only.
  `shared/cove-auth.js` (login, profile, stamps, progress, leaderboard), `profile.html` (profile + avatar maker `shared/avatar-maker.js`), `leaderboard.html`, Malta + Gibraltar lessons (7 places, 28 lessons).
  Logged-in students see lesson levels only up to their profile level; logged-out = all levels. Dates use the student's local date (`Cove.localDate`).
  `supabase/migrations/001_initial.sql` has been run. `002_logged_in_only_and_score_limits.sql` (leaderboards logged-in only, max +400 points per save) must be run by Dr. Sapna in the SQL Editor.
  Google/Apple login buttons removed Dec 12 (not enabled in Supabase; Apple costs $99/yr). Google can be added back if she sets it up.
  Dec 12 login fix: cove-auth.js runs ONE shared refresh (no Supabase calls inside onAuthStateChange: that froze login and forced double logins), caches nickname/avatar/level in localStorage (`cove-profile-cache`), and fires a `cove-auth` window event; pages re-render on it (never call refresh() from that event = loop).
  Every page with `.cove-actions` gets avatar (→ profile.html) + Log out automatically (index.html has its own). Map shows students active in the last 2 months around the Cove (nickname labels; the logged-in student has a bright yellow label + ring; it starts at the Cove and hops to the place clicked before the page opens). Malta + Gibraltar map labels link to their lessons (no character there yet) (logged in only). Log out clears this device's passport copy.
  Passport rule (Dr. Sapna): profile level B1 → sees A2 + B1 stamps; country flag stamp when all levels A2..profile level are done; recomputed live, so raising the level removes it until the new level is done.
  Dec 12 passwords: Dr. Sapna creates each student in Supabase (Add user → Create new user, Auto Confirm) with temporary password Cove-1234. On first login the student must choose their own (user_metadata.password_set; all pages redirect to profile.html until done). "Change my password" on the profile page. Teacher reset: supabase/reset-student-password.sql. Email is only a username; Supabase's built-in email only reaches team members, so "Forgot my password"/invites need a free SMTP service (Resend/Brevo) later. Made-up emails (e.g. name@cove.school) are fine for minors
  "Suggest our next destination" box (below Explore the world) links to Dr. Sapna's Google Form https://docs.google.com/forms/d/1iqiTrzlUnbb-OMTgG5TpDjCijUqOgkW7dUG3PamQeuI/viewform (created Dec 12 in her Drive; she adds questions, links responses to a Sheet, publishes; don't collect emails)
  Still to do: enforce the nickname filter in Supabase, teacher can rename students, emailed one-time code login, online multiplayer
