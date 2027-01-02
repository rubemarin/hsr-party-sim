import type { PartySlotConfig, SavedTeam } from "../types/sim";
import { getCharacterById } from "./characters";
import { getDefaultBuild } from "./defaultBuilds";

function slot(
  charId: string,
  lcId: string,
  relicId: string,
  planarId: string,
  opts?: Partial<PartySlotConfig>,
): PartySlotConfig {
  const c = getCharacterById(charId);
  const def = getDefaultBuild(charId);
  return {
    charId,
    eidolon: opts?.eidolon ?? 0,
    lcId,
    superimpose: opts?.superimpose ?? 1,
    relicId,
    planarId,
    mains: opts?.mains ?? (def?.mains ? { ...def.mains } : c ? { ...c.defaultMains } : { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" }),
    aiPolicy: opts?.aiPolicy ?? (c?.defaultAI ?? "alwaysSkill"),
    targetSpdOverride: opts?.targetSpdOverride ?? def?.targetSpd,
    ...(opts?.manualSubRolls ? { manualSubRolls: opts.manualSubRolls } : {}),
  };
}

export const PRESET_TEAMS: SavedTeam[] = [
  {
    id: "preset-firefly-superbreak",
    name: "ホタル超撃破（流離人・ダリア・霊砂）",
    category: "uraniwa2r",
    sheetRefDpa: 57132,
    asagiUrl: "https://honkai.asagi-game.com/report?key=9ecf1df5425ebcf4e88a0515689b133f9586b4ab",
    slots: [
      slot("firefly", "whereabouts_should_dreams_rest", "iron_cavalry", "kalpagni", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { be: 10, spd: 14 },
      }),
      slot("fugue", "long_road_leads_home", "iron_cavalry", "talia_subspace", {
        mains: { body: "ehr", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { be: 18, spd: 6 },
      }),
      slot("dahlia", "never_forget_her_flame", "iron_cavalry", "kalpagni", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "be" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { be: 11, spd: 13 },
      }),
      slot("lingsha", "scent_alone_stays_true", "iron_cavalry", "kalpagni", {
        mains: { body: "heal", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "spPositive",
        manualSubRolls: { be: 10, spd: 14 },
      }),
    ],
  },
  {
    id: "preset-theherta-anaxa",
    name: "マダム・ヘルタ（アナイクス・トリビー・丹恒騰荒）",
    category: "uraniwa2r",
    sheetRefDpa: 29454,
    asagiUrl: "https://honkai.asagi-game.com/report?key=0563d7eb58559b99d421c9abb4a9fa45f9bfc9b3",
    slots: [
      slot("the_herta", "into_the_unreachable_veil", "scholar", "banana", {
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { spd: 1, cr: 12, cd: 11 },
      }),
      slot("anaxa", "life_should_be_cast_to_flames", "master_artisan", "thousand_stars", {
        mains: { body: "cr", feet: "atkPct", orb: "atkPct", rope: "atkPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { spd: 10, cr: 14 },
      }),
      slot("tribbie", "if_time_were_a_flower", "poet", "bone_collection", {
        mains: { body: "cd", feet: "hpPct", orb: "hpPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { hpPct: 9, cr: 15 },
      }),
      slot("danheng_terravox", "beyond_mountains_and_rivers", "hermit", "lushaka", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { atkPct: 7, spd: 8, cr: 9 },
      }),
    ],
  },
  {
    id: "preset-aglaea-memo",
    name: "アグライア記憶（ヒアンシー・ロビン夏空・キュレネ）",
    category: "uraniwa2r",
    sheetRefDpa: 63931,
    asagiUrl: "https://honkai.asagi-game.com/report?key=197905f355e71d37e36169d42bae9bacc2710135",
    slots: [
      slot("aglaea", "time_woven_into_gold", "hero_song", "banana", {
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "err" },
        manualSubRolls: { cr: 15, cd: 9 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 20, cd: 4 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 8, hpPct: 16 },
      }),
      slot("cyrene", "love_is_now_eternal", "savior", "thousand_stars", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "hpPct" },
        manualSubRolls: { spd: 20, cd: 4 },
      }),
    ],
  },
  {
    id: "preset-mydei-memo",
    name: "モーディス（ヒアンシー・ロビン夏空・キュレネ）",
    category: "uraniwa2r",
    sheetRefDpa: 78067,
    asagiUrl: "https://honkai.asagi-game.com/report?key=f5129a4519309fdd98952395e9f29ae66a508551",
    slots: [
      slot("mydei", "flame_of_blood_blaze_my_path", "scholar", "bone_collection", {
        mains: { body: "hpPct", feet: "hpPct", orb: "elemDmg", rope: "hpPct" },
        manualSubRolls: { cr: 11, cd: 9, hpPct: 4 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 18, cd: 6 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "hpPct", orb: "hpPct", rope: "err" },
        manualSubRolls: { hpPct: 4, cd: 20 },
      }),
      slot("cyrene", "love_is_now_eternal", "savior", "thousand_stars", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "hpPct" },
        manualSubRolls: { spd: 18, cd: 6 },
      }),
    ],
  },
  {
    id: "preset-anaxa-hyper",
    name: "アナイクスハイパー（ロビン夏空・キュレネ・丹恒騰荒）",
    category: "uraniwa2r",
    sheetRefDpa: 58946,
    asagiUrl: "https://honkai.asagi-game.com/report?key=9d52a918251160e88e73a422380cf8275cae7a7f",
    slots: [
      slot("anaxa", "life_should_be_cast_to_flames", "genius", "banana", {
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { spd: 4, cr: 15, cd: 5 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "hpPct", orb: "hpPct", rope: "err" },
        manualSubRolls: { hpPct: 12, cd: 12 },
      }),
      slot("cyrene", "love_is_now_eternal", "spd_2_2", "thousand_stars", {
        mains: { body: "cr", feet: "spd", orb: "hpPct", rope: "hpPct" },
        manualSubRolls: { spd: 16, cr: 2, cd: 6 },
      }),
      slot("danheng_terravox", "beyond_mountains_and_rivers", "hermit", "lushaka", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { spd: 14, atkPct: 10 },
      }),
    ],
  },
  {
    id: "preset-phainon",
    name: "ファイノン（ケリュドラ・キュレネ・ロビン夏空）",
    category: "uraniwa2r",
    sheetRefDpa: 59138,
    slots: [
      slot("phainon", "thus_burns_the_dawn", "captain", "fairy_paradise", {
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        aiPolicy: "phainonCyrene0R",
        manualSubRolls: { cr: 10, cd: 14 },
      }),
      slot("cerydra", "era_engraved_in_golden_blood", "sacerdos", "vonwacq", {
        mains: { body: "atkPct", feet: "atkPct", orb: "atkPct", rope: "err" },
        manualSubRolls: { atkPct: 12, cd: 12 },
      }),
      slot("cyrene", "love_is_now_eternal", "savior", "vonwacq", {
        mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "hpPct" },
        manualSubRolls: { spd: 12, cr: 6, cd: 6 },
      }),
      slot("robin_summer", "lc_23063", "savior", "vonwacq", {
        mains: { body: "hpPct", feet: "hpPct", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 16, hpPct: 8 },
      }),
    ],
  },
  {
    id: "preset-castorice",
    name: "キャストリス記憶（ヒアンシー・長夜月・キュレネ）",
    category: "uraniwa2r",
    sheetRefDpa: 107557,
    asagiUrl: "https://honkai.asagi-game.com/report?key=013a2833d9122732972c6454180fbf7b5f4100d9",
    slots: [
      slot("castorice", "make_farewells_more_beautiful", "poet", "bone_collection", {
        mains: { body: "cd", feet: "hpPct", orb: "hpPct", rope: "hpPct" },
        manualSubRolls: { cr: 13, cd: 9, hpPct: 2 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        aiPolicy: "alwaysSkill",
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 20, cd: 4 },
      }),
      slot("evernight", "to_evernights_stars", "savior", "bone_collection", {
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "hpPct" },
        manualSubRolls: { cr: 4, cd: 20 },
      }),
      slot("cyrene", "love_is_now_eternal", "savior", "amphoreus", {
        mains: { body: "cd", feet: "spd", orb: "elemDmg", rope: "hpPct" },
        manualSubRolls: { spd: 20, cr: 4 },
      }),
    ],
  },
  {
    id: "preset-evernight-main",
    name: "長夜月メイン（ヒアンシー・ロビン夏空・キュレネ）",
    category: "uraniwa2r",
    sheetRefDpa: 128970,
    asagiUrl: "https://honkai.asagi-game.com/report?key=e93c63148b98793f3e81b56bef7816c47edc6b14",
    slots: [
      slot("evernight", "to_evernights_stars", "savior", "bone_collection", {
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 6, cr: 9, cd: 9 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        aiPolicy: "alwaysSkill",
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 19, cd: 5 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { hpPct: 4, cd: 20 },
      }),
      slot("cyrene", "love_is_now_eternal", "savior", "bone_collection", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "hpPct" },
        manualSubRolls: { spd: 20, hpPct: 4 },
      }),
    ],
  },
  {
    id: "preset-dot-hysilens",
    name: "セイレンス持続DoT（カフカ・ブラックスワン・フォフォ）",
    category: "uraniwa2r",
    sheetRefDpa: 60867,
    asagiUrl: "https://honkai.asagi-game.com/report?key=5079e141c30ee9f6fcb9e8364bfdf354e262119c",
    slots: [
      slot("hysilens", "why_does_the_ocean_sing", "prisoner", "drunken_sea", {
        mains: { body: "ehr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { atkPct: 16, ehr: 8 },
      }),
      slot("kafka", "before_the_tutorial_mission_starts", "eagle", "lushaka", {
        superimpose: 5,
        mains: { body: "ehr", feet: "spd", orb: "elemDmg", rope: "err" },
        manualSubRolls: { spd: 16, atkPct: 8 },
      }),
      slot("black_swan", "reforged_remembrance", "prisoner", "drunken_sea", {
        aiPolicy: "alwaysBasic",
        mains: { body: "ehr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { spd: 5, atkPct: 14, ehr: 5 },
      }),
      slot("huohuo", "night_of_fright", "valkyrie", "lushaka", {
        aiPolicy: "buffMaintain",
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 14, hpPct: 10 },
      }),
    ],
  },
  {
    id: "preset-sw999-elation",
    name: "銀狼Lv.999 愉悦（爻光・星神アッハ・パール）",
    category: "uraniwa2r",
    sheetRefDpa: 163766,
    asagiUrl: "https://honkai.asagi-game.com/report?key=c28357ad48140ef403c9ac61a130bf1206b009ba",
    slots: [
      slot("silverwolf_999", "welcome_to_galaxy_city", "magical_girl", "punklorde", {
        aiPolicy: "alwaysBasic",
      }),
      slot("yaoguang", "when_she_decides_to_see", "diviner", "thousand_stars"),
      slot("aeon_aha", "when_first_aha_rings", "troupe_actor", "god_joy"),
      slot("pearl", "colors_for_tomorrow", "valkyrie", "broken_keel"),
    ],
  },
  {
    id: "preset-feiyin-elation",
    name: "緋英 愉悦（爻光・星神アッハ・パール）",
    category: "uraniwa2r",
    sheetRefDpa: 185975,
    asagiUrl: "https://honkai.asagi-game.com/report?key=ff52393f81baa0281aec22aee9c0a43571b3aa13",
    slots: [
      slot("feiyin", "meeting_next_blooming_season", "magical_girl", "punklorde"),
      slot("yaoguang", "when_she_decides_to_see", "diviner", "thousand_stars"),
      slot("aeon_aha", "when_first_aha_rings", "troupe_actor", "god_joy"),
      slot("pearl", "colors_for_tomorrow", "troupe_actor", "broken_keel"),
    ],
  },
  {
    id: "preset-hibana-elation",
    name: "火花 愉悦（爻光・星神アッハ・パール）",
    category: "uraniwa2r",
    sheetRefDpa: 138714,
    asagiUrl: "https://honkai.asagi-game.com/report?key=4365f9e1effe300d93394ec4c9253493d0a4f465",
    slots: [
      slot("hibana", "dazzling_world", "magical_girl", "stream_heaven"),
      slot("yaoguang", "when_she_decides_to_see", "diviner", "thousand_stars"),
      slot("aeon_aha", "when_first_aha_rings", "troupe_actor", "god_joy"),
      slot("pearl", "colors_for_tomorrow", "troupe_actor", "broken_keel"),
    ],
  },
  {
    id: "preset-welt-hyper",
    name: "6凸ヴェルト（サンデー・花火・丹恒騰荒）",
    category: "uraniwa2r",
    sheetRefDpa: 71151,
    asagiUrl: "https://honkai.asagi-game.com/report?key=683bd36b0a990022b01274568b915bf82965fcb1",
    slots: [
      slot("welt", "in_the_name_of_the_world", "pioneer", "banana", {
        eidolon: 6,
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cr: 6, cd: 18 },
      }),
      slot("sunday", "a_grounded_ascent", "sacerdos", "lushaka", {
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cd: 9, spd: 15 },
      }),
      slot("sparkle", "earthly_escapade", "sacerdos", "lushaka", {
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cd: 11, spd: 13 },
      }),
      slot("danheng_terravox", "beyond_mountains_and_rivers", "hermit", "lushaka", {
        mains: { body: "atkPct", feet: "atkPct", orb: "atkPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { atkPct: 12, spd: 6, cr: 6 },
      }),
    ],
  },
  {
    id: "preset-blade-fushito",
    name: "千治・刃＆不死途（ロビン夏空・ヒアンシー）",
    category: "uraniwa2r",
    sheetRefDpa: 129026,
    asagiUrl: "https://honkai.asagi-game.com/report?key=c5e80150f84bb578722aa654a9e5d97e1aebf98a",
    slots: [
      slot("blade_senji", "new_body_forged_in_purgatory", "master_artisan", "bone_collection"),
      slot("fushito", "end_of_a_certain_lie", "grand_duke", "thousand_stars"),
      slot("robin_summer", "lc_23063", "savior", "amphoreus"),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        aiPolicy: "buffMaintain",
      }),
    ],
  },
  {
    id: "preset-saber-gilgamesh",
    name: "セイバー＆ギルガメッシュ（ロビン夏空・ヒアンシー）",
    category: "uraniwa2r",
    sheetRefDpa: 90560,
    asagiUrl: "https://honkai.asagi-game.com/report?key=eb5ac04caf84b7171bac8b25ea6c861a3656be5f",
    slots: [
      slot("saber", "uncrowned_coronation", "scholar", "space_lab", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { spd: 11, cr: 6, cd: 7 },
      }),
      slot("gilgamesh", "as_i_am", "scholar", "space_lab", {
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { cr: 10, cd: 14 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "hpPct", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 13, hpPct: 11 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 18, cd: 6 },
      }),
    ],
  },
  {
    id: "preset-archer-rin",
    name: "アーチャー＆遠坂凛（花火・丹恒騰荒）",
    category: "uraniwa2r",
    sheetRefDpa: 85884,
    asagiUrl: "https://honkai.asagi-game.com/report?key=3de729bbd1cc7efa10722b9fb9cc0c85312d8952",
    slots: [
      slot("archer", "hell_where_ideals_burn", "genius", "stream_heaven", {
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { cr: 8, cd: 16 },
      }),
      slot("rin_tohsaka", "quietly_flickering_small_fire", "genius", "thousand_stars", {
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { spd: 7, cr: 10, cd: 7 },
      }),
      slot("sparkle", "earthly_escapade", "sacerdos", "lushaka", {
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 16, cd: 8 },
      }),
      slot("danheng_terravox", "beyond_mountains_and_rivers", "hermit", "lushaka", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { spd: 11, atkPct: 13 },
      }),
    ],
  },
  {
    id: "preset-himeko-departure",
    name: "姫子・旅立ち（花火・サンデー・丹恒騰荒）",
    category: "uraniwa2r",
    sheetRefDpa: 121554,
    asagiUrl: "https://honkai.asagi-game.com/report?key=6d6da45698e152b1e1bb5024aa513876c3a3c34e",
    slots: [
      slot("himeko_departure", "guiding_star_of_night", "navigator_shiken", "falling_star_port", {
        targetSpdOverride: 98,
        mains: { body: "cd", feet: "atkPct", orb: "atkPct", rope: "atkPct" },
      }),
      slot("sparkle", "earthly_escapade", "sacerdos", "lushaka", {
        targetSpdOverride: 162,
      }),
      slot("sunday", "a_grounded_ascent", "sacerdos", "lushaka", {
        targetSpdOverride: 161.3,
      }),
      slot("danheng_terravox", "beyond_mountains_and_rivers", "hermit", "lushaka", {
        mains: { body: "atkPct", feet: "atkPct", orb: "atkPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { atkPct: 12, cr: 11, spd: 1 },
      }),
    ],
  },
  {
    id: "preset-aventurine-summer",
    name: "アベンチュリン夏（不死途・千治刃・ヒアンシー）",
    category: "uraniwa2r",
    sheetRefDpa: 113440,
    asagiUrl: "https://honkai.asagi-game.com/report?key=e1d15895cc8fd65817450b53f4875de867ebecca",
    slots: [
      slot("aventurine_summer", "to_the_summer_of_splashing_waves", "magical_girl", "punklorde", {
        mains: { body: "cr", feet: "spd", orb: "atkPct", rope: "err" },
        manualSubRolls: { spd: 3, cr: 7, cd: 14 },
      }),
      slot("fushito", "end_of_a_certain_lie", "grand_duke", "thousand_stars", {
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { cr: 13, cd: 11 },
      }),
      slot("blade_senji", "new_body_forged_in_purgatory", "master_artisan", "bone_collection", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "hpPct" },
        manualSubRolls: { spd: 13, cr: 8, hpPct: 3 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        aiPolicy: "buffMaintain",
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 5, cd: 19 },
      }),
    ],
  },
  {
    id: "preset-aventurine-summer-elation",
    name: "アベンチュリン夏 愉悦（爻光・星神アッハ・パール）",
    category: "uraniwa2r",
    sheetRefDpa: 182714,
    asagiUrl: "https://honkai.asagi-game.com/report?key=039ea13f1322f00d0b60839d9d7ba099aa421dbc",
    slots: [
      slot("aventurine_summer", "to_the_summer_of_splashing_waves", "magical_girl", "punklorde", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "err" },
        manualSubRolls: { spd: 3, cr: 7, cd: 14 },
      }),
      slot("yaoguang", "when_she_decides_to_see", "diviner", "thousand_stars"),
      slot("aeon_aha", "when_first_aha_rings", "troupe_actor", "god_joy"),
      slot("pearl", "colors_for_tomorrow", "troupe_actor", "broken_keel"),
    ],
  },
  {
    id: "preset-dhil",
    name: "丹恒・飲月（サンデー・花火・丹恒騰荒）",
    category: "uraniwa2r",
    sheetRefDpa: 104010,
    asagiUrl: "https://honkai.asagi-game.com/report?key=a1b25025977db54a01bc1cf25207a7ca46192ea5",
    slots: [
      slot("danheng_il", "brighter_than_the_sun", "heretic", "stream_heaven", {
        targetSpdOverride: 106.6,
        mains: { body: "cd", feet: "atkPct", orb: "atkPct", rope: "atkPct" },
      }),
      slot("sunday", "a_grounded_ascent", "sacerdos", "lushaka", {
        targetSpdOverride: 161.3,
      }),
      slot("sparkle", "earthly_escapade", "sacerdos", "lushaka", {
        targetSpdOverride: 162,
      }),
      slot("danheng_terravox", "beyond_mountains_and_rivers", "hermit", "lushaka", {
        mains: { body: "atkPct", feet: "atkPct", orb: "atkPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { atkPct: 12, cr: 10, cd: 1, spd: 1 },
      }),
    ],
  },
  {
    id: "preset-acheron-e2",
    name: "黄泉2凸（千治刃・ロビン夏空・ヒアンシー）",
    category: "uraniwa2r",
    sheetRefDpa: 142420,
    asagiUrl: "https://honkai.asagi-game.com/report?key=3354b5ec9bc78c409ddfeda3914631b7519e7b3a",
    slots: [
      slot("acheron", "along_the_passing_shore", "eagle", "izumo", {
        eidolon: 2,
        mains: { body: "cr", feet: "atkPct", orb: "elemDmg", rope: "atkPct" },
        manualSubRolls: { spd: 1, cr: 9, cd: 14 },
      }),
      slot("blade_senji", "new_body_forged_in_purgatory", "master_artisan", "bone_collection", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "hpPct" },
        manualSubRolls: { spd: 3, cr: 8, cd: 4, hpPct: 9 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "hpPct", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 20, hpPct: 4 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        manualSubRolls: { spd: 11, cd: 13 },
      }),
    ],
  },
  {
    id: "preset-jingyuan",
    name: "景元（サンデー・ロビン夏空・丹恒騰荒）",
    category: "uraniwa2r",
    sheetRefDpa: 51185,
    asagiUrl: "https://honkai.asagi-game.com/report?key=ecf3bca0b44c35c1a9e5c28dafd63f62872effc5",
    slots: [
      slot("jing_yuan", "before_dawn", "grand_duke", "banana", {
        mains: { body: "cr", feet: "atkPct", orb: "atkPct", rope: "atkPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cr: 5, cd: 19 },
      }),
      slot("sunday", "a_grounded_ascent", "sacerdos", "lushaka", {
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { spd: 9, cd: 15 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "hpPct", orb: "hpPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { spd: 7, hpPct: 12, cd: 5 },
      }),
      slot("danheng_terravox", "beyond_mountains_and_rivers", "hermit", "lushaka", {
        mains: { body: "atkPct", feet: "atkPct", orb: "atkPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { atkPct: 12, cr: 10, cd: 2 },
      }),
    ],
  },
  {
    id: "preset-feixiao-fushito",
    name: "飛霄（不死途・ロビン夏空・丹恒騰荒）",
    category: "uraniwa2r",
    sheetRefDpa: 86418,
    slots: [
      slot("feixiao", "lc_23031", "relic_120", "planar_315", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cr: 8, cd: 16 },
      }),
      slot("fushito", "end_of_a_certain_lie", "grand_duke", "thousand_stars", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cr: 13, cd: 11 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { hpPct: 15, spd: 9 },
      }),
      slot("danheng_terravox", "beyond_mountains_and_rivers", "hermit", "lushaka", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "spPositive",
        manualSubRolls: { cr: 20, cd: 4 },
      }),
    ],
  },
  {
    id: "preset-rappa-superbreak",
    name: "乱破超撃破（流離人・ダリア・霊砂）",
    category: "uraniwa2r",
    sheetRefDpa: 43180,
    slots: [
      slot("rappa", "lc_23033", "iron_cavalry", "kalpagni", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { be: 20, spd: 2, atkPct: 2 },
      }),
      slot("fugue", "long_road_leads_home", "iron_cavalry", "talia_subspace", {
        mains: { body: "ehr", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { be: 18, spd: 6 },
      }),
      slot("dahlia", "never_forget_her_flame", "iron_cavalry", "kalpagni", {
        mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { be: 11, spd: 13 },
      }),
      slot("lingsha", "scent_alone_stays_true", "iron_cavalry", "kalpagni", {
        mains: { body: "heal", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "spPositive",
        manualSubRolls: { be: 10, spd: 14 },
      }),
    ],
  },
  {
    id: "preset-boothill-superbreak",
    name: "ブートヒル超撃破（流離人・ダリア・霊砂）",
    category: "uraniwa2r",
    sheetRefDpa: 33115,
    slots: [
      slot("boothill", "lc_23027", "iron_cavalry", "talia_subspace", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "err" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { be: 20, atkPct: 2, cr: 2 },
      }),
      slot("fugue", "long_road_leads_home", "iron_cavalry", "talia_subspace", {
        mains: { body: "ehr", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { be: 18, spd: 6 },
      }),
      slot("dahlia", "never_forget_her_flame", "iron_cavalry", "kalpagni", {
        mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { be: 16, spd: 8 },
      }),
      slot("lingsha", "scent_alone_stays_true", "iron_cavalry", "kalpagni", {
        mains: { body: "heal", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { be: 16, spd: 8 },
      }),
    ],
  },
  {
    id: "preset-blade-sunday",
    name: "刃（サンデー・ロビン夏空・ヒアンシー）",
    category: "uraniwa2r",
    sheetRefDpa: 31242,
    slots: [
      slot("blade", "lc_23009", "relic_113", "bone_collection", {
        mains: { body: "cd", feet: "spd", orb: "elemDmg", rope: "hpPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { hpPct: 7, cr: 8, cd: 4, spd: 5 },
      }),
      slot("sunday", "a_grounded_ascent", "sacerdos", "broken_keel", {
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { hpPct: 1, cd: 20, spd: 3 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "cd", feet: "hpPct", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { cr: 5, cd: 11, spd: 8 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cd: 15, spd: 9 },
      }),
    ],
  },
  {
    id: "preset-jingliu-sunday",
    name: "鏡流（サンデー・ロビン夏空・ヒアンシー）",
    category: "uraniwa2r",
    sheetRefDpa: 35296,
    slots: [
      slot("jingliu", "lc_23014", "scholar", "bone_collection", {
        mains: { body: "hpPct", feet: "spd", orb: "elemDmg", rope: "hpPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { hpPct: 16, cr: 4, cd: 2, spd: 2 },
      }),
      slot("sunday", "a_grounded_ascent", "sacerdos", "broken_keel", {
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { hpPct: 1, cd: 20, spd: 3 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "cd", feet: "hpPct", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { cr: 5, cd: 11, spd: 8 },
      }),
      slot("hyacine", "may_rainbows_stay_in_the_sky", "valkyrie", "giant_tree", {
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "spPositive",
        manualSubRolls: { cd: 15, spd: 9 },
      }),
    ],
  },
  {
    id: "preset-ellen-astra",
    name: "エレン（アストラ・ロビン夏空・フォフォ）",
    category: "uraniwa2r",
    sheetRefDpa: 156504,
    slots: [
      slot("ellen", "lc_23066", "heretic", "banana", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "atkPct" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cr: 13, cd: 5, spd: 6 },
      }),
      slot("astra_yao", "lc_23067", "heretic", "lushaka", {
        mains: { body: "cd", feet: "atkPct", orb: "atkPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { cr: 13, cd: 11 },
      }),
      slot("robin_summer", "lc_23063", "savior", "amphoreus", {
        mains: { body: "hpPct", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { hpPct: 15, spd: 9 },
      }),
      slot("huohuo", "night_of_fright", "valkyrie", "vonwacq", {
        mains: { body: "heal", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "spPositive",
        manualSubRolls: { cr: 8, spd: 16 },
      }),
    ],
  },
  {
    id: "preset-firefly-phosphor",
    name: "燐光ホタル逆撃破（終焉開拓者・ダリア・霊砂）",
    category: "uraniwa2r",
    slots: [
      slot("firefly_phosphor", "lc_23068", "relic_136", "kalpagni", {
        mains: { body: "cd", feet: "spd", orb: "elemDmg", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cr: 7, cd: 8, spd: 9 },
      }),
      slot("trailblazer_finality", "lc_23070", "relic_135", "lushaka", {
        eidolon: 6,
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { cr: 19, cd: 3, spd: 2 },
      }),
      slot("dahlia", "never_forget_her_flame", "iron_cavalry", "kalpagni", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { be: 16, spd: 8 },
      }),
      slot("lingsha", "scent_alone_stays_true", "iron_cavalry", "kalpagni", {
        mains: { body: "heal", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "spPositive",
        manualSubRolls: { be: 10, spd: 14 },
      }),
    ],
  },
  {
    id: "preset-rappa-reverse-break",
    name: "乱破逆撃破（終焉開拓者・帰忘の流離人・霊砂）",
    category: "uraniwa2r",
    slots: [
      slot("rappa", "lc_23033", "relic_136", "talia_subspace", {
        mains: { body: "cd", feet: "spd", orb: "atkPct", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cr: 4, cd: 20 },
      }),
      slot("trailblazer_finality", "lc_23070", "relic_135", "lushaka", {
        eidolon: 6,
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { cr: 20, cd: 2, spd: 2 },
      }),
      slot("fugue", "long_road_leads_home", "iron_cavalry", "talia_subspace", {
        mains: { body: "ehr", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "buffMaintain",
        manualSubRolls: { be: 18, spd: 6 },
      }),
      slot("lingsha", "scent_alone_stays_true", "relic_136", "kalpagni", {
        mains: { body: "cr", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "spPositive",
        manualSubRolls: { be: 9, spd: 14, cd: 1 },
      }),
    ],
  },
  {
    id: "preset-boothill-reverse-break",
    name: "ブートヒル逆撃破（終焉開拓者・ダリア・霊砂）",
    category: "uraniwa2r",
    slots: [
      slot("boothill", "lc_23027", "relic_136", "talia_subspace", {
        mains: { body: "cr", feet: "spd", orb: "elemDmg", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { cd: 18, spd: 6 },
      }),
      slot("trailblazer_finality", "lc_23070", "relic_135", "lushaka", {
        eidolon: 6,
        mains: { body: "cd", feet: "spd", orb: "hpPct", rope: "err" },
        aiPolicy: "alwaysBasic",
        manualSubRolls: { cr: 20, cd: 2, spd: 2 },
      }),
      slot("dahlia", "never_forget_her_flame", "iron_cavalry", "kalpagni", {
        mains: { body: "atkPct", feet: "spd", orb: "atkPct", rope: "be" },
        aiPolicy: "alwaysSkill",
        manualSubRolls: { be: 16, spd: 8 },
      }),
      slot("lingsha", "scent_alone_stays_true", "relic_136", "kalpagni", {
        mains: { body: "cr", feet: "spd", orb: "atkPct", rope: "err" },
        aiPolicy: "spPositive",
        manualSubRolls: { spd: 14, cd: 10 },
      }),
    ],
  },
];
