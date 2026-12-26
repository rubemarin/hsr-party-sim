import { ImagePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  getNanokaLcBanner,
  getNanokaLcIconFallback,
  getNanokaRelicIcon,
} from "../data/nanokaAssets";
import type { LightConeDef, RelicSetDef } from "../types/sim";

const CUSTOM_LC_PREFIX = "hsr-party-sim:lc-img:";
const CUSTOM_RELIC_PREFIX = "hsr-party-sim:relic-img:";
const MEDIA_CHANGE_EVENT = "hsr-media-img-changed";

function getStoredImg(prefix: string, id: string): string | null {
  try {
    return localStorage.getItem(`${prefix}${id}`);
  } catch {
    return null;
  }
}

function setStoredImg(prefix: string, id: string, dataUrl: string) {
  try {
    localStorage.setItem(`${prefix}${id}`, dataUrl);
    window.dispatchEvent(new CustomEvent(MEDIA_CHANGE_EVENT, { detail: { prefix, id } }));
  } catch {
    /* ignore */
  }
}

/* ===== 光円錐 横長バナー（縦長イラストの一部を object-cover で切り抜き表示） ===== */
export function LightConeBanner({
  lc,
  superimpose,
  onClickSelect,
}: {
  lc: LightConeDef;
  superimpose: number;
  onClickSelect: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [customUrl, setCustomUrl] = useState<string | null>(() =>
    getStoredImg(CUSTOM_LC_PREFIX, lc.id),
  );
  const [srcIdx, setSrcIdx] = useState(0);

  const baseUrl = import.meta.env.BASE_URL || "/";
  const nanokaBanner = getNanokaLcBanner(lc.id);
  const nanokaFallback = getNanokaLcIconFallback(lc.id);
  const candidates = [
    ...(nanokaBanner ? [nanokaBanner] : []),
    ...(nanokaFallback ? [nanokaFallback] : []),
    `${baseUrl}images/lightcones/${lc.id}.webp`,
    `${baseUrl}images/lightcones/${lc.id}.png`,
    `${baseUrl}images/lightcones/${lc.id}.jpg`,
  ];

  useEffect(() => {
    setCustomUrl(getStoredImg(CUSTOM_LC_PREFIX, lc.id));
    setSrcIdx(0);
  }, [lc.id]);

  useEffect(() => {
    const onChanged = (e: Event) => {
      const d = (e as CustomEvent<{ prefix: string; id: string }>).detail;
      if (!d || (d.prefix === CUSTOM_LC_PREFIX && d.id === lc.id)) {
        setCustomUrl(getStoredImg(CUSTOM_LC_PREFIX, lc.id));
      }
    };
    window.addEventListener(MEDIA_CHANGE_EVENT, onChanged);
    return () => window.removeEventListener(MEDIA_CHANGE_EVENT, onChanged);
  }, [lc.id]);

  const imgSrc = customUrl || candidates[srcIdx] || null;

  const handleImgError = () => {
    if (customUrl) {
      setCustomUrl(null);
      return;
    }
    setSrcIdx((i) => i + 1);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setStoredImg(CUSTOM_LC_PREFIX, lc.id, url);
      setCustomUrl(url);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div className="group relative h-24 w-full overflow-hidden rounded-md border border-slate-800 bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950">
      <button
        type="button"
        onClick={onClickSelect}
        className="block h-full w-full text-left"
        title={`光円錐を変更: ${lc.name} (S${superimpose})`}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={lc.name}
            onError={handleImgError}
            className="h-full w-full object-cover object-[50%_25%] transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center pb-5 text-slate-400">
            <span className="text-[11px] font-semibold text-slate-300">光円錐画像枠</span>
            <span className="text-[9px] text-slate-500">クリックで変更</span>
          </div>
        )}
      </button>

      {/* 下部黒帯：光円錐名 (S1) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/75 px-2 py-1 text-center backdrop-blur-[2px]">
        <span className="block truncate text-[11px] font-semibold text-slate-100">
          {lc.name} (S{superimpose})
        </span>
      </div>

      {/* 右上：画像アップロードボタン */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          fileRef.current?.click();
        }}
        title={`光円錐画像を設定 (${lc.id}.png / .webp)`}
        className="absolute right-1.5 top-1.5 rounded bg-slate-950/80 p-1 text-sky-300 opacity-75 transition hover:bg-sky-500 hover:text-slate-950 group-hover:opacity-100"
      >
        <ImagePlus className="h-3 w-3" />
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleUpload}
        className="hidden"
      />
    </div>
  );
}

/* ===== 遺物・オーナメント 丸アイコン（名前表示なし・画像のみ） ===== */
const RELIC_ACCENT_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#f472b6",
  "#fb923c",
  "#34d399",
  "#facc15",
  "#60a5fa",
];

function hashColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return RELIC_ACCENT_COLORS[h % RELIC_ACCENT_COLORS.length];
}

export function RelicIcon({
  relic,
  onClick,
}: {
  relic: RelicSetDef;
  onClick: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [customUrl, setCustomUrl] = useState<string | null>(() =>
    getStoredImg(CUSTOM_RELIC_PREFIX, relic.id),
  );
  const [srcIdx, setSrcIdx] = useState(0);

  const baseUrl = import.meta.env.BASE_URL || "/";
  const nanokaRelic = getNanokaRelicIcon(relic.id);
  const candidates = [
    ...(nanokaRelic ? [nanokaRelic] : []),
    `${baseUrl}images/relics/${relic.id}.webp`,
    `${baseUrl}images/relics/${relic.id}.png`,
    `${baseUrl}images/relics/${relic.id}.jpg`,
  ];

  useEffect(() => {
    setCustomUrl(getStoredImg(CUSTOM_RELIC_PREFIX, relic.id));
    setSrcIdx(0);
  }, [relic.id]);

  useEffect(() => {
    const onChanged = (e: Event) => {
      const d = (e as CustomEvent<{ prefix: string; id: string }>).detail;
      if (!d || (d.prefix === CUSTOM_RELIC_PREFIX && d.id === relic.id)) {
        setCustomUrl(getStoredImg(CUSTOM_RELIC_PREFIX, relic.id));
      }
    };
    window.addEventListener(MEDIA_CHANGE_EVENT, onChanged);
    return () => window.removeEventListener(MEDIA_CHANGE_EVENT, onChanged);
  }, [relic.id]);

  const imgSrc = customUrl || candidates[srcIdx] || null;
  const accent = hashColor(relic.id);

  const handleImgError = () => {
    if (customUrl) {
      setCustomUrl(null);
      return;
    }
    setSrcIdx((i) => i + 1);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      setStoredImg(CUSTOM_RELIC_PREFIX, relic.id, url);
      setCustomUrl(url);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div className="group relative flex flex-col items-center">
      <button
        type="button"
        onClick={onClick}
        title={`${relic.kind === "planar" ? "オーナメント" : "遺物"}: ${relic.name}（クリックで変更）`}
        className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 bg-slate-900 shadow-md transition hover:scale-105"
        style={{
          borderColor: `${accent}88`,
          background: imgSrc
            ? undefined
            : `radial-gradient(circle at 35% 30%, ${accent}44 0%, #0f172a 80%)`,
        }}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={relic.name}
            onError={handleImgError}
            className="h-full w-full object-cover"
          />
        ) : (
          <span
            className="text-xs font-black tracking-tighter"
            style={{ color: accent }}
          >
            {relic.name.slice(0, 2)}
          </span>
        )}
      </button>

      {/* ホバー時に右下へ極小の画像登録ボタン */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          fileRef.current?.click();
        }}
        title={`画像を設定 (${relic.id}.png / .webp)`}
        className="absolute -bottom-1 -right-1 rounded-full bg-slate-950/90 p-0.5 text-sky-300 opacity-0 ring-1 ring-slate-700 transition hover:bg-sky-500 hover:text-slate-950 group-hover:opacity-100"
      >
        <ImagePlus className="h-2.5 w-2.5" />
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleUpload}
        className="hidden"
      />
    </div>
  );
}
