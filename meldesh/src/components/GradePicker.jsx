// Классты тандоо: чоң, басууга оңой баскычтар (1–11)
const COLORS = ['bg-sky', 'bg-felt', 'bg-sun', 'bg-berry'];

export default function GradePicker({ value, onChange, label, name = 'grade' }) {
  return (
    <fieldset className="field">
      <legend className="mb-1.5 text-[.95rem] font-extrabold">{label}</legend>
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: 11 }, (_, i) => i + 1).map((g) => {
          const on = Number(value) === g;
          return (
            <label key={g} className="cursor-pointer">
              <input type="radio" name={name} value={g} checked={on} onChange={() => onChange(g)} className="peer sr-only" />
              <span
                className={`grid aspect-square place-items-center rounded-2xl border-2 text-[1.2rem] font-black transition-transform peer-focus-visible:outline-3 peer-focus-visible:outline-sky ${
                  on
                    ? `${COLORS[g % COLORS.length]} scale-105 border-transparent text-white shadow-[0_4px_0_rgba(0,0,0,.2)]`
                    : 'border-line bg-white text-ink hover:border-sky active:scale-95'
                }`}
              >
                {g}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
