section: ### Curation contract
item: - design payloads (literal):
why: the payload every resolve carries after design's menus, the RECOMMENDED-CHOICE stamp among them
---
- design payloads (literal): a `remember` whose choice was made from a PRESENTED digit menu (the
  stage-0 decisions, the stage-2 layout choice, per-proposal verdicts) carries the plan-fan
  payload with the menu's
  ACTUAL numbers — `{decision_class: "plan-fan", options_n: <фактический размер меню>,
  recommended_position: <позиция «← рекомендую»>, chosen_position: <цифра пользователя>}`; a note
  whose decision came without a digit menu goes WITHOUT menu — honestly uninstrumented. The finale
  queue curation rides `staging_resolve` with the curation payload: batch
  `{decision_class: "curation", options_n: 4, recommended_position: <позиция «← рекомендую»>,
  chosen_position: 1|3}` — N identical payloads per the batch canon; per-note
  `{curation, 4, <its own recommendation position>, 1|2}`. The RECOMMENDED-CHOICE chip
  `1 — по рекомендациям` stamps every resolve it makes with the IDENTICAL `{curation, 2, <позиция
  «← рекомендую» в закрывающем меню>, 1}` — one digit, one decision, collapsed like a batch;
  `2 — отвечу парами` makes no call.
