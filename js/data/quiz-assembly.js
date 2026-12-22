// ╔══════════════════════════════════════════════════════════════════╗
// ║  QUIZ-ASSEMBLY.JS — Combines every QUIZ_* file into QUIZ_DATA       ║
// ║                                                                    ║
// ║  This file must be loaded LAST among all quiz-*.js files (see the  ║
// ║  <script> order / build-bundle.js FILE_ORDER) — it simply lists    ║
// ║  the QUIZ_* variables that every quiz-*.js file has already        ║
// ║  defined.                                                          ║
// ║                                                                    ║
// ║  Each quiz-*.js file is FULLY INDEPENDENT: it defines its own      ║
// ║  uniquely-named constant and never touches any shared object.      ║
// ║  This file is the ONLY place that maps a topic id -> its quiz.     ║
// ║                                                                    ║
// ║  To add a new topic's quiz:                                        ║
// ║   1. Create quiz-<topicid>.js next to that topic's content file,   ║
// ║      defining `const QUIZ_<varname> = { title, questions: [...] }` ║
// ║   2. Add one line below: "<topic-id>": QUIZ_<varname>,             ║
// ║   3. Add the new file's path to build-bundle.js's FILE_ORDER       ║
// ║      (before this file, since this file references it)             ║
// ╚══════════════════════════════════════════════════════════════════╝
const QUIZ_DATA = {
  "geo6-ch1": QUIZ_geo6_ch1,
  "geo6-ch2": QUIZ_geo6_ch2,
  "geo6-ch3": QUIZ_geo6_ch3,
  "geo6-ch4": QUIZ_geo6_ch4,
  "geo6-ch5": QUIZ_geo6_ch5,
  "geo6-ch6": QUIZ_geo6_ch6,

  "geo7-ch1": QUIZ_geo7_ch1,
  "geo7-ch2": QUIZ_geo7_ch2,
  "geo7-ch3": QUIZ_geo7_ch3,
  "geo7-ch4": QUIZ_geo7_ch4,
  "geo7-ch5": QUIZ_geo7_ch5,
  "geo7-ch6": QUIZ_geo7_ch6,
  "geo7-ch7": QUIZ_geo7_ch7,

  "ch1-regulating1773": QUIZ_ch1_regulating1773,
  "ch1-amending1781": QUIZ_ch1_amending1781,
  "ch1-pitts1784": QUIZ_ch1_pitts1784,
  "ch1-act1786": QUIZ_ch1_act1786,
  "ch1-charter1793": QUIZ_ch1_charter1793,
  "ch1-charter1813": QUIZ_ch1_charter1813,
  "ch1-charter1833": QUIZ_ch1_charter1833,
  "ch1-charter1853": QUIZ_ch1_charter1853,
  "ch1-govact1858": QUIZ_ch1_govact1858,
  "ch1-ica1861": QUIZ_ch1_ica1861,
  "ch1-ica1892": QUIZ_ch1_ica1892,
  "ch1-ica1909": QUIZ_ch1_ica1909,
  "ch1-govact1919": QUIZ_ch1_govact1919,
  "ch1-simon": QUIZ_ch1_simon,
  "ch1-communalaward": QUIZ_ch1_communalaward,
  "ch1-govact1935": QUIZ_ch1_govact1935,
  "ch1-indep1947": QUIZ_ch1_indep1947,

  "ch2-ca-demand": QUIZ_ca_demand,
  "ch2-ca-composition": QUIZ_ca_composition,
  "ch2-ca-working": QUIZ_ca_working,
  "ch2-obj-resolution": QUIZ_obj_resolution,
  "ch2-changes-independence-act": QUIZ_changes_independence_act,
  "ch2-committees-major": QUIZ_major_committees,
  "ch2-committees-minor": QUIZ_minor_committees,
  "ch2-committees-drafting": QUIZ_drafting_committees,
  "ch2-criticism": QUIZ_criticism,
  "ch2-important-facts": QUIZ_important_facts,
  "ch2-enactment": QUIZ_enactment,
  "ch2-enforcement": QUIZ_enforcement,
  "ch2-congress-experts": QUIZ_congress_experts,

  "ch3-meaning": QUIZ_meaning,
  "ch3-functions": QUIZ_functions,
  "ch3-qualities": QUIZ_qualities,
  "ch3-classification": QUIZ_classification,
  "ch3-constitutionalism": QUIZ_constitutionalism,

  "ch4-framework": QUIZ_ch4_framework,
  "ch4-government": QUIZ_ch4_government,
  "ch4-rights": QUIZ_ch4_rights,
  "ch4-democracy": QUIZ_ch4_democracy,
  "ch4-criticism": QUIZ_ch4_criticism,

  "ch5-text": QUIZ_ch5_text,
  "ch5-keywords": QUIZ_ch5_keywords,
  "ch5-significance": QUIZ_ch5_significance,
  "ch5-partOfTheConstitution": QUIZ_ch5_partOfTheConstitution,
  "ch5-amendability": QUIZ_ch5_amendability,

  "ch6-union": QUIZ_ch6_union,
  "ch6-reorganise": QUIZ_ch6_reorganise,
  "ch6-bangladesh": QUIZ_ch6_bangladesh,
  "ch6-evolution": QUIZ_ch6_evolution,
  "ch6-newstates": QUIZ_ch6_newstates,
  "ch6-table64": QUIZ_ch6_table64,

  "ch7-meaning": QUIZ_ch7_meaning,
  "ch7-single": QUIZ_ch7_single,
  "ch7-commence": QUIZ_ch7_commence,
  "ch7-articles911": QUIZ_ch7_articles911,
  "ch7-actoverview": QUIZ_ch7_actoverview,
  "ch7-birth": QUIZ_ch7_birth,
  "ch7-descent": QUIZ_ch7_descent,
  "ch7-registration": QUIZ_ch7_registration,
  "ch7-naturalisation": QUIZ_ch7_naturalisation,
  "ch7-incorporation": QUIZ_ch7_incorporation,
  "ch7-caa": QUIZ_ch7_caa,
  "ch7-loss": QUIZ_ch7_loss,
  "ch7-ocibg": QUIZ_ch7_ocibg,
  "ch7-ocirights": QUIZ_ch7_ocirights,
  "ch7-table71": QUIZ_ch7_table71,

  "ch8-intro": QUIZ_ch8_intro,
  "ch8-features1": QUIZ_ch8_features1,
  "ch8-features2": QUIZ_ch8_features2,
  "ch8-table81": QUIZ_ch8_table81,
  "ch8-table82": QUIZ_ch8_table82,
  "ch8-art12": QUIZ_ch8_art12,
  "ch8-art13": QUIZ_ch8_art13,
  "ch8-art13cases": QUIZ_ch8_art13cases,
  "ch8-art14": QUIZ_ch8_art14,
  "ch8-art14rule": QUIZ_ch8_art14rule,
  "ch8-art14exc": QUIZ_ch8_art14exc,
  "ch8-art15": QUIZ_ch8_art15,
  "ch8-table83": QUIZ_ch8_table83,
  "ch8-res15sc": QUIZ_ch8_res15sc,
  "ch8-res15obc": QUIZ_ch8_res15obc,
  "ch8-creamy": QUIZ_ch8_creamy,
  "ch8-res15ews": QUIZ_ch8_res15ews,
  "ch8-art16": QUIZ_ch8_art16,
  "ch8-table84": QUIZ_ch8_table84,
  "ch8-mandal": QUIZ_ch8_mandal,
  "ch8-art16res": QUIZ_ch8_art16res,
  "ch8-art16prom": QUIZ_ch8_art16prom,
  "ch8-art16ews": QUIZ_ch8_art16ews,

  "news-budget-2025": QUIZ_news_budget_2025,
  "news-budget-2026": QUIZ_news_budget_2026,
  "news-budget-static": QUIZ_news_budget_static,
  "news-budget-priority-groups": QUIZ_news_budget_priority_groups,

  "news-2026-07-26-rice-methane": QUIZ_news_rice_methane,
  "news-2026-07-26-ondevice-ai": QUIZ_news_ondevice_ai,

  "news-2026-07-24-rti-corruption": QUIZ_news_rti_corruption,
  "news-2026-07-24-right-to-protest": QUIZ_news_right_to_protest,
  "news-2026-07-24-education-collapse": QUIZ_news_education_collapse,
  "news-2026-08-04-births-deaths": QUIZ_news_births_deaths,

  // <--  Newspaper  -->

  "news-2026-08-28-lok-sabha-543": QUIZ_news_ls_543,
  "news-2026-08-28-obc-creamy-layer": QUIZ_news_obc_creamy,
  "news-2026-08-28-sugar-allocation": QUIZ_news_sugar,
  "news-2026-08-28-strategic-fuel": QUIZ_news_strategic_fuel,

  // <--- Quick Recall   -->

  // Geography
  "qr-brahmaputra-system": QUIZ_qr_brahmaputra,
  "qr-indus-water-treaty": QUIZ_qr_indus_water_treaty,
  "qr-highest-peaks": QUIZ_qr_peaks,
  "qr-river-tributaries": QUIZ_qr_river_tributaries,
  "qr-siliguri-corridor": QUIZ_qr_siliguri_corridor,
  "qr-state-nicknames": QUIZ_qr_state_nicknames,
  "qr-types-of-mining": QUIZ_qr_types_of_mining,

  // History
  "qr-advent-europeans": QUIZ_qr_advent_europeans,
  "qr-ancient-india-overview": QUIZ_qr_ancient_india,
  "qr-buddhism": QUIZ_qr_buddhism,
  "qr-freedom-journey": QUIZ_qr_freedom_journey,
  "qr-gg-viceroys": QUIZ_qr_gg_viceroys,
  "qr-jagir-mansab": QUIZ_qr_jagir_mansab,

  // International Relations(IR)
  "qr-levels-of-partnership": QUIZ_qr_levels_partnership,

  // Polity
  "qr-anti-defection": QUIZ_qr_anti_defection,
  "qr-exam-fraud-bill": QUIZ_qr_exam_fraud,
  "qr-governance-social-justice": QUIZ_qr_governance_sj,
  "qr-original-constitution": QUIZ_qr_original_constitution,
  "qr-presidents": QUIZ_qr_presidents,
  "qr-rti-act": QUIZ_qr_rti_act,

  // Society
  "qr-important-full-forms": QUIZ_qr_full_forms,
};
