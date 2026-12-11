"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { scheduleTikTokPostAction } from "./actions";

type Creator = {
  nickname: string;
  username: string;
  avatarUrl: string | null;
  privacyOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxDurationSec: number;
};

const LABELS: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Todos",
  MUTUAL_FOLLOW_FRIENDS: "Amigos",
  FOLLOWER_OF_CREATOR: "Seguidores",
  SELF_ONLY: "Só eu",
};

const input =
  "w-full rounded-md border border-line bg-paper px-3 text-sm text-ink focus:border-[var(--accent)] focus:bg-card focus:outline-none";

function defaultWhen(): string {
  const d = new Date(Date.now() + 60 * 60_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Schedule form, built to TikTok's Content Posting UX rules: shows the account
 * that will post, no default privacy, interactions off by default (and locked
 * when the account disabled them), commercial-content disclosure, and the
 * music-usage / branded-content consent line before posting.
 */
export function ScheduleForm({ creator, access = "public" }: { creator: Creator; access?: "public" | "private" }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [caption, setCaption] = useState("");
  const [privacy, setPrivacy] = useState("");
  const [allowComment, setAllowComment] = useState(false);
  const [allowDuet, setAllowDuet] = useState(false);
  const [allowStitch, setAllowStitch] = useState(false);
  const [disclose, setDisclose] = useState(false);
  const [brandOrganic, setBrandOrganic] = useState(false);
  const [brandContent, setBrandContent] = useState(false);
  const [when, setWhen] = useState(defaultWhen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Local preview URL for the chosen file (revoked when it changes).
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  // Branded content can't be private.
  const privacyOptions = useMemo(
    () => creator.privacyOptions.filter((o) => !(brandContent && o === "SELF_ONLY")),
    [creator.privacyOptions, brandContent],
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (privacy && !privacyOptions.includes(privacy)) setPrivacy("");
  }, [privacy, privacyOptions]);

  const tooLong = duration != null && duration > creator.maxDurationSec;
  const discloseIncomplete = disclose && !brandOrganic && !brandContent;
  const canSubmit = !!file && !!privacy && !tooLong && !discloseIncomplete && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !canSubmit) return;
    setError(null);
    setBusy(true);
    try {
      setProgress(0);
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-60) || "video.mp4";
      const blob = await upload(`tiktok/${Date.now()}-${safe}`, file, {
        access, // the Blob store's mode (public or private)
        handleUploadUrl: "/api/admin/tiktok/video-upload",
        contentType: file.type || "video/mp4",
        multipart: file.size > 40 * 1024 * 1024,
        onUploadProgress: (p) => setProgress(Math.round(p.percentage)),
      });
      const res = await scheduleTikTokPostAction({
        videoUrl: blob.url,
        videoSize: file.size,
        videoType: file.type || "video/mp4",
        caption,
        privacyLevel: privacy,
        allowComment,
        allowDuet,
        allowStitch,
        brandOrganic: disclose && brandOrganic,
        brandContent: disclose && brandContent,
        scheduledAt: (when && !Number.isNaN(new Date(when).getTime()) ? new Date(when) : new Date(Date.now() + 10 * 60_000)).toISOString(),
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDone(true);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        /token|BLOB|store/i.test(msg)
          ? "O envio de vídeos não está configurado: cria um Blob store na Vercel (Storage → Create → Blob → ligar a este projeto) e faz redeploy."
          : `Upload failed: ${msg}`,
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  if (done) {
    return (
      <div className="rounded-xl border border-line bg-cloud p-5 text-sm text-ink">
        <p className="font-semibold">Agendado ✓</p>
        <p className="mt-1 text-mute">Está na lista &ldquo;Próximos posts&rdquo; e sai à hora escolhida.</p>
        <button
          type="button"
          onClick={() => {
            setDone(false);
            setFile(null);
            setCaption("");
            setPrivacy("");
            setDisclose(false);
            setBrandOrganic(false);
            setBrandContent(false);
            setWhen(defaultWhen());
          }}
          className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink underline underline-offset-4"
        >
          Schedule another
        </button>
      </div>
    );
  }

  const check = "h-4 w-4 accent-[var(--accent)]";
  const label = "font-mono text-[10px] uppercase tracking-[0.12em] text-faint";

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {/* Account that will post */}
      <div className="flex items-center gap-3 rounded-lg border border-line bg-paper px-3 py-2.5">
        {creator.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={creator.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
        ) : (
          <span className="h-9 w-9 rounded-full bg-cloud" />
        )}
        <div className="min-w-0 text-[13px]">
          <p className="text-faint">Vai publicar em</p>
          <p className="truncate font-semibold text-ink">
            {creator.nickname || "Conta TikTok"} {creator.username && <span className="font-normal text-mute">@{creator.username}</span>}
          </p>
        </div>
      </div>

      {/* Video */}
      <div className="flex flex-col gap-2">
        <span className={label}>Video (MP4 / MOV / WebM, up to {Math.floor(creator.maxDurationSec / 60)} min)</span>
        <input
          type="file"
          accept="video/mp4,video/quicktime,video/webm"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setDuration(null);
          }}
          className="text-sm text-ink file:mr-3 file:rounded-md file:border file:border-line file:bg-cloud file:px-3 file:py-1.5 file:text-sm file:text-ink"
        />
        {preview && (
          <video
            src={preview}
            controls
            playsInline
            onLoadedMetadata={(e) => setDuration(Math.round(e.currentTarget.duration))}
            className="max-h-80 w-full rounded-lg bg-black object-contain"
          />
        )}
        {tooLong && (
          <p className="text-[12px] text-[color:var(--danger-fg)]">
            This video is {duration}s — this account can post up to {creator.maxDurationSec}s.
          </p>
        )}
      </div>

      {/* Caption */}
      <label className="flex flex-col gap-2">
        <span className={label}>Caption · {caption.length}/2200</span>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value.slice(0, 2200))}
          rows={4}
          placeholder="Escreve a legenda… #football #retro"
          className={`${input} py-2 leading-relaxed`}
        />
      </label>

      {/* Privacy — no default (TikTok rule) */}
      <label className="flex flex-col gap-2">
        <span className={label}>Quem pode ver este vídeo</span>
        <select value={privacy} onChange={(e) => setPrivacy(e.target.value)} required className={`${input} h-10`}>
          <option value="" disabled>
            Choose…
          </option>
          {privacyOptions.map((o) => (
            <option key={o} value={o}>
              {LABELS[o] ?? o}
            </option>
          ))}
        </select>
        {creator.privacyOptions.length === 1 && creator.privacyOptions[0] === "SELF_ONLY" && (
          <span className="text-[12px] text-faint">
            Até o TikTok aprovar a app, os posts só podem ser privados (&ldquo;Só eu&rdquo;).
          </span>
        )}
      </label>

      {/* Interactions — off by default; locked when the account disabled them */}
      <fieldset className="flex flex-col gap-2">
        <legend className={`${label} mb-1`}>Permitir</legend>
        {(
          [
            ["Comentários", allowComment, setAllowComment, creator.commentDisabled],
            ["Duet", allowDuet, setAllowDuet, creator.duetDisabled],
            ["Stitch", allowStitch, setAllowStitch, creator.stitchDisabled],
          ] as const
        ).map(([name, value, set, locked]) => (
          <label key={name} className={`flex items-center gap-2.5 text-[13px] ${locked ? "text-faint" : "text-ink"}`}>
            <input type="checkbox" checked={value && !locked} disabled={locked} onChange={(e) => set(e.target.checked)} className={check} />
            {name}
            {locked && <span className="text-[11px]">(turned off in the account&rsquo;s TikTok settings)</span>}
          </label>
        ))}
      </fieldset>

      {/* Commercial content disclosure */}
      <fieldset className="flex flex-col gap-2 rounded-lg border border-line p-3">
        <label className="flex items-center justify-between gap-3 text-[13px] text-ink">
          <span>
            <span className="font-semibold">Divulgar conteúdo comercial</span>
            <span className="block text-[12px] text-mute">Liga se o vídeo promove uma marca, produto ou serviço.</span>
          </span>
          <input
            type="checkbox"
            checked={disclose}
            onChange={(e) => {
              setDisclose(e.target.checked);
              if (!e.target.checked) {
                setBrandOrganic(false);
                setBrandContent(false);
              }
            }}
            className={check}
          />
        </label>
        {disclose && (
          <div className="mt-1 flex flex-col gap-2 border-t border-line pt-3 text-[13px] text-ink">
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={brandOrganic} onChange={(e) => setBrandOrganic(e.target.checked)} className={`${check} mt-0.5`} />
              <span>
                Your brand <span className="block text-[12px] text-mute">You&rsquo;re promoting yourself or your own business (K0bra). Labelled &ldquo;Promotional content&rdquo;.</span>
              </span>
            </label>
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={brandContent} onChange={(e) => setBrandContent(e.target.checked)} className={`${check} mt-0.5`} />
              <span>
                Branded content <span className="block text-[12px] text-mute">You&rsquo;re promoting another brand or a third party. Labelled &ldquo;Paid partnership&rdquo;; can&rsquo;t be private.</span>
              </span>
            </label>
            {discloseIncomplete && (
              <span className="text-[12px] text-[color:var(--danger-fg)]">Escolhe pelo menos uma opção, ou desliga a divulgação.</span>
            )}
          </div>
        )}
      </fieldset>

      {/* When */}
      <label className="flex flex-col gap-2">
        <span className={label}>Publicar em (a tua hora local)</span>
        <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={`${input} h-10`} />
      </label>

      {/* Consent (TikTok rule) */}
      <p className="text-[12px] leading-relaxed text-mute">
        By posting, you agree to TikTok&rsquo;s{" "}
        {brandContent && (
          <>
            <a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer" className="underline">
              Branded Content Policy
            </a>{" "}
            and{" "}
          </>
        )}
        <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer" className="underline">
          Music Usage Confirmation
        </a>
        .
      </p>

      {error && <p className="text-[13px] text-[color:var(--danger-fg)]">{error}</p>}

      <button
        type="submit"
        disabled={!canSubmit}
        className="h-11 rounded-md bg-ink px-4 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
      >
        {busy ? (progress != null && progress < 100 ? `A enviar ${progress}%…` : "A agendar…") : "Agendar vídeo"}
      </button>
    </form>
  );
}
