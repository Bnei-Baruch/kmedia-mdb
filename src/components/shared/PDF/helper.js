import { BS_TAAS_LAST_PAGE, BS_TAAS_PARTS, BS_TAAS_PARTS_PARTS_ONLY } from '../../../helpers/consts';

// The Hebrew Study of the Ten Sefirot (TES) is one book of BS_TAAS_LAST_PAGE pages, cut into a PDF per
// chapter. BS_TAAS_PARTS gives each chapter's first book page; a chapter ends where the next one starts.
// BS_TAAS_PARTS_PARTS_ONLY lists the parts, which only group chapters and have no files.
const chapters = Object.entries(BS_TAAS_PARTS).sort(([, a], [, b]) => a - b);

export const TAAS_LAST_PAGE = BS_TAAS_LAST_PAGE;

export const isTaas = source => (BS_TAAS_PARTS[source] !== undefined) || (BS_TAAS_PARTS_PARTS_ONLY[source] !== undefined);

// The book pages a chapter's PDF holds, or undefined for anything that is not a TES chapter.
export const taasChapterPages = uid => {
  const i = chapters.findIndex(([id]) => id === uid);
  if (i === -1) return undefined;

  const last = i + 1 < chapters.length ? chapters[i + 1][1] - 1 : TAAS_LAST_PAGE;
  return { first: chapters[i][1], last };
};

// The chapter that holds a book page.
export const taasChapterOf = page => chapters.findLast(([, first]) => first <= page)?.[0];
