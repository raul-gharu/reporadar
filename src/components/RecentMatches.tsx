import type { FeedLatest } from "../../shared/schema";
import { recentMatches, type Interest } from "../lib/creative";
import { useHistory } from "../lib/feed";
import { CATEGORY_LABEL, shortDay, when } from "../lib/format";

export function RecentMatches({ interest, date, origin }: { interest: Interest; date: string; origin: FeedLatest["origin"] }) {
  const history = useHistory();
  const matches = history.status === "ready" ? recentMatches(history.data.days, interest, date, origin) : null;
  return (
    <section className="card p-4 sm:p-5" aria-live="polite" data-testid="recent-matches">
      <h2 className="font-display text-lg font-bold">No {CATEGORY_LABEL[interest]} matches in the latest snapshot</h2>
      <p className="mt-1 text-[13.5px] text-muted">
        {history.status === "loading" ? "Checking earlier snapshots…"
          : history.status === "error" ? "History could not be loaded."
          : !matches ? "No earlier snapshots are available."
          : !matches.length ? "No matches in earlier snapshots either."
          : "Earlier matches, ordered by the last date they appeared on Trending."}
      </p>
      {matches && matches.length > 0 && (
        <ul className="mt-3 divide-y divide-border border-t border-border text-[13.5px]">
          {matches.map((r) => (
            <li key={r.fullName} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2 last:pb-0">
              <a href={`https://github.com/${r.fullName}`} target="_blank" rel="noopener noreferrer nofollow"
                className="min-w-0 break-words font-medium text-accent hover:underline">{r.fullName}</a>
              {r.language && <span className="text-muted">{r.language}</span>}
              <time className="ml-auto whitespace-nowrap text-muted" dateTime={r.date} title={when(r.collectedAt)}>{shortDay(r.date)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
