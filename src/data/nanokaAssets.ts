import {
  EXTRA_CHAR_NANOKA_IDS,
  EXTRA_LC_NANOKA_IDS,
  EXTRA_RELIC_NANOKA_FIGURES,
} from "./nanokaAssetsExtra";

export const CHAR_NANOKA_IDS: Record<string, string> = {
  firefly: "1310",
  fugue: "1225",
  dahlia: "1321",
  lingsha: "1222",
  the_herta: "1401",
  anaxa: "1405",
  tribbie: "1403",
  danheng_terravox: "1414",
  aglaea: "1402",
  hyacine: "1409",
  robin_summer: "1512",
  cyrene: "1415",
  mydei: "1404",
  phainon: "1408",
  cerydra: "1412",
  castorice: "1407",
  evernight: "1413",
  hysilens: "1410",
  kafka: "1005",
  black_swan: "1307",
  huohuo: "1217",
  silverwolf_999: "1506",
  yaoguang: "1502",
  aeon_aha: "1511",
  pearl: "1503",
  feiyin: "1505",
  hibana: "1501",
  aventurine_summer: "1513",
  sunday: "1313",
  sparkle: "1306",
  welt: "1004",
  blade_senji: "1507",
  fushito: "1504",
  saber: "1014",
  gilgamesh: "1509",
  archer: "1015",
  rin_tohsaka: "1508",
  himeko_departure: "1510",
  danheng_il: "1213",
  acheron: "1308",
  jing_yuan: "1204",
};

export const LC_NANOKA_IDS: Record<string, string> = {
  whereabouts_should_dreams_rest: "23025",
  long_road_leads_home: "23035",
  never_forget_her_flame: "23050",
  scent_alone_stays_true: "23032",
  into_the_unreachable_veil: "23037",
  life_should_be_cast_to_flames: "23041",
  if_time_were_a_flower: "23038",
  beyond_mountains_and_rivers: "23051",
  time_woven_into_gold: "23036",
  may_rainbows_stay_in_the_sky: "23042",
  love_is_now_eternal: "23052",
  flame_of_blood_blaze_my_path: "23039",
  thus_burns_the_dawn: "23044",
  era_engraved_in_golden_blood: "23048",
  make_farewells_more_beautiful: "23040",
  to_evernights_stars: "23049",
  why_does_the_ocean_sing: "23047",
  before_the_tutorial_mission_starts: "22000",
  reforged_remembrance: "23022",
  night_of_fright: "23017",
  welcome_to_galaxy_city: "23057",
  when_she_decides_to_see: "23054",
  when_first_aha_rings: "23065",
  colors_for_tomorrow: "23055",
  meeting_next_blooming_season: "23058",
  dazzling_world: "23053",
  in_the_name_of_the_world: "23004",
  a_grounded_ascent: "23034",
  earthly_escapade: "23021",
  new_body_forged_in_purgatory: "23059",
  end_of_a_certain_lie: "23056",
  uncrowned_coronation: "23045",
  as_i_am: "23062",
  hell_where_ideals_burn: "23046",
  quietly_flickering_small_fire: "23061",
  guiding_star_of_night: "23060",
  to_the_summer_of_splashing_waves: "23064",
  brighter_than_the_sun: "23015",
  along_the_passing_shore: "23024",
  before_dawn: "23010",
  fall_of_an_aeon: "24000",
  cruising_in_the_stellar_sea: "24001",
  eternal_calculus: "24004",
  dance_dance_dance: "21018",
  memories_curtain: "24005",
};

export const RELIC_NANOKA_FIGURES: Record<string, string> = {
  // トンネル遺物
  iron_cavalry: "71032",
  scholar: "71039",
  genius: "71007",
  poet: "71041",
  hermit: "71049",
  hero_song: "71040",
  valkyrie: "71044",
  savior: "71048",
  spd_2_2: "71021", // メッセンジャーアイコン
  captain: "71045",
  sacerdos: "71038",
  prisoner: "71025",
  eagle: "71009",
  magical_girl: "71052",
  diviner: "71053",
  troupe_actor: "71060",
  pioneer: "71028",
  master_artisan: "71057",
  grand_duke: "71024",
  navigator_shiken: "71056",
  heretic: "71061",
  // オーナメント
  kalpagni: "71035",
  talia_subspace: "71063",
  banana: "71037",
  izumo: "71031",
  bone_collection: "71042",
  lushaka: "71036",
  giant_tree: "71043",
  amphoreus: "71050",
  thousand_stars: "71055",
  fairy_paradise: "71046",
  vonwacq: "71019",
  drunken_sea: "71047",
  punklorde: "71054",
  god_joy: "71062",
  broken_keel: "71023",
  stream_heaven: "71051",
  space_lab: "71059",
  falling_star_port: "71058",
};

/** hsr.nanoka.cc/character の最新実装順（先頭＝最新） */
const CHAR_RELEASE_ORDER_NANOKA_IDS: string[] = [
  "1602", "1601", "8012", "1515", "1514", "1513", "1512", "1511", "1510",
  "1509", "1508", "1507", "1506", "1505", "8010", "1504", "1503", "1502", "1501",
  "1321", "1415", "1414", "1413", "1412", "1410", "1015", "1014", "1408", "1406",
  "1409", "1405", "1407", "1404", "1403", "1402", "1401", "8008",
  "1225", "1313", "1317", "1222", "1220", "1223", "1218", "1221", "1224", "1314",
  "1310", "1315", "1309", "8006", "1304", "1301", "1308", "1312", "1306", "1307",
  "1305", "1214", "1303", "1215", "1302", "1217", "1112", "1210", "1212", "1110",
  "1208", "1213", "1005", "1111", "1205", "1203", "1207", "1006", "1204",
  "8004", "8002", "1001", "1002", "1003", "1004", "1008", "1009", "1013",
  "1101", "1102", "1103", "1104", "1105", "1106", "1107", "1108", "1109",
  "1201", "1202", "1206", "1209", "1211",
];

const CHAR_ORDER_RANK = new Map<string, number>(
  CHAR_RELEASE_ORDER_NANOKA_IDS.map((id, idx) => [id, idx]),
);

/** キャラの実装順ランク（小さいほど新しい） */
export function getCharReleaseRank(charId: string): number {
  const nid = CHAR_NANOKA_IDS[charId] ?? EXTRA_CHAR_NANOKA_IDS[charId];
  if (!nid) return 9999;
  return CHAR_ORDER_RANK.get(nid) ?? 9999;
}

/** 光円錐の実装順キー（大きいほど新しい：23070→23000、24xxxは同世代相当に配置） */
export function getLcReleaseKey(lcId: string): number {
  const nid = LC_NANOKA_IDS[lcId] ?? EXTRA_LC_NANOKA_IDS[lcId];
  if (!nid) return 0;
  const n = Number(nid);
  // 24006(愉悦ヘルタ)〜24000(星神)、23070〜23000(★5限定/恒常)、22xxx(イベント★4)、21xxx(ガチャ★4)
  if (n >= 24000) return 23000 + (n - 24000) * 10; // ヘルタショップ光円錐を登場時期付近に配置
  return n;
}

/** 遺物・オーナメントの実装順キー（小さいほど古い、大きいほど新しい＝右下が最新） */
export function getRelicReleaseKey(relicId: string): number {
  if (relicId === "spd_2_2") return 99999; // 汎用2+2は右下末尾
  const fig = RELIC_NANOKA_FIGURES[relicId] ?? EXTRA_RELIC_NANOKA_FIGURES[relicId];
  return fig ? Number(fig) : 99998;
}

export function getNanokaCharIcon(charId: string): string | null {
  const id = CHAR_NANOKA_IDS[charId] ?? EXTRA_CHAR_NANOKA_IDS[charId];
  return id ? `https://static.nanoka.cc/assets/hsr/avatarroundicon/${id}.webp` : null;
}

export function getNanokaCharIconFallback(charId: string): string | null {
  const id = CHAR_NANOKA_IDS[charId] ?? EXTRA_CHAR_NANOKA_IDS[charId];
  return id ? `https://static.nanoka.cc/assets/hsr/avatarshopicon/${id}.webp` : null;
}

export function getNanokaLcBanner(lcId: string): string | null {
  const id = LC_NANOKA_IDS[lcId] ?? EXTRA_LC_NANOKA_IDS[lcId];
  return id ? `https://static.nanoka.cc/assets/hsr/lightconemaxfigures/${id}.webp` : null;
}

export function getNanokaLcIconFallback(lcId: string): string | null {
  const id = LC_NANOKA_IDS[lcId] ?? EXTRA_LC_NANOKA_IDS[lcId];
  return id ? `https://static.nanoka.cc/assets/hsr/lightconemediumicon/${id}.webp` : null;
}

export function getNanokaRelicIcon(relicId: string): string | null {
  const fig = RELIC_NANOKA_FIGURES[relicId] ?? EXTRA_RELIC_NANOKA_FIGURES[relicId];
  return fig ? `https://static.nanoka.cc/assets/hsr/itemfigures/${fig}.webp` : null;
}
