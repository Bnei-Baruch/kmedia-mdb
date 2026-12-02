// Lesson annotations served by archive-stt (GET /cus/{uid}/annotations): clips and drawings on the lesson's time line.

// clips: one row on the player bar, each its own translucent hue (overlaps show darker)
const CLIP_HUES = ['192,132,252', '244,114,182', '167,139,250', '232,121,249'];

export const CLIP_COLOR    = '#7e22ce';
export const DRAWING_COLOR = '#0e7490';

export const clipColor = (clip, alpha = 0.45) => `rgba(${CLIP_HUES[clip.hue % CLIP_HUES.length]},${alpha})`;

// a clip that is a content unit in MDB: its title, translations and page are the unit's
const MDB_ORIGIN = /^mdb:([A-Za-z0-9]{8})$/;

const byStart = (a, b) => a.start - b.start || a.end - b.end;

const isSpan = a => Number.isFinite(a?.start) && Number.isFinite(a?.end) && a.end >= a.start;

/**
 * {clips, drawings} of a lesson's annotation list, by start time; null when there is none to show.
 * clip:    {id, start, end, uid (its content unit; null: a clip by a link, an excerpt), texts ({lang: {title}}),
 *           source (mdb | link | peimot | ...: what found it), hue}
 * drawing: {id, start, end, n (1, 2, ... in the lesson), image (the stage to show), stages [{file_uid, name, start, end}]}
 */
export const normalizeAnnotations = list => {
  if (!Array.isArray(list)) return null;

  const clips = list
    .filter(a => a.kind === 'clip' && isSpan(a))
    .map(a => ({ id: a.id, start: a.start, end: a.end, uid: MDB_ORIGIN.exec(a.origin || '')?.[1] || null, texts: a.texts || {},
      source: (a.origin || '').split(':')[0] }))
    .sort(byStart)
    .map((c, i) => ({ ...c, hue: i }));

  const drawings = list
    .filter(a => a.kind === 'drawing' && isSpan(a) && a.data?.image?.file_uid && a.data?.image?.name)
    .map(a => {
      const stages = (a.data.stages || []).filter(s => s.file_uid && s.name && Number.isFinite(s.start)).sort(byStart);
      return { id: a.id, start: a.start, end: a.end, image: a.data.image, stages: stages.length ? stages : [{ ...a.data.image, start: a.start, end: a.end }] };
    })
    .sort(byStart)
    .map((d, i) => ({ ...d, n: i + 1 }));

  if (clips.length === 0 && drawings.length === 0) return null;
  return { clips, drawings };
};

export const activeAt = (items, time) => (items || []).filter(a => a.start <= time && time < a.end);

// the drawing's stage on screen at `time`: the last one started by then (the first before it)
export const stageAt = (drawing, time) => {
  let res = drawing.stages[0];
  drawing.stages.forEach(s => {
    if (s.start <= time) res = s;
  });
  return res;
};

export const zipUIDs = drawings => [...new Set((drawings || []).flatMap(d => d.stages.map(s => s.file_uid)))];

// annotations starting inside [start, end)
export const startingIn = (items, start, end) => (items || []).filter(a => a.start >= start && a.start < end);
