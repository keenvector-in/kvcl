# ColorField

A colour in a form. Pressing the square opens ready colours and "Any colour" (the browser's own
picker); the box takes the code as text. The form checks the value and passes `error`.
`compact` leaves out the box, for a list of many colours; `onClear` adds "Clear".

```tsx
import { ColorField } from '@keenvector/kvcl';

<ColorField label="Main colour" hint="Buttons and links" value={color} onChange={setColor} error={colorError} />
```
