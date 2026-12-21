# Content strategy

Living document, owned by the `content-strategy` skill. Decisions themselves are logged in `docs/decisions/` — this file holds the current thesis and how we'll know if it's wrong.

## Current thesis (2026-11-11)

**Series #1: Sky This Week** — a weekly, location-specific, _computed_ guide to what's worth seeing in the night sky, as a 40–55 s vertical video on YouTube Shorts, TikTok, Instagram Reels and Facebook.

Why this and not "space facts":

1. **Defensible quality.** Positions, times and separations are computed (astronomy-engine) for a named location and fact-checked; the generic space-shorts niche is saturated with unsourced, AI-imagery content that can't compete on correctness.
2. **Natural novelty.** The sky changes every week, so episodes differ in substance — the opposite of the repetitive, templated content YouTube's July 2026 clarification of its _inauthentic content_ policy targets ([Tubefilter](https://www.tubefilter.com/2026/07/13/youtube-inauthentic-content-monetization-policy-update/), [Metricool](https://metricool.com/youtube-ai-content-rules-monetization/)). That clarification evaluates channels holistically and does not ban AI-assisted production with original input.
3. **Monetisation beyond Shorts ads.** Shorts RPM is low in every niche; estimates for education Shorts range roughly $0.04–1.44 per 1,000 views and are not measured for space specifically ([AIR 274-channel analysis](https://air.io/air-data-findings/what-is-youtube-shorts-rpm-in-your-niche-in-2026)). Long-form Education & Science has the highest median RPM (~$10) in AIR's 300-channel dataset ([AIR](https://air.io/en/air-data-findings/which-youtube-niche-makes-the-most-money-in-2026-ranked-by-real-rpm-and-cpm)). Weekly sky guides attract sponsors — Astronomy.com's "The Sky This Week" is Celestron-sponsored ([Astronomy.com](https://www.astronomy.com/tags/sky-this-week/)). So: Shorts as the audience funnel; revenue from long-form compilations, sponsors and gear affiliates later.
4. **Calendar tailwinds.** Big, searchable events (e.g. the total solar eclipse of 2 Aug 2027 across Spain/North Africa) give the channel natural peaks if it is established beforehand.

## Calendar reality (scan of 2026-11-12)

What the event engine actually finds for `eu-central` (score ≥ 40, moon phases and planet-visibility noise removed). "Nothing" weeks are the important part:

| Window       | What there is to stand an episode on                                                            | Plan                                                 |
| ------------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Nov 16–22    | Mars–Jupiter 1.2° (84), Leonids (41)                                                            | episode 1 (scheduled)                                |
| Nov 23–29    | **nothing**                                                                                     | skip the weekly, or run an evergreen explainer       |
| Nov 30–Dec 6 | Moon–Jupiter 1.9° (56), Moon–Mars 3.7° (49)                                                     | weekly, only if episode 1 performed                  |
| Dec 7–13     | **Geminids (85, dark: new Moon 9 Dec)**                                                         | special, publish Thu 10 Dec + "tonight" short 13 Dec |
| Dec 21–27    | **full Moon 24 Dec, 356,729 km — closest of 2026, 7.8 % wider than mean, 65° high at midnight** | special, publish 22–23 Dec                           |
| Dec 28–Jan 3 | **Quadrantids (63, near-new Moon), peak night 3–4 Jan**                                         | special, publish 31 Dec                              |
| Jan 4–Feb 7  | Moon–planet passes only                                                                         | every other week + explainers in the gaps            |
| Feb 8–21     | Jupiter opposition (60), Mars opposition (80), penumbral lunar eclipse (75)                     | "planet month" episode; say the penumbral is subtle  |
| Mar–Jul 2027 | **only Moon–planet passes**                                                                     | do not force a weekly; Sky School / eclipse build-up |
| Aug 2 2027   | partial solar eclipse, 41.6 % in central Europe (95); total in Spain/Egypt                      | biggest search event of the next 12 months           |

Two engine notes from the same scan:

- `meteorShowers()` calls `SearchSunLongitude(…, 9)`, which searches only 9 days ahead. Fine for a 7-day episode, but a 30-day window (e.g. a month-ahead long-form) **misses** the Geminids and Perseids. Loop 7-day windows or pass the window length before relying on long research windows.
- The heuristic scores every penumbral lunar eclipse 75. Penumbral eclipses are barely visible; judge the score, never publish it.

## KPIs and decision rules

| Metric                            | Source             | Target after 8 episodes | If missed                                |
| --------------------------------- | ------------------ | ----------------------- | ---------------------------------------- |
| Average view % (Shorts)           | YouTube Studio     | ≥ 65 %                  | Tighten hook/length; test 35 s cut       |
| Views per episode (all platforms) | `metrics.jsonl`    | growing week over week  | Test posting day/time, regional variants |
| Follows per 1k views              | platform analytics | ≥ 3                     | Strengthen "next week" promise           |
| Corrections needed after publish  | episode records    | 0                       | Review fact-check procedure              |

Review cadence: after every 4 published episodes (`content-strategy` skill), and immediately if a correction is needed.

## Experiments backlog (ranked, 2026-11-12)

1. **Event specials inside Sky This Week** — Geminids (publish 10 Dec), Christmas Eve full Moon (22 Dec), Quadrantids (31 Dec), February planet week. Hypothesis: a named, dated event beats a themed week on views and shares. Stop after 3 if views < 1.5× the median weekly episode.
2. **Sky School — evergreen explainers** built from `orbit3d` + `factCard` (50–60 s): "why eclipses are rare", "why the Moon's distance changes", "how many meteors you'll really see from a city". Hypothesis: search demand accumulates after the first 48 h and fills the Mar–Jul 2027 desert. Stop after 3 if 30-day views < median weekly or average view % < 50 %.
3. **"Tonight" reminder short** (20 s, one event, published the day before): test with the Geminids on 13 Dec. Hypothesis: date-urgent posts lift follows per 1k views. Stop if it cannibalises the special.
4. **Regional variants** — `us-east` first, 3 weeks, same events with local times. Hypothesis: doubles reach at near-zero marginal cost. Stop if variant views < 40 % of the main episode.
5. **Long-form "month ahead"** (8–12 min, 16:9): December pilot (Geminids + Christmas Moon + Quadrantids + January preview). Needs a 16:9 composition and scene layouts — the renderer is 1080×1920 only today, so this is a code project, not a reuse. Hypothesis: long-form RPM ≥ 5× Shorts. Stop if retention < 30 % or RPM < $3.
6. **Eclipse 2027 track** — monthly from May 2027: what central Europe sees (41.6 % partial), where totality is (Spain, Egypt), eye safety, real eclipse imagery with credits. Biggest calendar peak; too early to start now.
7. **"Space, verified" news** — deferred until the sourced-facts workflow has run end to end; speed-sensitive and competes with established space media on their strongest ground.
8. **Polish-language channel** — blocked: Kokoro ships en/es/fr/hi/it/ja/pt/zh voices, so this needs a different TTS engine or a human voice, plus a second review loop.

## Cadence and series rotation (2026-11-15, owner's decision)

**One video every day at 17:00 UTC (18:00 CET).** Series rotate on fixed weekdays so they can be compared:

| Day | Series                                                                                      | Status                              |
| --- | ------------------------------------------------------------------------------------------- | ----------------------------------- |
| Mon | Sky School (explainer)                                                                      | running                             |
| Tue | **Cosmic Top 5**: a ranked list from sourced data ("5 biggest moons", "fastest spacecraft") | new, 3-episode trial                |
| Wed | **Mission Control**: missions and milestones, verified (Artemis, Voyager, launches)         | new, pilot: Voyager 1 one light-day |
| Thu | **Weird Physics**: one physical idea, computed or sourced (twin paradox, escape velocity…)  | new, 3-episode trial                |
| Fri | Sky This Week                                                                               | running, best so far                |
| Sat | **One Shot**: one real NASA/ESA/JWST image explained                                        | new, 3-episode trial                |
| Sun | **Wrong About Space**, or Sky Tonight when an event is date-urgent                          | new, 3-episode trial                |

Production: weekly batches (once or twice a week) that cover the following week.

Stop rule for new series: after 3 episodes, keep only if average views ≥ 50 % of the channel median and average view % ≥ 50. Dated events beat the rotation (e.g. Voyager on Wed 18 Nov).

Buffer holds 10 scheduled posts per channel, which is about 10 days of daily posting. Production must stay about a week ahead.

## Production queue (2026-12-04)

| Release    | Episode                                                                                       | Status                                                            |
| ---------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Mon 7 Dec  | Sky School: Geminids radiant                                                                  | scheduled                                                         |
| Tue 8 Dec  | Cosmic Top 5: fastest spacecraft                                                              | scheduled                                                         |
| Wed 9 Dec  | Mission Control: BepiColombo orbiters separate                                                | scheduled                                                         |
| Thu 10 Dec | Weird Physics: GPS clocks (gravitational time dilation)                                       | scheduled                                                         |
| Fri 11 Dec | Sky This Week Dec 14–20 (Geminids)                                                            | scheduled                                                         |
| Sat 12 Dec | One Shot: Gaia DR4 whole sky, Large Magellanic Cloud                                          | scheduled                                                         |
| Sun 13 Dec | Sky Tonight: Geminids (15:00 UTC)                                                             | scheduled                                                         |
| Mon 14 Dec | Sky School: earliest sunset before the shortest day                                           | scheduled                                                         |
| 15–17 Dec  | rotation (Top 5 / Mission Control / Weird Physics)                                            | scheduled                                                         |
| Fri 18 Dec | Sky This Week Dec 21–27 (Christmas Eve full Moon)                                             | approved, schedule ≤10 days before                                |
| 19–24 Dec  | rotation (Earthrise, asteroid belt, solstice, Moon stays, Apollo 8 eve, boiling saliva)       | approved, not yet in Buffer                                       |
| Fri 25 Dec | Sky This Week Dec 28–Jan 3 (Moon–Mars, Venus elongation, Quadrantids teaser)                  | approved 2026-12-15                                               |
| 26–31 Dec  | rotation (Pillars, moon phases, winter sky, hottest planets, Cassini flyby, black-hole sizes) | scheduled 2026-12-21 (black-hole sizes: YouTube waits for a slot) |
| Fri 1 Jan  | Sky This Week Jan 4–10 (Quadrantids)                                                          | approved, schedule ≤10 days before                                |
| 2–4 Jan    | rotation (Neptune rings, Sky Tonight Quadrantids 15:00 UTC, perihelion speed)                 | approved 2026-12-15                                               |
| 5–7 Jan    | rotation (farthest landings, Roman first images, Deimos jump)                                 | approved 2026-12-21                                               |
| Fri 8 Jan  | Sky This Week Jan 11–17 (Moon–Saturn, Mars and Jupiter brightening, Venus)                    | approved 2026-12-21                                               |
| 9–11 Jan   | rotation (Apollo 17 tracks, the Sun is white, Venus leash)                                    | approved 2026-12-21                                               |
| Mon 15 Feb | Sky School: Mars opposition                                                                   | approved render outdated, re-render                               |

## Open questions

- Which platform responds best to this format? (no data yet)
- Does a human voice outperform Kokoro meaningfully? (A/B once baseline exists)
- Do named-event specials generalise, or is only a meteor shower strong enough to carry one?
- Does the "closest full Moon of the year" angle outperform event angles (conjunctions, parallax)?

## Changelog

- 2026-12-21 — Full metrics pass (Buffer API, all 116 sent posts, recorded with `cc metrics add`). YouTube: 25,527 views over 38 Shorts, median about 500 per video and flat from mid-November to December (weekly medians 815, 497, 481, 417, 829); best series by median were One Shot (975), Sky This Week (861) and Mission Control (815), weakest Weird Physics (202). Instagram: 3,483 views, median 86, median average watch about 7 s on 40–55 s videos. TikTok: 13 views in total although the posts are public (oEmbed returns them), so the account gets no distribution. YouTube retention and follower data are not in Buffer's API. Buffer also sent some YouTube posts late (brake-to-catch-up by 73 h, solstice by 4 h) and still holds the asteroid belt post. Conclusion: the pipeline works, but the channel is not growing.
- 2026-12-21 — Planned and produced the 5–11 Jan slate (7 episodes, all Claude-approved, none scheduled), keeping the weekday rotation. Mission Control covers the Roman telescope's first images because no primary source confirmed a launch for 6 Jan. Channel decision recorded.
- 2026-12-15 — Planned and produced the 23 Dec–4 Jan slate (11 episodes, all Claude-approved, none scheduled): weekday rotation preserved, Quadrantids covered by Sky This Week (25 Dec teaser, 1 Jan main) plus a Sky Tonight on 3 Jan. Mission Control slots use dated anniversaries (Apollo 8 lunar-orbit insertion eve, Cassini Jupiter flyby) because no primary-source launch was confirmed for 23 or 30 Dec (the reported 30 Dec AST SpaceMobile launch listed DATE TBD). Channel decision recorded.
- 2026-11-11 — Initial thesis, KPIs, experiments (Claude; see channel decisions of the same date).
- 2026-11-12 — Calendar scan of Nov 2026–Sep 2027: weekly cadence has holes (Nov 23, most of Mar–Jul 2027) and three peaks (Geminids, Christmas Moon, February planet week). Ranked the experiments backlog, added Sky School and the long-form pilot, noted two engine limits. No new series yet.
- 2026-11-15 — First metrics (provisional, n=3): Sky This Week episode 1 ≈ 2.8× the best Sky School short on YouTube; TikTok is near zero for all of them. Sky This Week becomes a standing Friday release, Sky School drops to 2–3 a week to fill gaps. The approved backlog is scheduled, and a production queue for 20 Nov – 6 Dec is added.
- 2026-11-15 (later) — Owner sets the cadence at one video per day and wants several series tested. Added a weekday rotation with three new trial series (Myth Check, One Picture, Space Milestones) and a stop rule.
- 2026-11-15 (later still) — Owner's series ideas replace the trial set: Top N (Tue), Space News (Wed), Physics (Thu), One Picture (Sat), Myth Check / Sky Tonight (Sun). Weekly production batches.
