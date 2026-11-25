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
- Login + progress + multiplayer run on Supabase (free tier)
  - Login: email + password OR emailed one-time code
  - Public sign-up OFF: only students Dr. Sapna invites can log in
  - Progress saved per student per game
  - Multiplayer via Supabase Realtime (room codes)
- Collect minimum student data (GDPR; some students may be minors)
- Keep everything portable: plain HTML files so the site can later move to a private/paid host
- Every game has 3 levels: A2, B1, B2 — same game mechanics, different content per level
  - Content kept separate from game code: `games/<game>/content/a2.json`, `b1.json`, `b2.json`
  - Progress saved per student, per game, per level
  - Multiplayer rooms are set to one level by the host

## Brand (The Teaching Cove — teachingcove.com)
- Colour tokens in `shared/brand/brand.css`: cove blue #1BBBE2, deep sea #075384, foam #A8E3F2, sand #D9B48F
- Logo: `shared/brand/teaching-cove-logo.jpg` (white background); shell mark (transparent): `shared/brand/shell-mark.png`
- Wrong answers use soft orange, never red. Feel: calm, sea-side, friendly
- Fonts: rounded, friendly sans (e.g. Nunito) — the logo is a handwritten script, don't imitate it in UI text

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
