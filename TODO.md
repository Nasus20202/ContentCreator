# TODO

Open chores and hand-offs that aren't recorded by the pipeline itself. **Agents: read this at the start of a
session and update it before you finish** (tick what you did, add what is now pending, with dates). Episode state
lives in the records (`pnpm -s cc status`); this file is for what a human or the next session must not forget.

## Needs the owner

- [ ] **Watch the five Claude-approved videos for 8–14 Dec** (approved under `autoApprove`, 2026-12-04). Stills can't
      show motion, voice or the music mix; if one is off, re-render and swap it in with
      `cc publish reschedule <id> --replace-video`.
- [ ] **BepiColombo (Wed 9 Dec)** assumes the separation outcome is still unknown at 17:00 UTC. If ESA announces a
      delay before then, unschedule or rewrite it.
- [ ] **Gaia One Shot (Sat 12 Dec)** uses ESA images under CC BY-SA 3.0 IGO (the Hera image was dropped: ESA Standard
      Licence, no commercial use). The outro says "one photo a week" over a data map.

- [ ] **Hera (Wed 16 Dec)** uses ESA Hera images under the non-commercial ESA Standard Licence; a claim or takedown
      is possible. The close-ups are soft (small source). Also watch the other two new videos (15 and 17 Dec) for
      motion, voice and music.

- [ ] **Watch the five videos for 19–24 Dec** (Claude-approved 2026-12-07): motion, voice and music were not
      checked, only stills. The solstice one says "at noon today", so it only works if it goes out on 21 Dec.
- [ ] **Watch the eleven Claude-approved videos for 23 Dec–4 Jan** (produced 2026-12-15): only stills were
      checked, not motion, voice or music. Known tradeoffs: perihelion-speed's cover has no title text (dim,
      clean number); black-hole-sizes' cover shows an early caption fragment ("KEEPING ITS MASS,") so the
      settled "9 mm" is visible; Pillars of Creation uses the official NASA Science rendition, which states no
      licence (allowed since 2026-12-07, recorded in the episode).

## Publishing queue (Buffer: 10 scheduled posts per channel; keep the next 10 days filled)

- 15–17 Dec submitted 2026-12-07 (17:00 UTC), so the queue runs to 17 Dec.
- Full from 5 to 14 Dec on all three platforms (30 posts, checked in Buffer 2026-12-04), 17:00 UTC except Sky Tonight
  Geminids (Sun 13 Dec, 15:00 UTC). Geminids radiant, Sky This Week Dec 14 and Sky Tonight are the original renders,
  published with `--cover-at 1`.
- [ ] **Fill 18 Dec onward** as slots free up. Next: Sky This Week Dec 21 goes on Fri 18 Dec (schedule from 8 Dec).
- [ ] **Approved, waiting for the 10-day window:** Sky This Week Dec 21 (Fri 18 Dec), Sky This Week Jan 4 (Fri 1 Jan),
      Mars opposition (Mon 15 Feb, needs a re-render and new approval). Publish older renders with `--cover-at 1`.
- [ ] **Approved, not yet in Buffer** (schedule 17:00 UTC as slots free up): One Shot Earthrise (Sat 19 Dec), Wrong
      About Space asteroid belt (Sun 20), Sky School solstice shadow (Mon 21, date-bound), Cosmic Top 5 Moon stays
      (Tue 22), Weird Physics boiling saliva (Thu 24), Mission Control Apollo 8 orbit insertion eve (Wed 23),
      Sky This Week Dec 28 (Fri 25), One Shot Pillars (Sat 26), Wrong About Space moon phases (Sun 27),
      Sky School winter constellations (Mon 28), Cosmic Top 5 hottest planets (Tue 29), Mission Control Cassini
      Jupiter flyby (Wed 30), Weird Physics black-hole sizes (Thu 31), One Shot Neptune rings (Sat 2 Jan),
      Sky Tonight Quadrantids (Sun 3 Jan, 15:00 UTC), Sky School perihelion speed (Mon 4 Jan). Produced and
      Claude-approved 2026-12-15; the queue then runs to 4 Jan.
- [ ] **Produce from Tue 5 Jan onward** when the next batch is planned (Sky This Week Jan 11 goes out Fri 8 Jan).
- [ ] **Record metrics** for the posts that have gone out (`cc metrics add`).

## Instagram

- [ ] **Try to claim `@thephotonsphere` once a week** (started 2026-11-14). The account is `@the.photonsphere` because
      the first account (`@thephotonsphere`) was banned with no appeal and its name is locked until Instagram deletes
      it. Each week: Instagram → Edit profile → Username → `thephotonsphere`. If accepted, update
      `docs/publishing.md` and record a `cc decision --channel`. Nothing in the pipeline depends on the handle. Give
      up around mid-May 2027.
      Log: 2026-11-14 taken.
- [ ] Add the profile links in the Instagram mobile app.

## Housekeeping

- [ ] **Flight 15 footage** is SpaceX's (standard YouTube licence), used by owner decision (see the episode's
      decisions). If a CC-licensed clip appears on Wikimedia Commons, prefer it for future Starship episodes.

## Done

- [x] 2026-12-15 Planned the 23 Dec–4 Jan slate (channel decision) and produced + Claude-approved eleven episodes
      filling every slot to 4 Jan (Mission Control Apollo 8 eve 23 Dec and Cassini Jupiter flyby 30 Dec replace the
      news-bound slot: no primary-source launch was confirmed for either date). Not scheduled in Buffer.
- [x] 2026-12-07 Fixed `publish unschedule` leaving episodes as "published"; added `cc publish sync` and reset the
      affected episodes to approved.
- [x] 2026-12-07 Produced and Claude-approved the five videos for 19, 20, 21, 22 and 24 Dec (not scheduled: Buffer
      was full).
- [x] 2026-12-07 Produced, Claude-approved and scheduled Cosmic Top 5 slowest spins (15 Dec), Mission Control Hera
      crater (16 Dec) and Weird Physics brake-to-catch-up (17 Dec); queue filled to 17 Dec. The owner allowed any
      image licence (CLAUDE.md rule 5 updated, channel decision).
- [x] 2026-12-04 Queue filled to 14 Dec: scheduled Geminids radiant, Sky This Week Dec 14 and Sky Tonight Geminids;
      produced, Claude-approved and scheduled Cosmic Top 5 fastest spacecraft, Mission Control BepiColombo
      separation, Weird Physics GPS clocks, One Shot Gaia Magellanic Clouds and Sky School earliest sunset. The owner
      turned on `autoApprove` (channel decision; CLAUDE.md and the skills updated).

- [x] 2026-11-26 Refilled the empty queue (twin paradox went out the same day), added a `--cover-at` option to the
      publish command, produced six new episodes, recorded the owner's approval and scheduled them.
- [x] 2026-11-15 Credit line shortened to the source only (CC licences kept), small, lower left above the captions;
      the 15–24 Nov queue re-rendered in parallel (clean covers too), QA'd, owner-approved and swapped into Buffer
      (30 posts, 0 differences, hosted files hash-checked). Loudness step now re-measures and retries on true-peak
      overshoot (Cosmic Top 5 had hit +0.1 dBFS).
- [x] 2026-11-15 Starship catch (footage version) and ISS gravity (music fixed) approved by the owner and swapped
      into their Buffer posts (15 and 22 Nov); Buffer re-checked: 30 posts, 0 differences. Fixed the media-cache
      upload (`mktree --missing`) that failed when a series folder already held videos the blobless cache lacks.
- [x] 2026-11-15 Connect Instagram to Buffer (target live in `channel.config.json`, posting since 14 Nov).
- [x] 2026-11-15 Episodes grouped by series (`episodes/<series>/<slug>/`), renamed to the date-only-when-bound
      convention; the 8 scheduled posts for 16–24 Nov re-pointed at re-hosted (identical) videos.
- [x] 2026-11-15 Sky School / Sky This Week / Sky Tonight beds switched to the Tone.js + Kawai ports.
- [x] 2026-11-15 Hosted videos moved to `Nasus20202/ContentCreator-assets` (`<series>/<slug>-<sha8>.mp4`, `main`
      protected); all 30 scheduled posts for 15–24 Nov re-pointed with `--rehost` (same bytes, hash-checked).
- [x] 2026-11-15 Clean cover moment (first 0.6 s), `post.coverAt` → Buffer thumbnailOffset, cover frames in QA.
      Applies to new renders; already-approved videos keep their old 1.0 s cover.
- [x] 2026-11-15 All 24 videos from the old `videos` branch copied into the assets repo (`<series>/<slug>-<sha8>.mp4`,
      verified blob-for-blob); Buffer queried directly: 30 scheduled posts, none on the old URL. Old branch deleted
      on GitHub, reflogs expired and objects pruned (`.git` 381 MB → 2.8 MB).
