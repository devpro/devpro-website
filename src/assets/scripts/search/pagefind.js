// wraps Pagefind, because its interface has no option to leave out the scheduled posts
import * as pagefind from '../../pagefind/pagefind.js';

export * from '../../pagefind/pagefind.js';

export async function search(term, options) {
  const { publish = {} } = await pagefind.filters();
  const scheduled = Object.keys(publish).filter((day) => new Date(day) > new Date());
  const filters = scheduled.length > 0 ? { ...options?.filters, publish: { none: scheduled } } : options?.filters;
  const results = await pagefind.search(term, { ...options, filters });
  return { ...results, filters: {} };
}

// hides the publishing days, which the interface would show as a list of checkboxes
export async function filters() {
  return {};
}
