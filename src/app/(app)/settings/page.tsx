import DeleteButton from "@/components/DeleteButton";
import { Icon } from "@/components/Icons";
import { getCategories } from "@/db/queries";
import { TIMEZONE } from "@/lib/dates";
import { addCategory, deleteCategory } from "../../actions";

export const dynamic = "force-dynamic";

const SWATCHES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647", "#8a8f98"];

export default async function Settings() {
  const cats = await getCategories();
  const currency = process.env.APP_CURRENCY ?? "INR";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight md:text-2xl">Settings</h1>
        <p className="text-sm text-ink-2">Categories, preferences and your data.</p>
      </div>

      <section className="card p-5">
        <h2 className="font-semibold">Categories</h2>
        <p className="mb-4 text-sm text-ink-2">Deleting one keeps its expenses, shown as “Uncategorized”.</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {cats.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3 py-2.5">
              <span
                className="grid h-10 w-10 place-items-center rounded-xl text-lg"
                style={{ background: `color-mix(in oklab, ${c.color} 18%, var(--surface))` }}
              >
                {c.emoji}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
              <span className="h-3 w-3 rounded-full" style={{ background: c.color }} aria-hidden />
              <DeleteButton
                action={deleteCategory.bind(null, c.id)}
                label="Delete category"
                confirmText={`Delete "${c.name}"? Existing expenses stay, shown as Uncategorized.`}
              />
            </li>
          ))}
        </ul>

        <form action={addCategory} className="mt-5 space-y-3 border-t border-line pt-5">
          <p className="text-sm font-medium">Add a category</p>
          <div className="flex gap-2">
            <input name="emoji" placeholder="🙂" maxLength={4} className="input !w-16 text-center text-lg" aria-label="Emoji" />
            <input name="name" required maxLength={40} placeholder="e.g. Gifts" className="input" aria-label="Name" />
          </div>
          <fieldset>
            <legend className="sr-only">Colour</legend>
            <div className="flex flex-wrap gap-2.5">
              {SWATCHES.map((c, i) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" name="color" value={c} defaultChecked={i === 0} className="peer sr-only" />
                  <span
                    className="block h-8 w-8 rounded-full ring-offset-2 ring-offset-surface transition peer-checked:ring-2 peer-focus-visible:ring-2 peer-checked:ring-ink"
                    style={{ background: c }}
                  />
                </label>
              ))}
            </div>
          </fieldset>
          <button className="btn"><Icon name="plus" size={16} /> Add category</button>
        </form>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Preferences</h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="text-ink-2">Currency</dt><dd className="font-medium">{currency}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Timezone</dt><dd className="font-medium">{TIMEZONE}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-ink-2">Change these with the APP_CURRENCY and APP_TIMEZONE environment variables.</p>
        </section>

        <section className="card p-5">
          <h2 className="mb-1 font-semibold">Your data</h2>
          <p className="mb-4 text-sm text-ink-2">Download every expense you&apos;ve ever logged as a spreadsheet-friendly CSV.</p>
          <a href="/export" className="btn-ghost"><Icon name="download" size={16} /> Export all as CSV</a>
        </section>
      </div>
    </div>
  );
}
