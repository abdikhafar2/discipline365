<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The 10 rules live in `src/lib/discipline.ts` (`RULES`); their ids are the keys of `daily_reviews.completed_rules` and are validated by a database trigger. Why: renaming an id without a migration breaks saved history.
- All scoring, streak, week and month maths are pure functions in `src/lib/discipline.ts`, tested in `src/test/discipline.test.ts`. Why: reports must come from saved records, never from values computed ad hoc in pages.
- Data access is browser-side through `src/lib/data.ts` under RLS; signed-in pages live in `src/routes/_authenticated/` (client-only gate). Why: every row is private to its owner and the session lives in the browser.
- `completion_percentage` is set by the database trigger, not the client. Why: the stored score can never disagree with the ticked rules.
- Dates are local `yyyy-MM-dd` keys (`toDateKey`); never derive a review date from a UTC timestamp. Why: the day resets at the user's midnight.
- Reminders run only while the app is open (`use-review-reminder`); there is no push service. Why: do not claim background notifications.
