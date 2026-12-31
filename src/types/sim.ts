export type ElementType =
  | "physical"
  | "fire"
  | "ice"
  | "lightning"
  | "wind"
  | "quantum"
  | "imaginary";

export type PathType =
  | "destruction"
  | "hunt"
  | "erudition"
  | "harmony"
  | "nihility"
  | "preservation"
  | "abundance"
  | "remembrance"
  | "elation"
  | "finality";

export type BodyMainStat = "cr" | "cd" | "atkPct" | "hpPct" | "defPct" | "ehr" | "heal";
export type FeetMainStat = "spd" | "atkPct" | "hpPct" | "defPct";
export type OrbMainStat = "elemDmg" | "atkPct" | "hpPct" | "defPct";
export type RopeMainStat = "err" | "be" | "atkPct" | "hpPct" | "defPct";

export interface RelicMains {
  body: BodyMainStat;
  feet: FeetMainStat;
  orb: OrbMainStat;
  rope: RopeMainStat;
}

export type SubStatKey =
  | "hpFlat"
  | "atkFlat"
  | "defFlat"
  | "hpPct"
  | "atkPct"
  | "defPct"
  | "spd"
  | "cr"
  | "cd"
  | "ehr"
  | "res"
  | "be";

export type DamageCategory =
  | "basic"
  | "enhancedBasic"
  | "skill"
  | "enhancedSkill"
  | "ultimate"
  | "fua"
  | "dot"
  | "break"
  | "superBreak"
  | "additional"
  | "memo"
  | "elation"
  | "technique"
  | "trueDmg";

export type ScaleStat = "atk" | "hp" | "def" | "break" | "elation" | "reverseBreak";

export type BuildArchetype =
  | "critAtk"
  | "critHp"
  | "critDef"
  | "superBreak"
  | "dot"
  | "elationAtk"
  | "elationDef"
  | "supportSpd"
  | "supportHp"
  | "supportAtk";

export type ActionAIPolicy =
  | "alwaysSkill"
  | "spPositive"
  | "alwaysBasic"
  | "buffMaintain"
  | "phainonCyrene0R";

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
  maxEp: number;
}

export interface StatMods {
  hpPct?: number;
  hpFlat?: number;
  atkPct?: number;
  atkFlat?: number;
  defPct?: number;
  defFlat?: number;
  spdFlat?: number;
  spdPct?: number;
  cr?: number;
  cd?: number;
  be?: number; // 撃破特攻 %
  ehr?: number; // 効果命中 %
  effRes?: number; // 効果抵抗 %
  err?: number; // EP回復効率 % (基礎100%に加算)
  healBonus?: number; // 治癒量 %
  dmgBonus?: number; // 全与ダメ %
  breakDmgBonus?: number; // 撃破・超撃破専用与ダメUP %（ダリア餅等、通常与ダメ枠とは別）
  categoryDmgBonus?: Partial<Record<DamageCategory, number>>;
  breakEff?: number; // 弱点撃破効率 %
  superBreakMult?: number; // 超撃破転換率 %
  defIgnore?: number; // 防御無視/防御ダウン %
  resPen?: number; // 属性耐性貫通/ダウン %
  vuln?: number; // 被ダメUP %
  breakVuln?: number; // 被弱点撃破ダメUP %
  retroVuln?: number; // 被遡時ダメUP %
  baseRetroDmg?: number; // 基礎遡時ダメ %
  baseRevBreakDmg?: number; // 基礎逆撃破ダメ %
  retroDmg?: number; // 遡時ダメUP %
  revBreakDmg?: number; // 逆撃破ダメUP %
  finalAmp?: number; // 終階増幅 / 逆撃破増幅 %
  revBreakToughMultBonus?: number; // 逆撃破(靭性破壊)倍率アップ %
  trueDmgMult?: number; // 確定ダメージ追加倍率 %
  elationPower?: number; // 愉悦度 %
  elationSuperBoost?: number; // 上笑 % (愉悦ダメージ専用独立乗算枠)
  elationCoeff?: number; // 愉悦係数加算
}

export interface DynamicBuffDef {
  id: string;
  label: string;
  target: "self" | "carry" | "team" | "enemy";
  durationTurns: number;
  mods: StatMods;
  maxStacks?: number;
}

export interface CharacterSkillSpec {
  label: string;
  category: DamageCategory;
  scaleStat: ScaleStat;
  multiplier: number; // 1.0 = 100% (単体基準倍率)
  blastRatio?: number; // 拡散時の隣接倍率比 (例: 0.5)
  aoe?: boolean; // 全体攻撃か
  bounceHits?: number; // バウンス回数
  toughness: number; // 削靭値 (通常10, スキル20, 必殺30等)
  epGain: number; // 基礎EP獲得
  spDelta: number; // SP収支 (+1, -1, 0, -2, -3 等)
  hits?: number;
  extraDmgPct?: number;
  extraCr?: number;
  extraCd?: number;
  extraDefIgnore?: number;
  extraResPen?: number;
  extraVuln?: number;
  superBreakBonus?: number; // スキル固有の超撃破転換率 (%)
  actionAdvanceSelf?: number; // 自身の行動順引き上げ (0〜100%)
  actionAdvanceTarget?: number; // 味方(メインアタッカー)の行動順引き上げ (0〜100%)
  actionAdvanceParty?: number; // 味方全体の行動順引き上げ (0〜100%)
  energyToTarget?: number; // 味方へのEP配布
  energyToParty?: number; // 味方全体へのEP配布
  spToParty?: number; // 必殺等でSP回復
  triggersDotDetonate?: number; // 持続ダメージ起爆率 (例: 0.75)
  triggersElationTime?: boolean; // アッハタイム発動
  appliesBuffs?: DynamicBuffDef[]; // この行動で付与される動的バフ/デバフ
}

export interface CharacterDef {
  id: string;
  name: string;
  element: ElementType;
  path: PathType;
  rarity: 4 | 5;
  releaseOrder: number; // 新しいキャラほど大きい数値
  archetype: BuildArchetype;
  base: BaseStats;
  /** ステータス画面（戦闘前）に常時加算される軌跡速度ボーナス */
  traceSpd?: number;
  targetSpd?: number; // サブステ自動最適化時の目標速度（戦闘中基準）
  defaultMains: RelicMains;
  defaultAI: ActionAIPolicy;
  /** トレース・パッシブの常時自己ステ */
  selfMods: StatMods;
  /** パーティ全体またはメインアタッカーへの常時/高稼働バフ・敵デバフ */
  teamBuffs?: StatMods;
  /** メインアタッカー（スロット0）限定バフ（サンデー/花火/ケリュドラ等） */
  carryBuffs?: StatMods;
  /** 凸効果（E1〜E6の累積追加ステ・倍率補正） */
  eidolons?: {
    e1?: { self?: StatMods; team?: StatMods; carry?: StatMods; dmgMult?: number; note: string };
    e2?: { self?: StatMods; team?: StatMods; carry?: StatMods; dmgMult?: number; note: string };
    e4?: { self?: StatMods; team?: StatMods; carry?: StatMods; dmgMult?: number; note: string };
    e6?: { self?: StatMods; team?: StatMods; carry?: StatMods; dmgMult?: number; note: string };
  };
  /** 基本行動定義 */
  technique?: CharacterSkillSpec;
  basic: CharacterSkillSpec;
  enhancedBasic?: CharacterSkillSpec;
  skill: CharacterSkillSpec;
  enhancedSkill?: CharacterSkillSpec;
  ultimate: CharacterSkillSpec;
  /** 追加攻撃 / 召喚物 / 精霊スキル / 付加ダメのトリガー定義 */
  fua?: {
    spec: CharacterSkillSpec;
    trigger:
      | "onOwnTurn"
      | "onAllyAction"
      | "onAllyUltimate"
      | "onEnemyHit"
      | "periodicAv"
      | "everyNActions";
    everyN?: number; // N回ごとに発動
    periodicAv?: number; // 固定AVごと（神君・龍霊・精霊等）
    maxPerCycle?: number;
  };
  /** 付加ダメージ（味方攻撃ごとに追加発生：トリビー・ロビン・ヒアンシー餅・爻光等） */
  additionalPerAllyAction?: CharacterSkillSpec;
  /** 持続ダメージ（敵ターン開始時に発生） */
  dotSpec?: {
    label: string;
    multiplier: number; // ATK倍率
    stacks?: number;
    defIgnore?: number;
  };
  /** 愉悦・アッハタイム固有スペック */
  elationSpec?: {
    baseElationPower: number;
    elationCoeff: number;
    laughAvg: number;
    ahaTimeMultiplier: number;
  };
  /** 必殺技後に強化スキル/強化通常を何回撃てるか */
  enhancedChargesOnUlt?: number;
  /** 戦闘開始時EP率（デフォルト0.5） */
  startEpRatio?: number;
  /** 特殊EP制（黄泉/キャストリス/ファイノン等：行動回数で必殺貯まる） */
  specialUltStacks?: number;
  /** 味方行動で特殊スタックが貯まるか */
  gainStackOnAllyAction?: number;
  /** 戦闘開始時（秘技・開幕）に付与される動的バフ/デバフ */
  onStartBuffs?: DynamicBuffDef[];
  /** キャラ解説メモ */
  notes?: string;
}

export interface LightConeDef {
  id: string;
  name: string;
  path: PathType;
  rarity: 4 | 5;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  /** S1基準の自己効果 */
  selfMods: StatMods;
  /** S1基準のパーティバフ・敵デバフ */
  teamBuffs?: StatMods;
  /** 重畳ランク(S1→S5)で何倍になるか（デフォルト: S5で1.67倍相当の線形補間） */
  superimposeScale?: number;
  /** 行動時EP回復など */
  epOnAction?: number;
  epOnStart?: number;
  spOnUlt?: number;
  actionAdvancePartyOnUlt?: number; // 必殺発動時、味方全体の行動順引き上げ (%)
  notes?: string;
}

export interface RelicSetDef {
  id: string;
  name: string;
  kind: "cavern" | "planar";
  selfMods: StatMods;
  teamBuffs?: StatMods;
  /** 必殺技使用時の行動順引き上げ（鷹4セット: 25%） */
  actionAdvanceOnUlt?: number;
  /** 戦闘開始時の行動順引き上げ（ウェンワーク: 40%） */
  actionAdvanceOnStart?: number;
  /** スロット0へのATKバフ（ルサカ: 12%） */
  firstSlotAtkPct?: number;
  notes?: string;
}

export interface PartySlotConfig {
  charId: string;
  eidolon: number; // 0〜6
  /** 奇縁星魂（黄泉 / 丹恒・飲月 / 景元：未指定時はデフォルトON） */
  kienSeikon?: boolean;
  lcId: string;
  superimpose: number; // 1〜5
  relicId: string;
  planarId: string;
  mains: RelicMains;
  aiPolicy: ActionAIPolicy;
  /** スキル発動優先度（0〜100、大きいほど優先。未指定時は自動計算） */
  skillPriority?: number;
  targetSpdOverride?: number; // 0または未指定なら自動
  /** 手動で指定した自由サブステロール数（未指定時は自動最適化） */
  manualSubRolls?: Partial<Record<SubStatKey, number>>;
}

export interface SimSettings {
  totalAv: number; // デフォルト 250 (裏庭2R)
  enemyCount: number; // 1〜5 (デフォルト 1)
  enemyLevel: number; // デフォルト 90
  enemySpd: number; // デフォルト 160
  enemyBaseRes: number; // デフォルト 0 (弱点一致想定) / 20 (非弱点)
  enemyToughness: number; // デフォルト 160 (Asagi Sim 90(Base) ボス靱性準拠)
  fixedRollsPerStat: number; // デフォルト 2 (固定2×11)
  freeRolls: number; // デフォルト 26
  autoOptimizeMains: boolean;
  autoOptimizeSpeed: boolean; // デフォルト true（行動回数境界ギリギリへ自動最適化）
  startSp: number; // デフォルト 3
  maxSp: number; // デフォルト 5
}

export interface TimelineEvent {
  av: number;
  round: number; // 0R (0-150), 1R (150-250), 2R (250-350)...
  actorSlot: number; // 0-3, -1 = 敵, -2 = アッハタイム
  actorName: string;
  actionLabel: string;
  category: DamageCategory | "enemy" | "buff";
  damage: number;
  spAfter: number;
  epAfter: number;
  enemyBroken: boolean;
  activeBuffCount?: number;
}

export interface ComputedCharStats {
  hp: number;
  atk: number;
  def: number;
  spd: number; // 戦闘中速度（バフ込み）
  preCombatSpd: number; // 戦闘前速度（ステータス画面表示）
  cr: number;
  cd: number;
  dmgBonus: number;
  be: number;
  ehr: number;
  err: number;
  breakEff: number;
  superBreakMult: number;
  elationPower: number;
  subRolls: Partial<Record<SubStatKey, number>>;
  resolvedMains: RelicMains;
}

export interface CharActionCounts {
  normal: number;
  skill: number;
  ultimate: number;
  fua: number;
  spGenerated: number;
  spConsumed: number;
  spNet: number;
}

export interface CharSimSummary {
  slotIndex: number;
  charId: string;
  charName: string;
  element: ElementType;
  totalDamage: number;
  dpa: number;
  sharePct: number;
  actionCount: number;
  ultCount: number;
  actionCounts: CharActionCounts;
  roundDamages: Record<number, number>;
  breakdown: Partial<Record<DamageCategory, number>>;
  stats: ComputedCharStats;
}

export interface SimResult {
  totalDamage: number;
  totalAv: number;
  partyDpa: number;
  charSummaries: CharSimSummary[];
  timeline: TimelineEvent[];
  spGenerated: number;
  spConsumed: number;
  breakCount: number;
  warnings: string[];
}

export interface SavedTeam {
  id: string;
  name: string;
  category?: "uraniwa2r" | "custom";
  sheetRefDpa?: number; // スプレッドシート記載の参考DPA
  asagiUrl?: string;
  updatedAt?: string;
  slots: PartySlotConfig[];
  notes?: string;
}
