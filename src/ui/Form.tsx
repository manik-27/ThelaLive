import type { Fields } from "../market/model";
export type Field = {
  key: string;
  label: string;
  type?: string;
  value?: string | number;
  options?: string[];
  min?: number;
  max?: number;
  optional?: boolean;
};
export default function Form({
  fields,
  submit,
  label,
  t,
}: {
  fields: Field[];
  submit: (v: Fields) => Promise<void>;
  label: string;
  t: (s: string) => string;
}) {
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          values: Fields = {};
        for (const [key, value] of new FormData(form)) {
          if (typeof value === "string") values[key] = value;
          else if (value.size) {
            if (
              value.size > 125000 ||
              !["image/png", "image/jpeg"].includes(value.type)
            ) {
              form
                .querySelector<HTMLInputElement>("input[type=file]")
                ?.setCustomValidity("Use a PNG or JPEG under 125 KB");
              form.reportValidity();
              return;
            }
            values[key] = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.readAsDataURL(value);
            });
          }
        }
        await submit(values);
      }}
    >
      {fields.map((f) => (
        <label key={f.key}>
          {t(f.label)}
          {f.options ? (
            <select name={f.key} defaultValue={f.value}>
              {f.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : (
            <input
              name={f.key}
              type={f.type || "text"}
              defaultValue={f.type === "file" ? undefined : f.value}
              accept={f.type === "file" ? "image/png,image/jpeg" : undefined}
              required={!f.optional}
              min={f.min}
              max={f.max}
              step={f.type === "number" ? "any" : undefined}
              maxLength={f.type === "password" ? 128 : 1500}
              minLength={f.type === "password" ? 12 : undefined}
              onChange={(e) => e.target.setCustomValidity("")}
            />
          )}
        </label>
      ))}
      <button>{t(label)}</button>
    </form>
  );
}
