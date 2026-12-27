import type { RelicMains } from "../types/sim";
import { EXTRA_CHAR_DEFAULT_BUILDS } from "./defaultBuildsExtra";

export interface CharDefaultBuild {
  lcId: string;
  superimpose?: number;
  relicId: string;
  planarId: string;
  /** スプレッドシート「裏庭2R」基準の目標速度 */
  targetSpd: number;
  mains?: RelicMains;
}

/**
 * 全41キャラの推奨装備（モチーフ光円錐・遺物・オーナメント）と
 * スプレッドシート「裏庭2R」実測ベースの目標速度・メインステ定義。
 * キャラクター変更時（Asagi準拠）に自動でこれらが適用されます。
 */
export const CHAR_DEFAULT_BUILDS: Record<string, CharDefaultBuild> = {
  // ===== 超撃破 =====
  firefly: {
    lcId: "whereabouts_should_dreams_rest",
    relicId: "iron_cavalry",
    planarId: "kalpagni",
    targetSpd: 165.5, // Asagi Sim準拠
    mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "be" },
  },
  fugue: {
    lcId: "long_road_leads_home",
    relicId: "iron_cavalry",
    planarId: "talia_subspace",
    targetSpd: 160.9, // Asagi Sim準拠
    mains: { body: "ehr", feet: "spd", orb: "hpPct", rope: "err" },
  },
  dahlia: {
    lcId: "never_forget_her_flame",
    relicId: "iron_cavalry",
    planarId: "kalpagni",
    targetSpd: 159.4, // Asagi Sim準拠
    mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "be" },
  },
  lingsha: {
    lcId: "scent_alone_stays_true",
    relicId: "iron_cavalry",
    planarId: "kalpagni",
    targetSpd: 161.1, // Asagi Sim準拠
    mains: { body: "heal", feet: "spd", orb: "atkPct", rope: "err" },
  },

  // ===== 知恵・オンパロス =====
  the_herta: {
    lcId: "into_the_unreachable_veil",
    relicId: "scholar",
    planarId: "banana",
    targetSpd: 108.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
  },
  anaxa: {
    lcId: "life_should_be_cast_to_flames",
    relicId: "genius",
    planarId: "izumo",
    targetSpd: 135.8, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  tribbie: {
    lcId: "if_time_were_a_flower",
    relicId: "poet",
    planarId: "bone_collection",
    targetSpd: 88.3, // Asagi Sim準拠
    mains: { body: "cr", feet: "hpPct", orb: "hpPct", rope: "err" },
  },
  danheng_terravox: {
    lcId: "beyond_mountains_and_rivers",
    relicId: "hermit",
    planarId: "lushaka",
    targetSpd: 145.0, // Asagi Sim準拠
    mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "err" },
  },

  // ===== 記憶・壊滅 =====
  aglaea: {
    lcId: "time_woven_into_gold",
    relicId: "hero_song",
    planarId: "banana",
    targetSpd: 162.0, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "err" },
  },
  hyacine: {
    lcId: "may_rainbows_stay_in_the_sky",
    relicId: "valkyrie",
    planarId: "giant_tree",
    targetSpd: 205.0, // Asagi Sim準拠
    mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
  },
  robin_summer: {
    lcId: "lc_23067",
    relicId: "savior",
    planarId: "amphoreus",
    targetSpd: 161.6, // Asagi Sim準拠
    mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "err" },
  },
  cyrene: {
    lcId: "love_is_now_eternal",
    relicId: "savior",
    planarId: "thousand_stars",
    targetSpd: 180.8, // Asagi Sim準拠
    mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "hpPct" },
  },
  mydei: {
    lcId: "flame_of_blood_blaze_my_path",
    relicId: "scholar",
    planarId: "bone_collection",
    targetSpd: 100.0, // Asagi Sim準拠
    mains: { body: "cd", feet: "hpPct", orb: "hpPct", rope: "hpPct" },
  },
  phainon: {
    lcId: "thus_burns_the_dawn",
    relicId: "captain",
    planarId: "fairy_paradise",
    targetSpd: 106.0,
    mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
  },
  cerydra: {
    lcId: "era_engraved_in_golden_blood",
    relicId: "sacerdos",
    planarId: "vonwacq",
    targetSpd: 139.1,
    mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "err" },
  },
  castorice: {
    lcId: "make_farewells_more_beautiful",
    relicId: "poet",
    planarId: "bone_collection",
    targetSpd: 87.4, // Asagi Sim準拠
    mains: { body: "cd", feet: "hpPct", orb: "hpPct", rope: "hpPct" },
  },
  evernight: {
    lcId: "to_evernights_stars",
    relicId: "savior",
    planarId: "bone_collection",
    targetSpd: 128.6, // Asagi Sim準拠
    mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "hpPct" },
  },

  // ===== 持続 DoT =====
  hysilens: {
    lcId: "why_does_the_ocean_sing",
    relicId: "prisoner",
    planarId: "drunken_sea",
    targetSpd: 136.7, // Asagi Sim準拠
    mains: { body: "ehr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
  },
  kafka: {
    lcId: "before_the_tutorial_mission_starts",
    superimpose: 5,
    relicId: "eagle",
    planarId: "lushaka",
    targetSpd: 152.6, // Asagi Sim準拠
    mains: { body: "atkPct", feet: "spd", orb: "elemDmg", rope: "err" },
  },
  black_swan: {
    lcId: "reforged_remembrance",
    relicId: "prisoner",
    planarId: "drunken_sea",
    targetSpd: 129.6, // Asagi Sim準拠
    mains: { body: "ehr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  huohuo: {
    lcId: "night_of_fright",
    relicId: "valkyrie",
    planarId: "lushaka",
    targetSpd: 161.5, // Asagi Sim準拠
    mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
  },

  // ===== 愉悦 =====
  silverwolf_999: {
    lcId: "welcome_to_galaxy_city",
    relicId: "magical_girl",
    planarId: "punklorde",
    targetSpd: 200.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  yaoguang: {
    lcId: "when_she_decides_to_see",
    relicId: "diviner",
    planarId: "thousand_stars",
    targetSpd: 200.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "atkPct", rope: "err" },
  },
  aeon_aha: {
    lcId: "when_first_aha_rings",
    relicId: "troupe_actor",
    planarId: "god_joy",
    targetSpd: 151.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  pearl: {
    lcId: "colors_for_tomorrow",
    relicId: "valkyrie",
    planarId: "broken_keel",
    targetSpd: 160.6, // Asagi Sim準拠
    mains: { body: "heal", feet: "spd", orb: "defPct", rope: "err" },
  },
  feiyin: {
    lcId: "meeting_next_blooming_season",
    relicId: "magical_girl",
    planarId: "punklorde",
    targetSpd: 109.0, // Asagi Sim準拠
    mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "err" },
  },
  hibana: {
    lcId: "dazzling_world",
    relicId: "magical_girl",
    planarId: "stream_heaven",
    targetSpd: 136.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  aventurine_summer: {
    lcId: "to_the_summer_of_splashing_waves",
    relicId: "magical_girl",
    planarId: "punklorde",
    targetSpd: 168.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "err" },
  },

  // ===== 調和・その他アタッカー =====
  sunday: {
    lcId: "a_grounded_ascent",
    relicId: "sacerdos",
    planarId: "lushaka",
    targetSpd: 133.7, // Asagi Sim準拠（-1速度調整）
    mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
  },
  sparkle: {
    lcId: "earthly_escapade",
    relicId: "sacerdos",
    planarId: "lushaka",
    targetSpd: 162.0, // Asagi Sim準拠
    mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
  },
  welt: {
    lcId: "in_the_name_of_the_world",
    relicId: "pioneer",
    planarId: "banana",
    targetSpd: 154.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  blade_senji: {
    lcId: "new_body_forged_in_purgatory",
    relicId: "master_artisan",
    planarId: "bone_collection",
    targetSpd: 141.2, // Asagi Sim準拠
    mains: { body: "cd", feet: "spd", orb: "elemDmg", rope: "hpPct" },
  },
  fushito: {
    lcId: "end_of_a_certain_lie",
    relicId: "grand_duke",
    planarId: "thousand_stars",
    targetSpd: 140.2, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  saber: {
    lcId: "uncrowned_coronation",
    relicId: "scholar",
    planarId: "space_lab",
    targetSpd: 139.8, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  gilgamesh: {
    lcId: "as_i_am",
    relicId: "scholar",
    planarId: "space_lab",
    targetSpd: 103.9, // Asagi Sim準拠
    mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
  },
  archer: {
    lcId: "hell_where_ideals_burn",
    relicId: "genius",
    planarId: "stream_heaven",
    targetSpd: 105.0, // Asagi Sim準拠
    mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
  },
  rin_tohsaka: {
    lcId: "quietly_flickering_small_fire",
    relicId: "genius",
    planarId: "thousand_stars",
    targetSpd: 138.5, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  himeko_departure: {
    lcId: "guiding_star_of_night",
    relicId: "navigator_shiken",
    planarId: "falling_star_port",
    targetSpd: 134.5, // Asagi Sim準拠
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
  danheng_il: {
    lcId: "brighter_than_the_sun",
    relicId: "heretic",
    planarId: "stream_heaven",
    targetSpd: 106.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
  },
  acheron: {
    lcId: "along_the_passing_shore",
    relicId: "eagle",
    planarId: "izumo",
    targetSpd: 105.6, // Asagi Sim準拠
    mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
  },
  jing_yuan: {
    lcId: "before_dawn",
    relicId: "grand_duke",
    planarId: "banana",
    targetSpd: 135.5, // Asagi Sim準拠（サンデー133.7の+1速度調整）
    mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
  },
};

export function getDefaultBuild(charId: string): CharDefaultBuild | undefined {
  return CHAR_DEFAULT_BUILDS[charId] ?? EXTRA_CHAR_DEFAULT_BUILDS[charId];
}
