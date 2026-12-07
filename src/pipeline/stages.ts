/**
 * Pipeline stages. Each function: checks preconditions (stage + input hashes), does the work,
 * writes its record, advances the manifest and logs. The CLI is a thin wrapper over these.
 *
 *   created → researched → planned → factchecked → voiced → rendered → qa-passed → approved → published
 */
import fs from 'node:fs';
import path from 'node:path';
import { mediaName } from '../publish/media-host';
import { livePosts } from '../publish/live';
import { replaceVideoUrl } from '../publish/payload';
import { Episode, stageIndex } from '../core/episode';
import { hashData, nowIso, PipelineError, readJson, sha256File, writeJson } from '../core/io';
import { episodePaths, paths } from '../core/paths';
import {
  AssetsFile,
  FactsFile,
  Manifest,
  Plan,
  PublishRecord,
  QaRecord,
  RenderRecord,
  type ResearchFile,
  Timeline,
  type Actor,
  type AssetRecord,
  type ChannelConfig,
  type Fact,
  type Location,
  type Platform,
} from '../core/schemas';
import { detectSkyEvents } from '../planning/astro/events';
import { ENGINE } from '../planning/astro/sky';
import { factcheckPlan } from '../planning/factcheck/factcheck';
import { validatePlan, type PlanIssue } from '../planning/validate-plan';
import { narrationHash, type TtsEngine, synthesizePlan } from '../voice/synthesize';

// ------------------------------------------------------------------ helpers

export const planHash = (plan: Plan): string => hashData(plan);

export function loadPlan(ep: Episode): Plan {
  return readJson(ep.paths.plan, Plan);
}
export function loadFacts(ep: Episode): Fact[] {
  return fs.existsSync(ep.paths.facts) ? readJson(ep.paths.facts, FactsFile).facts : [];
}
export function loadAssets(ep: Episode): AssetRecord[] {
  return fs.existsSync(ep.paths.assets) ? readJson(ep.paths.assets, AssetsFile).assets : [];
}

export interface AssetRestore {
  id: string;
  status: 'present' | 'fetched' | 'mismatch';
}

/**
 * Make every recorded asset available under build/ before rendering. A fresh clone has the records
 * (assets.json) but not the binaries, which are gitignored; they are re-downloaded from the URL
 * recorded at add time and checked against the recorded sha256. A mismatch is never silently used.
 */
export async function restoreAssets(ep: Episode, fetchImpl: typeof fetch = fetch): Promise<AssetRestore[]> {
  const out: AssetRestore[] = [];
  for (const a of loadAssets(ep)) {
    const file = path.join(ep.paths.build, a.file);
    let status: AssetRestore['status'] = 'present';
    if (!fs.existsSync(file)) {
      if (a.source.provider === 'web')
        throw new PipelineError(
          `asset ${a.id} was imported by hand and cannot be re-downloaded`,
          `Re-create it from ${a.source.url} (${a.source.derivation ?? 'see assets.json'}) and run: cc asset add ${ep.id} --file … --id ${a.id}`,
        );
      const res = await fetchImpl(a.source.url);
      if (!res.ok) throw new PipelineError(`asset ${a.id}: download failed, HTTP ${res.status} from ${a.source.url}`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      status = 'fetched';
    }
    if (sha256File(file) !== a.sha256) status = 'mismatch';
    out.push({ id: a.id, status });
  }
  return out;
}

/** Guard: the plan on disk must be exactly the one an earlier stage signed off. */
function requireUnchangedPlan(ep: Episode, plan: Plan): void {
  const signed = ep.manifest.hashes.plan;
  if (signed && signed !== planHash(plan)) {
    throw new PipelineError(
      'plan.json changed after it was validated',
      `Re-run: cc plan ${ep.id} && cc factcheck ${ep.id}`,
    );
  }
}

// ------------------------------------------------------------------ create

export function createEpisode(opts: {
  series: string;
  id: string;
  location?: Location;
  start?: Date;
  end?: Date;
  actor: Actor;
}): Episode {
  if (!fs.existsSync(path.join(paths.series, `${opts.series}.md`))) {
    throw new PipelineError(`Unknown series "${opts.series}"`, `Series are defined in series/*.md`);
  }
  return Episode.create(
    {
      id: opts.id,
      series: opts.series,
      location: opts.location,
      window: opts.start && opts.end ? { start: opts.start.toISOString(), end: opts.end.toISOString() } : undefined,
    },
    opts.actor,
  );
}

/**
 * Rename an episode (and move it to its series folder). The id lives in episode.json and
 * plan.episodeId; because the plan hash covers the id, every record that signed the old plan hash
 * (manifest hashes, factcheck.json, render.json) is re-signed with the new one, and the rename is
 * logged with both hashes so the chain stays auditable. Approvals pin the video sha, which a rename
 * does not change. Hosted media keep their old file names (they are immutable copies).
 */
export function renameEpisode(fromId: string, toId: string, actor: Actor): Episode {
  const from = Episode.load(fromId);
  const series = from.manifest.series;
  if (!toId.startsWith(`${series}-`) || toId.length <= series.length + 1)
    throw new PipelineError(`New id must start with the series: "${series}-<slug>"`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(toId))
    throw new PipelineError(`Invalid id "${toId}" (lowercase, digits, dashes)`);
  const target = path.join(paths.episodes, series, toId.slice(series.length + 1));
  if (fs.existsSync(target))
    throw new PipelineError(fromId === toId ? `${toId} is already in place` : `Episode ${toId} already exists`);

  const oldPlan = fs.existsSync(from.paths.plan) ? readJson(from.paths.plan, Plan) : undefined;
  const oldHash = oldPlan ? planHash(oldPlan) : undefined;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.renameSync(from.paths.dir, target);
  // Drop the old series/legacy folder if the move emptied it.
  const oldParent = path.dirname(from.paths.dir);
  if (oldParent !== paths.episodes && fs.readdirSync(oldParent).length === 0) fs.rmdirSync(oldParent);

  const to = episodePaths(toId);
  let newHash: string | undefined;
  if (oldPlan && oldHash) {
    const plan = Plan.parse({ ...oldPlan, episodeId: toId });
    writeJson(to.plan, plan);
    newHash = planHash(plan);
    for (const file of [to.factcheck, to.render]) {
      if (!fs.existsSync(file)) continue;
      const rec = JSON.parse(fs.readFileSync(file, 'utf8')) as { planHash?: string };
      if (rec.planHash === oldHash) writeJson(file, { ...rec, planHash: newHash });
    }
  }
  const manifest = readJson(to.manifest, Manifest);
  const hashes = Object.fromEntries(
    Object.entries(manifest.hashes).map(([k, v]) => [k, oldHash && v === oldHash ? newHash! : v]),
  );
  writeJson(to.manifest, Manifest.parse({ ...manifest, id: toId, hashes }));
  const ep = Episode.load(toId);
  ep.log(actor, ep.stage, 'episode.rename', { from: fromId, to: toId, planHash: { from: oldHash, to: newHash } });
  return ep;
}

/** Episode id convention: dates only for date-bound content (see docs/plan-format.md). */
export function episodeId(opts: {
  series: string;
  slug?: string;
  date?: string;
  week?: string;
  location?: string;
}): string {
  if (opts.week) return [opts.series, opts.week, opts.location].filter(Boolean).join('-');
  if (!opts.slug) throw new PipelineError('--slug is required (or --week for weekly series)', 'e.g. --slug moon-drift');
  return [opts.series, opts.date, opts.slug].filter(Boolean).join('-');
}

// ------------------------------------------------------------------ research

export function researchSky(ep: Episode, actor: Actor): ResearchFile {
  const { location, window } = ep.manifest;
  if (!location || !window) throw new PipelineError('Sky research needs a location and a time window on the episode');
  const { events, facts } = detectSkyEvents(location, new Date(window.start), new Date(window.end));
  const research: ResearchFile = { kind: 'sky-week', location, window, generatedAt: nowIso(), engine: ENGINE, events };
  writeJson(ep.paths.research, research);
  // computed facts are regenerated; manually sourced (url) facts are preserved
  const manual = loadFacts(ep).filter((f) => f.source.type === 'url' && !facts.some((g) => g.id === f.id));
  writeJson(ep.paths.facts, { facts: [...facts, ...manual] });
  if (ep.stage === 'created') ep.advance('researched', actor, { research: hashData(research.events) });
  ep.log(actor, 'researched', 'research.sky', {
    events: events.length,
    facts: facts.length,
    top: events.slice(0, 5).map((e) => e.id),
  });
  return research;
}

export function addFact(ep: Episode, fact: Fact, actor: Actor): void {
  const facts = loadFacts(ep);
  if (facts.some((f) => f.id === fact.id)) throw new PipelineError(`Fact "${fact.id}" already exists`);
  writeJson(ep.paths.facts, FactsFile.parse({ facts: [...facts, fact] }));
  if (ep.stage === 'created') ep.advance('researched', actor);
  ep.log(actor, 'researched', 'fact.add', {
    id: fact.id,
    source: fact.source.type,
    ...(fact.source.type === 'url' ? { url: fact.source.url } : { method: fact.source.method }),
  });
}

// ------------------------------------------------------------------ plan

export function checkPlan(ep: Episode, actor: Actor): { plan: Plan; issues: PlanIssue[] } {
  ep.requireStage('researched');
  const plan = loadPlan(ep);
  if (plan.episodeId !== ep.id) throw new PipelineError(`plan.episodeId is "${plan.episodeId}", expected "${ep.id}"`);
  const issues = validatePlan(plan, loadFacts(ep), loadAssets(ep));
  const errors = issues.filter((i) => i.level === 'error');
  ep.log(actor, 'planned', 'plan.check', { ok: errors.length === 0, issues });
  if (errors.length === 0) {
    const h = planHash(plan);
    if (ep.manifest.hashes.plan !== h || ep.stage === 'researched') ep.advance('planned', actor, { plan: h });
  }
  return { plan, issues };
}

// ------------------------------------------------------------------ factcheck

export function runFactcheck(ep: Episode, actor: Actor): ReturnType<typeof factcheckPlan> {
  ep.requireStage('planned');
  const plan = loadPlan(ep);
  requireUnchangedPlan(ep, plan);
  const result = factcheckPlan(plan, loadFacts(ep));
  // a semantic review stays valid while the plan is unchanged (re-running the automated check must not erase it)
  const prev = fs.existsSync(ep.paths.factcheck)
    ? (JSON.parse(fs.readFileSync(ep.paths.factcheck, 'utf8')) as { planHash?: string; review?: unknown })
    : undefined;
  const review = prev?.planHash === planHash(plan) ? (prev.review ?? null) : null;
  writeJson(ep.paths.factcheck, { checkedAt: nowIso(), planHash: planHash(plan), automated: result, review });
  ep.log(actor, 'factcheck', 'factcheck.automated', {
    ok: result.ok,
    claims: result.claims.length,
    problems: result.problems,
  });
  return result;
}

export function reviewFactcheck(ep: Episode, verdict: 'pass' | 'fail', notes: string, actor: Actor): void {
  if (actor === 'pipeline') throw new PipelineError('A fact-check review must be made by claude or a human');
  const plan = loadPlan(ep);
  requireUnchangedPlan(ep, plan);
  if (!fs.existsSync(ep.paths.factcheck))
    throw new PipelineError(`Run the automated check first: cc factcheck ${ep.id}`);
  const fc = JSON.parse(fs.readFileSync(ep.paths.factcheck, 'utf8')) as {
    planHash: string;
    automated: { ok: boolean };
  };
  if (fc.planHash !== planHash(plan)) throw new PipelineError('factcheck.json is stale; re-run cc factcheck');
  if (verdict === 'pass' && !fc.automated.ok) {
    throw new PipelineError('Automated fact-check has unresolved problems; fix the plan or facts first');
  }
  writeJson(ep.paths.factcheck, { ...fc, review: { actor, at: nowIso(), verdict, notes } });
  ep.log(actor, 'factcheck', 'factcheck.review', { verdict, notes });
  if (verdict === 'pass' && stageIndex(ep.stage) < stageIndex('factchecked')) {
    ep.advance('factchecked', actor, { factcheckedPlan: planHash(plan) });
  }
}

// ------------------------------------------------------------------ voice

export async function runVoice(
  ep: Episode,
  engine: () => Promise<TtsEngine>,
  actor: Actor,
  onScene?: (id: string, sec: number) => void,
): Promise<Timeline> {
  ep.requireStage('factchecked');
  const plan = loadPlan(ep);
  requireUnchangedPlan(ep, plan);
  if (fs.existsSync(ep.paths.timeline)) {
    const existing = readJson(ep.paths.timeline, Timeline);
    const filesOk = existing.scenes.every((sc) => fs.existsSync(path.join(ep.paths.build, sc.audioFile)));
    if (existing.narrationHash === narrationHash(plan) && filesOk) {
      ep.advance('voiced', actor, { narration: existing.narrationHash });
      ep.log(actor, 'voiced', 'voice.reuse', { reason: 'narration unchanged', narrationHash: existing.narrationHash });
      return existing;
    }
  }
  const timeline = await synthesizePlan(plan, ep.paths.voiceDir, await engine(), onScene);
  writeJson(ep.paths.timeline, timeline);
  const total = timeline.scenes.reduce((n, s) => n + s.duration, 0);
  ep.advance('voiced', actor, { narration: timeline.narrationHash });
  ep.log(actor, 'voiced', 'voice.synthesize', {
    engine: timeline.engine,
    voice: timeline.voice,
    seconds: Math.round(total * 10) / 10,
  });
  return timeline;
}

export function loadFreshTimeline(ep: Episode, plan: Plan): Timeline {
  const timeline = readJson(ep.paths.timeline, Timeline);
  if (timeline.narrationHash !== narrationHash(plan)) {
    throw new PipelineError('Narration changed since the voice was generated', `Re-run: cc voice ${ep.id}`);
  }
  if (!fs.existsSync(ep.paths.voiceDir))
    throw new PipelineError('Voice files missing from build/', `Re-run: cc voice ${ep.id}`);
  return timeline;
}

// ------------------------------------------------------------------ render

export interface Renderer {
  render(
    ep: Episode,
    plan: Plan,
    timeline: Timeline,
  ): Promise<{
    renderSeconds: number;
    durationSec: number;
    width: number;
    height: number;
    fps: number;
    remotionVersion: string;
  }>;
}

export async function runRender(ep: Episode, renderer: Renderer, actor: Actor): Promise<RenderRecord> {
  ep.requireStage('voiced');
  const plan = loadPlan(ep);
  requireUnchangedPlan(ep, plan);
  const timeline = loadFreshTimeline(ep, plan);
  const r = await renderer.render(ep, plan, timeline);
  const record: RenderRecord = {
    renderedAt: nowIso(),
    planHash: planHash(plan),
    timelineHash: hashData(timeline),
    videoFile: path.relative(ep.paths.dir, ep.paths.video),
    videoSha256: sha256File(ep.paths.video),
    ...r,
  };
  writeJson(ep.paths.render, record);
  ep.advance('rendered', actor, { video: record.videoSha256 });
  ep.log(actor, 'rendered', 'render.video', {
    sha256: record.videoSha256,
    seconds: r.durationSec,
    renderSeconds: r.renderSeconds,
  });
  return record;
}

function requireFreshRender(ep: Episode): RenderRecord {
  const render = readJson(ep.paths.render, RenderRecord);
  if (!fs.existsSync(ep.paths.video))
    throw new PipelineError('Rendered video missing from build/', `Re-run: cc render ${ep.id}`);
  if (sha256File(ep.paths.video) !== render.videoSha256)
    throw new PipelineError('build/video.mp4 does not match render.json', `Re-run: cc render ${ep.id}`);
  if (render.planHash !== planHash(loadPlan(ep)))
    throw new PipelineError('Plan changed after rendering', `Re-run from: cc plan ${ep.id}`);
  return render;
}

// ------------------------------------------------------------------ QA

export async function runQa(
  ep: Episode,
  qa: {
    automated: (video: string) => Promise<QaRecord['automated']>;
    frames: (video: string) => Promise<QaRecord['frames']>;
  },
  actor: Actor,
): Promise<QaRecord> {
  ep.requireStage('rendered');
  const render = requireFreshRender(ep);
  const record: QaRecord = {
    checkedAt: nowIso(),
    videoSha256: render.videoSha256,
    automated: await qa.automated(ep.paths.video),
    frames: await qa.frames(ep.paths.video),
  };
  writeJson(ep.paths.qa, record);
  ep.log(actor, 'qa', 'qa.automated', {
    failed: record.automated.filter((c) => !c.ok).map((c) => c.name),
    frames: record.frames.length,
  });
  return record;
}

export function reviewQa(ep: Episode, verdict: 'pass' | 'fail', notes: string, actor: Actor): void {
  if (actor === 'pipeline') throw new PipelineError('A visual QA review must be made by claude or a human');
  // a failing verdict may be recorded after the plan moved on (it explains why); a pass needs a fresh render
  const render = verdict === 'pass' ? requireFreshRender(ep) : readJson(ep.paths.render, RenderRecord);
  const qa = readJson(ep.paths.qa, QaRecord);
  if (qa.videoSha256 !== render.videoSha256) throw new PipelineError('qa.json is for a different render; re-run cc qa');
  const failed = qa.automated.filter((c) => !c.ok);
  if (verdict === 'pass' && failed.length) {
    throw new PipelineError(`Automated QA failed: ${failed.map((c) => c.name).join(', ')}`);
  }
  writeJson(ep.paths.qa, { ...qa, visualReview: { actor, at: nowIso(), verdict, notes } });
  ep.log(actor, 'qa', 'qa.review', { verdict, notes });
  if (verdict === 'pass' && stageIndex(ep.stage) < stageIndex('qa-passed')) {
    ep.advance('qa-passed', actor);
  }
}

// ------------------------------------------------------------------ approval

export function approve(ep: Episode, by: string, actor: Actor, config: ChannelConfig, note?: string): void {
  ep.requireStage('qa-passed');
  if (actor !== 'human' && !config.autoApprove) {
    throw new PipelineError(
      'Only a human can approve while channel.config.json has autoApprove=false',
      'Ask the user to review build/video.mp4 and approve.',
    );
  }
  const render = requireFreshRender(ep);
  ep.addApproval({ by, actor, at: nowIso(), videoSha256: render.videoSha256, note });
  ep.advance('approved', actor);
}

// ------------------------------------------------------------------ publish

export interface Publisher {
  provider: 'buffer';
  endpoint: string;
  /** Makes the video reachable by the provider (Buffer fetches media by public URL). */
  hostMedia(file: string, name: string): Promise<{ url: string }>;
  /** Submits one platform post; returns the provider's post id. */
  post(input: Record<string, unknown>): Promise<{ id: string }>;
}

export interface PublishTarget {
  platform: Platform;
  channelId: string;
}

/**
 * Deletes this episode's still-scheduled posts from the provider's queue (e.g. to free queue slots
 * for nearer dates); recorded as an `unschedule` attempt. Already-published posts are never touched.
 * The episode stays approved and can be scheduled again with `publish`.
 */
export async function unschedule(
  ep: Episode,
  opts: { endpoint: string; remove: (postId: string) => Promise<unknown> },
  actor: Actor,
): Promise<PublishRecord['attempts'][number]> {
  if (!fs.existsSync(ep.paths.publish)) throw new PipelineError('Nothing published yet');
  const record = readJson(ep.paths.publish, PublishRecord);
  const now = Date.now();
  const pending = [...livePosts(record).values()].filter(
    (p) => p.scheduledFor !== undefined && new Date(p.scheduledFor).getTime() > now,
  );
  if (pending.length === 0) throw new PipelineError('No scheduled (future) posts to unschedule');
  const last = record.attempts.findLast((a) => !a.dryRun)!;
  const attempt: PublishRecord['attempts'][number] = {
    at: nowIso(),
    actor,
    mode: 'unschedule',
    dryRun: false,
    provider: 'buffer',
    endpoint: opts.endpoint,
    videoSha256: last.videoSha256,
    media: last.media,
    targets: [],
  };
  for (const { target: t, scheduledFor } of pending) {
    const payload = { postId: t.postId, wasScheduledFor: scheduledFor };
    try {
      await opts.remove(t.postId!);
      attempt.targets.push({
        platform: t.platform,
        channelId: t.channelId,
        status: 'deleted',
        postId: t.postId,
        payload,
      });
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      attempt.targets.push({
        platform: t.platform,
        channelId: t.channelId,
        status: 'failed',
        postId: t.postId,
        error,
        payload,
      });
    }
  }
  record.attempts.push(attempt);
  writeJson(ep.paths.publish, record);
  ep.log(actor, 'publish', 'publish.unschedule', {
    targets: attempt.targets.map((t) => `${t.platform}:${t.status}`),
  });
  syncPublishStage(ep, actor);
  return attempt;
}

/**
 * Moves a `published` episode back to `approved` when none of its posts is left in the provider
 * (all were unscheduled). Local records only; returns whether the stage changed.
 */
export function syncPublishStage(ep: Episode, actor: Actor): boolean {
  if (ep.stage !== 'published' || !fs.existsSync(ep.paths.publish)) return false;
  if (livePosts(readJson(ep.paths.publish, PublishRecord)).size > 0) return false;
  ep.advance('approved', actor);
  return true;
}

/** Moves the scheduled posts of the latest real submission to a new time; recorded as a `reschedule` attempt. */
/** The hosted video the episode's latest real submission points at, with the hash it was recorded with. */
export function currentMedia(ep: Episode): { url: string; sha256: string } {
  if (!fs.existsSync(ep.paths.publish)) throw new PipelineError('Nothing published yet');
  const record = readJson(ep.paths.publish, PublishRecord);
  const a = record.attempts.findLast(
    (x) => !x.dryRun && x.media?.url && x.targets.some((t) => t.status === 'submitted'),
  );
  if (!a?.media) throw new PipelineError('No hosted media recorded for this episode');
  return { url: a.media.url, sha256: a.videoSha256 };
}

export async function reschedule(
  ep: Episode,
  opts: {
    /** New time; omitted keeps the posts' current time (e.g. when only the media moves). */
    date?: string;
    endpoint: string;
    edit: (input: Record<string, unknown>) => Promise<unknown>;
    /** Point the existing posts at another hosted video (e.g. a re-render of the same cut). */
    mediaUrl?: string;
    /**
     * The new URL serves the very file the posts already use (verified by sha256, e.g. after moving
     * the media host), so no render or approval check applies; the recorded hash stays the same.
     */
    rehostedSha256?: string;
  },
  actor: Actor,
): Promise<PublishRecord['attempts'][number]> {
  if (!fs.existsSync(ep.paths.publish)) throw new PipelineError('Nothing published yet');
  const record = readJson(ep.paths.publish, PublishRecord);
  const last = record.attempts.findLast((a) => !a.dryRun && a.targets.some((t) => t.status === 'submitted'));
  if (!last) throw new PipelineError('No submitted posts to reschedule');
  // Every platform's live post, even when platforms were submitted in separate attempts
  // (e.g. Instagram added later); posts already out are left alone.
  const now = Date.now();
  const live = [...livePosts(record).values()].filter(
    (p) => p.scheduledFor !== undefined && new Date(p.scheduledFor).getTime() > now,
  );
  if (live.length === 0) throw new PipelineError('No scheduled (future) posts to reschedule');
  const times = [...new Set(live.map((p) => p.scheduledFor!))];
  if (!opts.date && times.length > 1) throw new PipelineError('The posts are scheduled at different times; give --at');
  const dueAt = new Date(opts.date ?? times[0]).toISOString();
  if (new Date(dueAt).getTime() <= Date.now()) throw new PipelineError('--at must be in the future');
  // Swapping the media puts a different file on a live post, so it must be the current render and
  // a human must have approved exactly that file (re-hosting the same approved bytes passes too).
  const swapped = opts.mediaUrl !== undefined;
  const rehosted = swapped && opts.rehostedSha256 !== undefined;
  if (rehosted && opts.rehostedSha256 !== last.videoSha256)
    throw new PipelineError('The re-hosted file is not the video these posts use (sha256 differs)');
  if (swapped && !rehosted) {
    ep.requireStage('qa-passed');
    const render = requireFreshRender(ep);
    if (!ep.manifest.approvals.some((a) => a.videoSha256 === render.videoSha256))
      throw new PipelineError(
        'The current render has not been approved, so it cannot replace the scheduled video',
        `Ask the human to watch build/video.mp4 and run: cc approve ${ep.id} --by "<name>"`,
      );
  }
  const attempt: PublishRecord['attempts'][number] = {
    at: nowIso(),
    actor,
    mode: 'reschedule',
    scheduledFor: dueAt,
    dryRun: false,
    provider: 'buffer',
    endpoint: opts.endpoint,
    videoSha256: swapped && !rehosted ? readJson(ep.paths.render, RenderRecord).videoSha256 : last.videoSha256,
    media: swapped ? { url: opts.mediaUrl! } : last.media,
    targets: [],
  };
  for (const { target: t } of live) {
    // editPost replaces the whole post: resend the original input with the new time
    const { channelId: _channel, ...original } = t.payload as Record<string, unknown>;
    const withMedia = swapped ? replaceVideoUrl(original, opts.mediaUrl!) : original;
    const payload = { ...withMedia, id: t.postId, mode: 'customScheduled', dueAt };
    try {
      await opts.edit(payload);
      attempt.targets.push({
        platform: t.platform,
        channelId: t.channelId,
        status: 'submitted',
        postId: t.postId,
        payload,
      });
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      attempt.targets.push({
        platform: t.platform,
        channelId: t.channelId,
        status: 'failed',
        postId: t.postId,
        error,
        payload,
      });
    }
  }
  record.attempts.push(attempt);
  writeJson(ep.paths.publish, record);
  ep.log(actor, 'publish', 'publish.reschedule', {
    from: last.scheduledFor,
    to: dueAt,
    targets: attempt.targets.map((t) => `${t.platform}:${t.status}`),
  });
  return attempt;
}

export async function publish(
  ep: Episode,
  opts: {
    targets: PublishTarget[];
    mode: 'now' | 'schedule' | 'draft';
    date?: string;
    dryRun: boolean;
    publisher?: Publisher;
    buildPayload: (plan: Plan, target: PublishTarget, media: { url: string }) => Record<string, unknown>;
  },
  actor: Actor,
): Promise<PublishRecord['attempts'][number]> {
  ep.requireStage('approved');
  const render = requireFreshRender(ep);
  if (!ep.manifest.approvals.some((a) => a.videoSha256 === render.videoSha256)) {
    throw new PipelineError('The current video has not been approved');
  }
  if (!opts.targets.length)
    throw new PipelineError('No publish targets configured', 'Fill channel.config.json → publishing.targets');
  if (opts.mode === 'schedule' && !opts.date) throw new PipelineError('--mode schedule needs --at <ISO time>');
  if (!opts.dryRun && !opts.publisher)
    throw new PipelineError('Buffer is not configured', 'Set BUFFER_API_KEY in .env');

  const plan = loadPlan(ep);
  const attempt: PublishRecord['attempts'][number] = {
    at: nowIso(),
    actor,
    mode: opts.mode,
    scheduledFor: opts.date && new Date(opts.date).toISOString(),
    dryRun: opts.dryRun,
    provider: 'buffer',
    endpoint: opts.publisher?.endpoint ?? '(dry-run)',
    videoSha256: render.videoSha256,
    targets: [],
  };

  const media = opts.dryRun
    ? { url: 'DRY-RUN' }
    : await opts.publisher!.hostMedia(ep.paths.video, mediaName(ep.id, render.videoSha256));
  attempt.media = media;
  // one call per platform so a failure on one does not block the others
  for (const t of opts.targets) {
    const payload = opts.buildPayload(plan, t, media);
    if (opts.dryRun) {
      attempt.targets.push({ ...t, status: 'dry-run', payload });
      continue;
    }
    try {
      const res = await opts.publisher!.post(payload);
      attempt.targets.push({ ...t, status: 'submitted', postId: res.id, payload });
    } catch (e) {
      attempt.targets.push({ ...t, status: 'failed', error: e instanceof Error ? e.message : String(e), payload });
    }
  }

  const record = fs.existsSync(ep.paths.publish) ? readJson(ep.paths.publish, PublishRecord) : { attempts: [] };
  record.attempts.push(attempt);
  writeJson(ep.paths.publish, record);
  ep.log(actor, 'publish', opts.dryRun ? 'publish.dry-run' : 'publish.submit', {
    mode: opts.mode,
    media: media.url,
    targets: attempt.targets.map((t) => `${t.platform}:${t.status}`),
  });
  if (!opts.dryRun && attempt.targets.some((t) => t.status === 'submitted')) ep.advance('published', actor);
  return attempt;
}
