# shadcn/ui (Next.js)

V kořeni je `components.json` nastavený pro **Next.js App Router** (`rsc: true`, CSS v `src/app/globals.css`).

## Příkazy

```bash
npx shadcn@latest add button
npx shadcn@latest add card
npx shadcn@latest add dialog
```

Komponenty se doplní do `src/components/ui/`.

## Rozdíl oproti Vite

| Vite (tvůj starý soubor) | setrik (Next)        |
|--------------------------|----------------------|
| `"rsc": false`           | `"rsc": true`        |
| `src/index.css`          | `src/app/globals.css` |

## Utility

- `cn()` — `src/lib/utils.ts` (`clsx` + `tailwind-merge`)
