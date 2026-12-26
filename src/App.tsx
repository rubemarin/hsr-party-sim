import {
  BarChart3,
  Calculator,
  Database,
  Layers,
  Save,
  Settings,
  Sparkles,
  Swords,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AvTimeline } from "./components/AvTimeline";
import {
  EidolonComparePanel,
  LightConeComparePanel,
  TeamComparePanel,
  TeamDatabasePanel,
} from "./components/ComparePanels";
import { DamageDashboard } from "./components/DamageDashboard";
import { PartySetup } from "./components/PartySetup";
import { SettingsModal } from "./components/SettingsModal";
import { getCharacterById } from "./data/characters";
import { getLightConeById } from "./data/lightCones";
import { PRESET_TEAMS } from "./data/presets";
import { getRelicById } from "./data/relics";
import { optimizePartySpeeds } from "./engine/optimizer";
import { runSimulation } from "./engine/simulator";
import type { PartySlotConfig, SavedTeam, SimSettings } from "./types/sim";

type ViewTab = "calc" | "lc" | "eidolon" | "compare" | "database";

const STORAGE_TEAMS_KEY = "hsr-party-sim:saved-teams:v1";
const STORAGE_SETTINGS_KEY = "hsr-party-sim:settings:v1";

const DEFAULT_SETTINGS: SimSettings = {
  totalAv: 250, // 裏庭2R (0R=150AV + 1R=100AV)
  enemyCount: 3, // 裏庭標準3体想定（設定から1〜5体に変更可）
  enemyLevel: 90,
  enemySpd: 160,
  enemyBaseRes: 0,
  enemyToughness: 300,
  fixedRollsPerStat: 2, // 固定2×11
  freeRolls: 26, // 自由26
  autoOptimizeMains: true,
  autoOptimizeSpeed: true, // デフォルトで速度ブレークポイント自動最適化ON
  startSp: 3,
  maxSp: 5,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>("calc");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [settings, setSettings] = useState<SimSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          autoOptimizeSpeed:
            typeof parsed.autoOptimizeSpeed === "boolean"
              ? parsed.autoOptimizeSpeed
              : true,
        };
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_SETTINGS;
  });

  const [savedTeams, setSavedTeams] = useState<SavedTeam[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_TEAMS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      /* ignore */
    }
    return [];
  });

  const [activePresetId, setActivePresetId] = useState<string | null>(PRESET_TEAMS[0].id);
  const [teamName, setTeamName] = useState(PRESET_TEAMS[0].name);
  const [slots, setSlots] = useState<PartySlotConfig[]>(PRESET_TEAMS[0].slots);
  const [saveToast, setSaveToast] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TEAMS_KEY, JSON.stringify(savedTeams));
    } catch {
      /* ignore */
    }
  }, [savedTeams]);

  const effectiveSlots = useMemo(() => {
    if (!settings.autoOptimizeSpeed) return slots;
    return optimizePartySpeeds({
      slots,
      settings,
      getChar: getCharacterById,
      getLc: getLightConeById,
      getRelic: getRelicById,
      respectManual: true,
    }).slots;
  }, [slots, settings]);

  const result = useMemo(
    () =>
      runSimulation({
        slots: effectiveSlots,
        settings,
        getChar: getCharacterById,
        getLc: getLightConeById,
        getRelic: getRelicById,
      }),
    [effectiveSlots, settings],
  );

  const allTeams = useMemo(
    () => [...savedTeams, ...PRESET_TEAMS],
    [savedTeams],
  );

  const activePreset = useMemo(
    () => PRESET_TEAMS.find((t) => t.id === activePresetId),
    [activePresetId],
  );

  const handleChangeSlot = (index: number, next: PartySlotConfig) => {
    setSlots((prev) => prev.map((s, i) => (i === index ? next : s)));
  };

  const handleLoadTeam = (team: SavedTeam) => {
    setTeamName(team.name);
    setSlots(team.slots.map((s) => ({ ...s, mains: { ...s.mains } })));
    setActivePresetId(team.category === "uraniwa2r" ? team.id : null);
    setActiveTab("calc");
  };

  const handleSaveTeam = () => {
    const name = teamName.trim() || "無題の編成";
    const newTeam: SavedTeam = {
      id: `team-${Date.now()}`,
      name,
      category: "custom",
      updatedAt: new Date().toISOString().slice(0, 10),
      slots: slots.map((s) => ({ ...s, mains: { ...s.mains } })),
    };
    setSavedTeams((prev) => [newTeam, ...prev]);
    setSaveToast("保存しました！");
    setTimeout(() => setSaveToast(""), 2000);
  };

  const tabs: { id: ViewTab; label: string; icon: React.ReactNode }[] = [
    { id: "calc", label: "計算画面", icon: <Calculator className="h-4 w-4" /> },
    { id: "lc", label: "光円錐比較", icon: <Swords className="h-4 w-4" /> },
    { id: "eidolon", label: "凸比較", icon: <Sparkles className="h-4 w-4" /> },
    { id: "compare", label: "編成比較", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "database", label: "編成DB", icon: <Database className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      {/* ヘッダー */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-sky-500 text-slate-950 shadow-lg">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tight text-white sm:text-base">
                崩壊：スターレイル パーティDPAシミュレーター
              </h1>
              <p className="hidden text-[10px] text-slate-400 sm:block">
                AV自動シミュレーション・裏庭2R(250AV)・超撃破/記憶/DoT/愉悦・最適サブステ自動配分
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  activeTab === t.id
                    ? "bg-sky-500 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="ml-1 flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              title="計算設定"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">{settings.totalAv}AV</span>
            </button>
          </nav>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5">
        {activeTab === "calc" && (
          <>
            {/* プリセット読込 & 編成保存バー */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <select
                aria-label="裏庭2Rプリセット編成"
                value=""
                onChange={(e) => {
                  const found = allTeams.find((t) => t.id === e.target.value);
                  if (found) handleLoadTeam(found);
                }}
                className="max-w-xs rounded-lg border border-sky-700/70 bg-slate-950 px-2.5 py-1.5 text-xs text-sky-100 focus:border-sky-400 focus:outline-none sm:max-w-sm"
              >
                <option value="" disabled>
                  裏庭2R プリセット ({PRESET_TEAMS.length}編成) を選択...
                </option>
                {PRESET_TEAMS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.sheetRefDpa ? ` [参考DPA: ${t.sheetRefDpa.toLocaleString()}]` : ""}
                  </option>
                ))}
              </select>

              <select
                aria-label="保存済み編成"
                value=""
                disabled={savedTeams.length === 0}
                onChange={(e) => {
                  const found = allTeams.find((t) => t.id === e.target.value);
                  if (found) handleLoadTeam(found);
                }}
                className="max-w-xs rounded-lg border border-amber-700/70 bg-slate-950 px-2.5 py-1.5 text-xs text-amber-100 focus:border-amber-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:max-w-sm"
              >
                <option value="" disabled>
                  {savedTeams.length > 0
                    ? `保存済み編成 (${savedTeams.length}件) を選択...`
                    : "保存済み編成 (0件)"}
                </option>
                {savedTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="編成名を入力..."
                className="min-w-52 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />

              <button
                type="button"
                onClick={handleSaveTeam}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <Save className="h-3.5 w-3.5" />
                編成を保存
              </button>

              {saveToast && (
                <span className="text-xs font-semibold text-emerald-400">{saveToast}</span>
              )}
            </div>

            <PartySetup
              slots={slots}
              charSummaries={result.charSummaries}
              fixedRollsPerStat={settings.fixedRollsPerStat}
              freeRolls={settings.freeRolls}
              onChangeSlot={handleChangeSlot}
              autoOptimizeSpeed={settings.autoOptimizeSpeed}
              onToggleAutoOptimizeSpeed={(next) => {
                setSettings((prev) => ({ ...prev, autoOptimizeSpeed: next }));
                if (next) {
                  // ONにした瞬間に手動の目標速度・手動サブステを解除し、4人全員を即座に自動最適化へ
                  setSlots((prev) =>
                    prev.map((s) => ({
                      ...s,
                      targetSpdOverride: undefined,
                      manualSubRolls: undefined,
                    })),
                  );
                }
              }}
              autoOptimizeMains={settings.autoOptimizeMains}
              resolvedMainsList={result.charSummaries.map((c) => c.stats.resolvedMains)}
              onToggleAutoOptimizeMains={(next) =>
                setSettings((prev) => ({ ...prev, autoOptimizeMains: next }))
              }
            />

            <DamageDashboard
              result={result}
              settings={settings}
              teamName={teamName}
              sheetRefDpa={activePreset?.sheetRefDpa}
              asagiUrl={activePreset?.asagiUrl}
            />

            <AvTimeline result={result} />
          </>
        )}

        {activeTab === "lc" && (
          <LightConeComparePanel slots={effectiveSlots} settings={settings} />
        )}

        {activeTab === "eidolon" && (
          <EidolonComparePanel slots={effectiveSlots} settings={settings} />
        )}

        {activeTab === "compare" && (
          <TeamComparePanel
            teams={allTeams}
            settings={settings}
            onLoadTeam={handleLoadTeam}
          />
        )}

        {activeTab === "database" && (
          <TeamDatabasePanel
            savedTeams={savedTeams}
            presetTeams={PRESET_TEAMS}
            onLoadTeam={handleLoadTeam}
            onDeleteTeam={(id) =>
              setSavedTeams((prev) => prev.filter((t) => t.id !== id))
            }
            onImportTeams={(imported) =>
              setSavedTeams((prev) => [...imported, ...prev])
            }
          />
        )}
      </main>

      <footer className="mt-10 border-t border-slate-900 py-6 text-center text-[11px] text-slate-500">
        HSR Party DPA Simulator (Local & GitHub Pages Build)
      </footer>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
