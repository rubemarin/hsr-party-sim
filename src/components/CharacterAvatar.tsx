import { ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getNanokaCharIcon, getNanokaCharIconFallback } from "../data/nanokaAssets";
import { ELEMENT_COLORS, ELEMENT_LABELS, PATH_LABELS } from "../engine/constants";
import type { CharacterDef } from "../types/sim";

const CUSTOM_IMG_PREFIX = "hsr-party-sim:char-img:";
const IMG_CHANGE_EVENT = "hsr-char-img-changed";

function getCustomImage(charId: string): string | null {
  try {
    return localStorage.getItem(`${CUSTOM_IMG_PREFIX}${charId}`);
  } catch {
    return null;
  }
}

function setCustomImage(charId: string, dataUrl: string | null) {
  try {
    if (dataUrl) {
      localStorage.setItem(`${CUSTOM_IMG_PREFIX}${charId}`, dataUrl);
    } else {
      localStorage.removeItem(`${CUSTOM_IMG_PREFIX}${charId}`);
    }
    window.dispatchEvent(new CustomEvent(IMG_CHANGE_EVENT, { detail: { charId } }));
  } catch {
    /* quota exceeded etc. */
  }
}

interface Props {
  char: CharacterDef;
  variant?: "portrait" | "md" | "sm";
  slotLabel?: string;
  eidolon?: number;
  allowUpload?: boolean;
}

export function CharacterAvatar({
  char,
  variant = "md",
  slotLabel,
  eidolon,
  allowUpload = false,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [customUrl, setCustomUrl] = useState<string | null>(() => getCustomImage(char.id));
  const [srcIdx, setSrcIdx] = useState(0);

  const baseUrl = import.meta.env.BASE_URL || "/";
  const nanokaUrl = getNanokaCharIcon(char.id);
  const nanokaFallback = getNanokaCharIconFallback(char.id);
  const candidates = [
    ...(nanokaUrl ? [nanokaUrl] : []),
    ...(nanokaFallback ? [nanokaFallback] : []),
    `${baseUrl}images/characters/${char.id}.webp`,
    `${baseUrl}images/characters/${char.id}.png`,
    `${baseUrl}images/characters/${char.id}.jpg`,
  ];

  useEffect(() => {
    setCustomUrl(getCustomImage(char.id));
    setSrcIdx(0);
  }, [char.id]);

  useEffect(() => {
    const onChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ charId: string }>).detail;
      if (!detail || detail.charId === char.id) {
        setCustomUrl(getCustomImage(char.id));
      }
    };
    window.addEventListener(IMG_CHANGE_EVENT, onChanged);
    return () => window.removeEventListener(IMG_CHANGE_EVENT, onChanged);
  }, [char.id]);

  const imgSrc = customUrl || candidates[srcIdx] || null;
  const elemColor = ELEMENT_COLORS[char.element];

  const handleImgError = () => {
    if (customUrl) {
      setCustomUrl(null);
      return;
    }
    setSrcIdx((i) => i + 1);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setCustomImage(char.id, dataUrl);
      setCustomUrl(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  if (variant === "sm") {
    return (
      <div
        title={char.name}
        className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-slate-900 text-[10px] font-bold text-white"
        style={{
          borderColor: `${elemColor}88`,
          background: imgSrc
            ? undefined
            : `linear-gradient(135deg, ${elemColor}44 0%, #0f172a 100%)`,
        }}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={char.name}
            onError={handleImgError}
            className="h-full w-full scale-110 object-cover object-center"
          />
        ) : (
          <span>{char.name.slice(0, 1)}</span>
        )}
      </div>
    );
  }

  if (variant === "md") {
    return (
      <div
        className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-slate-900 text-xs font-black text-white shadow-inner"
        style={{
          borderColor: `${elemColor}88`,
          background: imgSrc
            ? undefined
            : `linear-gradient(135deg, ${elemColor}44 0%, #0f172a 100%)`,
        }}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={char.name}
            onError={handleImgError}
            className="h-full w-full scale-110 object-cover object-center"
          />
        ) : (
          <span style={{ color: elemColor }}>{char.name.slice(0, 2)}</span>
        )}
      </div>
    );
  }

  // variant === "portrait" (Asagi風のキャラポートレート枠)
  return (
    <div
      className="group relative h-32 w-full overflow-hidden rounded-lg border border-slate-800 bg-slate-900"
      style={{
        background: `radial-gradient(circle at 75% 25%, ${elemColor}33 0%, #0b1220 70%)`,
      }}
    >
      {imgSrc ? (
        <img
          src={imgSrc}
          alt={char.name}
          onError={handleImgError}
          className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full border text-lg font-black shadow-md"
            style={{
              borderColor: `${elemColor}77`,
              backgroundColor: `${elemColor}1f`,
              color: elemColor,
            }}
          >
            {char.name.slice(0, 2)}
          </div>
          <span className="text-[10px] text-slate-400">
            {allowUpload ? "クリックで画像設定 / public/images/characters/" : "NO IMAGE"}
          </span>
        </div>
      )}

      {/* 下部グラデーションオーバーレイ */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/95 via-slate-950/50 to-transparent" />

      {/* 左上: スロットラベル */}
      {slotLabel && (
        <span className="absolute left-2 top-2 rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 backdrop-blur-sm">
          {slotLabel}
        </span>
      )}

      {/* 右上: 属性 & 運命バッジ */}
      <div className="absolute right-2 top-2 flex items-center gap-1 text-[10px] font-bold">
        <span
          className="rounded px-1.5 py-0.5 backdrop-blur-sm"
          style={{ backgroundColor: `${elemColor}33`, color: elemColor }}
        >
          {ELEMENT_LABELS[char.element]}
        </span>
        <span className="rounded bg-slate-950/80 px-1.5 py-0.5 text-slate-200 backdrop-blur-sm">
          {PATH_LABELS[char.path]}
        </span>
      </div>

      {/* 左下: キャラ名 & 凸数 */}
      <div className="absolute bottom-1.5 left-2 right-10 flex items-baseline gap-1.5">
        <span className="truncate text-xs font-black text-white drop-shadow">
          {char.name}
        </span>
        {typeof eidolon === "number" && (
          <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[10px] font-bold text-amber-300">
            E{eidolon}
          </span>
        )}
      </div>

      {/* 右下: 画像アップロード / クリアボタン */}
      {allowUpload && (
        <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
          {customUrl && (
            <button
              type="button"
              onClick={() => setCustomImage(char.id, null)}
              title="設定した画像を解除"
              className="rounded-md bg-slate-950/85 p-1 text-slate-300 opacity-0 transition hover:bg-rose-900 hover:text-white group-hover:opacity-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={`キャラ画像を選択 (${char.id}.png / .webp)`}
            className="rounded-md bg-slate-950/85 p-1 text-sky-300 transition hover:bg-sky-500 hover:text-slate-950"
          >
            <ImagePlus className="h-3.5 w-3.5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      )}
    </div>
  );
}
