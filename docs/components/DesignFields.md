# DesignFields

Labelled, controlled form fields for engineering design editors: `NumberField`, `TextField`, `SelectField`,
`ToggleField`, `SliderField`, `Vec3Field`.

```jsx
import { NumberField, Vec3Field } from "@alpha/ui";
<NumberField label="Span" unit="m" min={0} value={span} onChange={setSpan} />
<Vec3Field label="Root" unit="m" value={root} onChange={setRoot} />
```

| Field | Value passed to `onChange` | Notes |
| --- | --- | --- |
| `NumberField` | `number`, or `null` when cleared | `unit` shown beside the caption; other props go to the `<input>` (`min`, `max`, `step`, `disabled`, `aria-label`). `step` defaults to `any`. |
| `TextField` | `string` | |
| `SelectField` | `string` | `options`: plain values or `{ value, label }`. |
| `ToggleField` | `boolean` | Checkbox with its label on the right. |
| `SliderField` | `number` | Readout shows `value unit`, or `format(value)`. |
| `Vec3Field` | `[x, y, z]` | Missing vector defaults to the origin; only the edited component changes. |

**Accessibility.** Each control sits inside its `<label>`, so the caption (with its unit) is the accessible name.
`Vec3Field` is a `fieldset` named `"<label> (<unit>)"` whose spinbuttons are named `"<label> x|y|z"`.

**When to use.** Any property form whose values are numbers with units, enumerations or vectors. For dense
toolbars use the `Toolbar*` inputs instead; for application-specific behaviour (unit conversion, validation),
wrap these fields in the app rather than adding domain props here.
