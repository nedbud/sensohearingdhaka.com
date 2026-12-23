/**
 * Next's own page cache, with a memory for "everything from the CMS is old".
 *
 * ## The bug this is here for
 *
 * When the panel saves something it calls /api/revalidate, and that calls
 * revalidateTag. Next 13.4 records the moment in a small JSON file, and every
 * page compares its own age against it. But the same file is rewritten each
 * time a page stores what it fetched, several times at once, and a write that
 * began before the note was made puts the file back without it. The first
 * page somebody opens is fresh; the rest never hear about it and stay old
 * until their hour runs out.
 *
 * So a changed phone number appeared on the home page and not on the device
 * pages, with nothing in any log.
 *
 * ## What this does
 *
 * Keeps the moment in memory as well, where nothing can overwrite it. All of
 * the caching itself is still Next's. A restart forgets, and a restart is a
 * deploy, which builds every page anew.
 *
 * Remove it, and the line in next.config.js, when Next is upgraded past 13.
 */
const FileSystemCache =
  require("next/dist/server/lib/incremental-cache/file-system-cache").default;

/** tag -> when it was last dropped. On globalThis: a handler is made per request. */
const dropped = (globalThis.__cmsTagsDropped ??= new Map());

const tagsOf = (value) => {
  if (value?.kind === "FETCH") return value.data?.tags ?? [];
  const header = value?.headers?.["x-next-cache-tags"];
  return typeof header === "string" ? header.split(",") : [];
};

module.exports = class CacheHandler extends FileSystemCache {
  async revalidateTag(tag) {
    dropped.set(tag, Date.now());
    return super.revalidateTag(tag);
  }

  async get(key, fetchCache) {
    const entry = await super.get(key, fetchCache);
    if (!entry?.value) return entry;

    const old = tagsOf(entry.value).some(
      (tag) => (dropped.get(tag) ?? 0) >= (entry.lastModified ?? 0)
    );
    if (!old) return entry;

    // The same two answers Next gives: a fetch is asked again, and a page is
    // served once more while its replacement is made.
    return entry.value.kind === "FETCH" ? null : { ...entry, lastModified: -1 };
  }
};
