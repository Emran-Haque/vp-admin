/**
 * Addresses of the pages that show one course, exam or offline batch.
 *
 * The panel is served as plain files (Cloudflare Pages), which cannot hold a
 * page for every id, so the id travels in the query: `/mcq/edit?id=25`, not
 * `/mcq/25/edit`. Build those links here rather than by hand.
 */

function withQuery(path: string, query: Record<string, string | number | null | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

export const adminRoutes = {
  course: (id: number | string, extra: Record<string, string | number | null | undefined> = {}) =>
    withQuery("/courses/view", { id, ...extra }),
  courseEdit: (id: number | string) => withQuery("/courses/edit", { id }),
  examEdit: (id: number | string) => withQuery("/mcq/edit", { id }),
  offlineBatch: (id: number | string) => withQuery("/offline-batches/view", { id }),
  offlineBatchExam: (batchId: number | string, examId: number | string) =>
    withQuery("/offline-batches/exam", { id: batchId, exam: examId }),
};

const legacyRoutes: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
  [/^\/courses\/(\d+)\/edit\/?$/, (m) => adminRoutes.courseEdit(m[1])],
  [/^\/courses\/(\d+)\/?$/, (m) => adminRoutes.course(m[1])],
  [/^\/mcq\/(\d+)\/edit\/?$/, (m) => adminRoutes.examEdit(m[1])],
  [/^\/offline-batches\/(\d+)\/exams\/(\d+)\/?$/, (m) => adminRoutes.offlineBatchExam(m[1], m[2])],
  [/^\/offline-batches\/(\d+)\/?$/, (m) => adminRoutes.offlineBatch(m[1])],
];

/**
 * Turns an old-style address (`/courses/12?tab=students`), as stored in
 * notifications made before the move, into the current one. Any other
 * address comes back unchanged.
 */
export function currentAdminPath(link: string): string {
  const [path, query = ""] = link.split("?", 2);
  for (const [pattern, build] of legacyRoutes) {
    const match = path.match(pattern);
    if (!match) continue;
    const next = build(match);
    return query ? `${next}&${query}` : next;
  }
  return link;
}

