# shadcn/ui (React Native Reusables) across the app — design

Date: 2026-12-09 · Status: approved 2026-12-09

## Intent

Use a standard, widely known component set whose behaviour comes ready-made (dropdowns, dialogs, drawers that position, close and handle focus correctly), so the app stops hand-rolling those. The cookbook look stays: shadcn's colour slots are mapped to the existing palette in `src/theme.ts`, not shadcn's default grey.

Two visible changes come with it:

1. **Admin bar:** "← Recipes" (back to the public site) becomes a button that looks clearly different from the section tabs beside it.
2. **Main page filters:** every filter becomes a button in a row. Its options appear only when it is clicked: a popover on wide screens (like verkkokauppa.com's Brand / Price / Rating buttons), a drawer sliding up from the bottom on phones.

The user's own words on the look: they want buttons, badges, dialogs and drawers to look **more modern and appealing**, with no plain, old-school link-buttons left. The palette stays; the controls get shadcn's modern treatment.

## Goals

- Controls look modern: shadcn's softer rounded corners, subtle shadows on raised surfaces (cards, popovers, dialogs, drawer), clear hover/press/focus states, icons inside buttons where they help (arrow, plus, trash, check, filter chevron), pill-shaped badges.
- **No underlined text acting as a button.** Every clickable "link-looking" action (Retry, Clear, View site, AI-prompt toggles, "Add portion" etc.) becomes a real button (`ghost`, `outline` or `link` variant with an icon). Plain underlined links remain only inside running text (e.g. "Used in:" recipe links, the Fineli credit).
- NativeWind + React Native Reusables (RNR, the React Native port of shadcn/ui) set up in `apps/app`, themed with the cookbook palette.
- The whole app moved to these components now, not screen by screen later.
- The two visible changes above.
- Everything that works today still works: EN/FI text, auth, offline PWA build (`pnpm preview`), e2e golden path, unit tests.

## Non-goals

- Dark mode (the config needs `darkMode: 'class'` to run, but no dark theme is designed).
- Changing the palette, fonts, page layout or copy. (The controls are restyled; the pages around them keep their structure.)
- API or data changes.

## Anti-goals (a failure even if it works)

- The app ending up in shadcn's default neutral grey look.
- Losing accessibility names or roles the tests and screen readers rely on.
- Reintroducing the button flicker fixed in ae8e0a4 (busy buttons keep their width; spinner only after 300 ms).
- Two styling systems left half-mixed inside one component. `StyleSheet` may remain for layout in files not otherwise touched, but a migrated component uses `className`.

## Constraints

- Expo SDK 58, React Native 0.88, react-native-web, React 19.3, pnpm with `node-linker=hoisted`, Windows.
- **NativeWind 4.2.x + Tailwind 3.4** (the stable pair RNR documents). NativeWind 5 is a release candidate tested only to Expo 57. Spike `spike/nativewind` proved 4.2.7 works here: dev server, `expo export`, jest.
- `tailwind-merge` must be v2 (v3 is for Tailwind 4).
- **`npx` is broken for project-local tools on this machine** since the npm 11.21 update (`%~dp0` in npm's `.cmd` shims resolves to the current folder). The RNR and shadcn CLIs call `npx expo install` and fail. So: install packages with `pnpm exec expo install …`, and add RNR components from their registry JSON (`https://reactnativereusables.com/r/nativewind/<name>.json`) with a small script in `apps/app/scripts/add-ui.mjs` that writes `files[].content` to `src/components/ui/` and rewrites `@/registry/nativewind/…` imports. Same source code as the CLI would add.
- Tests: jest-expo with `@testing-library/react-native`; tests find elements by role, label and text.

## Approaches considered

1. **RNR + NativeWind, cookbook theme. Picked.** Real shadcn component API and behaviour, works on web and native. Costs a build-pipeline change (Babel, Metro, Tailwind config) and new dependencies.
2. Real shadcn/ui on web only (DOM components inside React Native). Rejected: wouldn't work in a native build, two rendering worlds.
3. Hand-build only the needed pieces with `StyleSheet`. Rejected: keeps us owning the fiddly behaviour (positioning, outside click, focus), which is the reason for the change.

## Setup (from the spike, with fixes)

- Packages (via `pnpm exec expo install`): `nativewind`, `tailwindcss@^3.4.17` (dev), `tailwindcss-animate`, `class-variance-authority`, `clsx`, `tailwind-merge@^2`, `lucide-react-native`, `react-native-svg`, and the `@rn-primitives/*` packages the chosen components list.
- `babel.config.js`: `babel-preset-expo` with `jsxImportSource: 'nativewind'`, plus `nativewind/babel`.
- `metro.config.js`: wrap the existing config (keep the `/api` proxy) in `withNativeWind(config, { input: './src/global.css', inlineRem: 16 })`.
- `tailwind.config.js`: `darkMode: 'class'`, content `./src/**/*.{ts,tsx}`, nativewind preset, shadcn colour slots as `hsl(var(--…))`, `fontFamily.serif` / `serif-bold` = Libre Baskerville, `tailwindcss-animate`.
- `src/global.css` (currently unused template leftovers): Tailwind directives and CSS variables mapping shadcn slots to the palette:

  | slot | palette | | slot | palette |
  |---|---|---|---|---|
  | background | parchmentDeep | | muted | parchment |
  | foreground, primary | ink | | muted-foreground | inkSoft |
  | card, popover | paper | | **accent** | **parchment** (spike used red; the hover text was unreadable) |
  | primary-foreground | parchment | | destructive | danger |
  | secondary | parchment | | border, input | line |
  | ring | rule (red) | | radius | 0.625rem (shadcn default; softer, more modern than today's 4 px) |

  Plus one extra slot, `--success` (the `ok` green), for the Saved badge.
- `nativewind-env.d.ts` (types + `declare module '*.css'`), `components.json`, `src/lib/utils.ts` (`cn`).
- Root layout: `import '../global.css'`, render `<PortalHost />` last inside the providers.
- `src/theme.ts` stays as the source for the few values still needed in JS (e.g. `ActivityIndicator` colour, fonts for `useFonts`).

## Components

From RNR (into `src/components/ui/`): text, icon, button, badge, card, input, textarea, label, separator, dropdown-menu, popover, dialog, alert-dialog, checkbox, toggle, tabs, plus their helper files.

Edits we own (the shadcn idea: the code is copied in so we can change it):

- **button:** add `busy`, carrying over the anti-flicker behaviour (label kept for width, spinner overlaid only after 300 ms, not pressable while busy).
- **badge:** add a `success` variant.
- **drawer (new, ours):** RNR has none. Built on `@rn-primitives/dialog`: full-width panel anchored to the bottom, overlay behind, slide-up animation, max height ~85% with scrolling content, a drag-handle bar on top for looks. API mirrors shadcn's Drawer: `Drawer`, `DrawerTrigger`, `DrawerContent`, `DrawerHeader`, `DrawerTitle`, `DrawerFooter`, `DrawerClose`.

## Migration map

| Today | Becomes |
|---|---|
| `components/Button.tsx` (35 uses) | `ui/button` (variants: default, secondary, outline, destructive, ghost, link); old file deleted |
| `components/Field.tsx` | stays as a small composition: `ui/label` + `ui/input` / `ui/textarea` + error text, so call sites barely change |
| `ToggleChip` | `ui/toggle` (outline, small, rounded) for single on/off; `ui/checkbox` where the meaning is a checkbox (GroupPicker keeps role `checkbox`) |
| `RemovableChip` | `ui/badge` with an × icon button inside |
| `LangBadge` | `ui/badge` (outline) |
| `NewProductDialog`, `FineliSyncCard` modal (RN `Modal`) | `ui/dialog` |
| Two-step "Delete" → "Delete permanently?" buttons (products, groups, recipes) | `ui/alert-dialog` with Cancel / Delete |
| Boxes: `RecipeCard`, `FineliSyncCard`, "Used in" box, AI panels, nutrition preview | `ui/card` |
| Recipe page tabs (`RecipeTabs`) | `ui/tabs` |
| Saved text/badge in the product editor | `ui/badge` variant `success` |
| Raw `TextInput`s (search, filter numbers, autocomplete) | `ui/input` |
| Header Log in / language switch | `ui/button` (outline / ghost); language switch stays two buttons |

### Admin bar

Section tabs (Overview, New recipe, Import, Products, Groups) stay a centred tab row: `ghost` buttons, the current one filled (`default`). "← Recipes" moves to the left edge as an `outline` button in the accent red (red border and text) with a left-arrow icon. It's the only red element in the bar, so it reads as "leave admin", not as another tab.

```
[← Recipes]        Overview  New recipe  Import  Products  Groups
 (red outline)      (filled = current; others plain)
```

### Main page filter bar

Search stays first. After it, one button per filter: Calories · Carbs · Protein · Equipment · Chill time · Total time · Include · Exclude, then "Clear all" when anything is set. A filter with a value shows it on the button with a small badge (e.g. `Equipment 2`, `Calories ≤ 500`) and a filled style. Changes apply live, as today.

```
wide:   [ Search…            ] [Calories ▾] [Carbs ▾] [Protein ▾] [Equipment (2) ▾] [Chill ▾] [Total ▾] [Include ▾] [Exclude ▾]  Clear all
                                             ┌──────────────────────┐
                                             │ Equipment            │   ← popover under the clicked button
                                             │ ☑ Oven   ☐ Stove …   │
                                             └──────────────────────┘
phone:  [ Search…                      ]
        [Calories ▾] [Carbs ▾] [Protein ▾] [Equipm… →   (row scrolls sideways)
        tap → drawer slides up with that filter's options and a "Done" button
```

- Wide vs phone uses the existing breakpoint (`width >= 768`).
- Popover/drawer contents reuse today's `FilterPanel` pieces, split into one section component per filter: min–max inputs, toggles, include/exclude chips + autocomplete.
- The autocomplete's own suggestion list must stay usable inside a popover/drawer.

## Testing

- Existing unit tests keep passing. Selectors change only where a role really changes (noted in the commit).
- New tests: filter button opens its options and shows its active count; admin "← Recipes" button is present and links to `/`; alert dialog confirm/cancel for delete; drawer opens on a narrow window.
- After each screen: typecheck, jest, and a Playwright screenshot pass on desktop and phone sizes; `expo export` at the end; `pnpm e2e` at the end.

## Order of work

1. Setup + theme + `ui/` components + Drawer, with the old screens untouched (app looks the same).
2. Shared pieces: Button, Field, chips, badges.
3. Screens: header and admin bar → main page filters → recipe page → login → admin overview, product, group, editor and import screens.
4. Delete old `Button`/`Chip`, clean up unused `StyleSheet` code and theme values.

Each step is its own commit with tests passing.

## Left to the builder

Exact spacing and sizes, icon choices, popover widths, animation timing, how sections split out of `FilterPanel`, and the wording of any new strings (EN + FI both required).
