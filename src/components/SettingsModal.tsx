import { X } from "lucide-react";
import type { SimSettings } from "../types/sim";

interface Props {
  open: boolean;
  settings: SimSettings;
  onChange: (next: SimSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ open, settings, onChange, onClose }: Props) {
  if (!open) return null;

  const set = <K extends keyof SimSettings>(key: K, value: SimSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-base font-bold text-white">計算条件設定（裏庭・サブステ基準）</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* 総AVプリセット */}
          <div>
            <label className="mb-1 block font-semibold text-slate-300">
              シミュレーション総AV（裏庭2R = 250AV）
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {[
                { label: "0R (150AV)", av: 150 },
                { label: "裏庭2R (250AV)", av: 250 },
                { label: "3R (350AV)", av: 350 },
                { label: "5R (550AV)", av: 550 },
              ].map((p) => (
                <button
                  key={p.av}
                  type="button"
                  onClick={() => set("totalAv", p.av)}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    settings.totalAv === p.av
                      ? "bg-sky-500 text-slate-950"
                      : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <input
              type="number"
              min={50}
              max={1000}
              value={settings.totalAv}
              onChange={(e) => set("totalAv", Math.max(50, Number(e.target.value) || 250))}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
            />
          </div>

          {/* 敵条件 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">敵の数 (1〜5体)</label>
              <select
                value={settings.enemyCount}
                onChange={(e) => set("enemyCount", Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}体 {n === 1 ? "(単体想定)" : n === 3 ? "(拡散想定)" : n === 5 ? "(虚構/全体想定)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">敵レベル</label>
              <input
                type="number"
                min={60}
                max={100}
                value={settings.enemyLevel}
                onChange={(e) => set("enemyLevel", Number(e.target.value) || 90)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">敵速度</label>
              <input
                type="number"
                min={60}
                max={260}
                value={settings.enemySpd}
                onChange={(e) => set("enemySpd", Number(e.target.value) || 160)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                敵基礎耐性 (%)
              </label>
              <select
                value={settings.enemyBaseRes}
                onChange={(e) => set("enemyBaseRes", Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              >
                <option value={0}>0%（弱点一致）</option>
                <option value={20}>20%（通常・非弱点）</option>
                <option value={40}>40%（高耐性）</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">敵靭性値</label>
              <input
                type="number"
                min={60}
                max={720}
                step={30}
                value={settings.enemyToughness}
                onChange={(e) => set("enemyToughness", Number(e.target.value) || 300)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">初期SP</label>
              <input
                type="number"
                min={0}
                max={7}
                value={settings.startSp}
                onChange={(e) => set("startSp", Number(e.target.value) || 3)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
            </div>
          </div>

          {/* サブステ基準 */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-800 pt-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                固定ロール数 (×11種)
              </label>
              <input
                type="number"
                min={0}
                max={4}
                value={settings.fixedRollsPerStat}
                onChange={(e) => set("fixedRollsPerStat", Math.max(0, Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                自由ロール数（基準: 24 / 上限: min(20, 24 - 被り×4)）
              </label>
              <input
                type="number"
                min={0}
                max={45}
                value={settings.freeRolls}
                onChange={(e) => set("freeRolls", Math.max(0, Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
