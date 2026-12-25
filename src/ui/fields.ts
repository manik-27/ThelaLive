import type { Field } from "./Form";
export const field = (
  key: string,
  label: string,
  value?: string | number,
  type = "text",
): Field => ({ key, label, value, type });
export const number = (key: string, label: string, value = 1): Field => ({
  ...field(key, label, value, "number"),
  min: 0,
});
export const select = (
  key: string,
  label: string,
  options: string[],
): Field => ({ key, label, options });
export const upload = (key: string, label: string): Field => ({
  key,
  label,
  type: "file",
  optional: true,
});

export type Actions = {
  frm: (
    action: string,
    label: string,
    fields?: Field[],
    extra?: import("../market/model").Fields,
  ) => React.ReactNode;
  btn: (
    action: string,
    label: string,
    fields?: import("../market/model").Fields,
  ) => React.ReactNode;
};
