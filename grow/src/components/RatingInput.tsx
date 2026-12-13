export function RatingInput({ name, label, low, high }: { name: string; label: string; low: string; high: string }) {
  return (
    <fieldset>
      <legend className="label">{label}</legend>
      <div className="flex items-center gap-2">
        <span className="hidden w-14 text-xs text-slate-500 sm:block">{low}</span>
        <div className="ltr flex gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name={name} value={n} required className="peer sr-only" />
              <span className="flex size-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-600 transition
                peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100 hover:border-brand-500">
                {n}
              </span>
            </label>
          ))}
        </div>
        <span className="hidden w-14 text-xs text-slate-500 sm:block">{high}</span>
      </div>
    </fieldset>
  );
}
