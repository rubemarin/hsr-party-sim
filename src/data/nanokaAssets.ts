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
