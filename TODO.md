# TODO

## Роли ведущих в разметке урока (archive-stt `host1` / `host2`)

Поставлено: 2026-12-09. Не делать пока.

archive-stt (PR #7, задеплоен) отдаёт в `paragraphs[].speaker` новые коды ролей `host1` / `host2` — ведущие урока, в
котором проигрывают запись прежнего урока («(מוקלט מתאריך …)»; ai-trns `Host1` / `Host2`, «מנחה 1» / «מנחה 2»), по
порядку появления. Их речь — отдельная глава `other`, не «вопрос-ответ». Пример: `69tFaC6L`, 25:17–30:19 — `host1`.

Клиент их пока не знает: подпись берётся из `lesson-flow.speakers.<code>` с `defaultValue: ''` — у ведущих подписи
нет.
- `public/locales/*/common.json` → `lesson-flow.speakers`: `host1`, `host2` (he: «מנחה 1» / «מנחה 2» или просто
  «מנחה», если в уроке один ведущий); там же нет `rabash` (записи Рабаша, archive-stt `rabash`, he: «רב״ש»).
- `src/components/Pages/WithPlayer/widgets/LessonFlow/ChapterList.jsx`: комментарий «archive-stt speaker codes: rav |
  reader | student» — дополнить `rabash | host1 | host2`; цепочка вопрос/ответ (`STUDENT`) ведущих не касается —
  проверить, что их реплики не считаются вопросом.
- `src/components/Pages/WithPlayer/widgets/UnitMaterials/Transcription/AiTranscript.jsx` — подпись по тому же ключу.
