import { createRequire } from "module";

const require = createRequire(import.meta.url);
const nextCoreWebVitals = require("eslint-config-next/core-web-vitals");
const nextTypescript = require("eslint-config-next/typescript");

/** Vendored agent tooling (gstack, etc.): not app source; linting it breaks CI and is upstream-owned. */
const VENDOR_AGENT_PATHS = [".agents/**", ".cursor/**"];

const PRIVY_ROOT = "src/services/auth/privy/PrivyRoot.tsx";
const PRIVY_RESTRICTED = {
  paths: [
    {
      name: "@privy-io/react-auth",
      allowTypeImports: true,
      message:
        "Le SDK Privy est chargé à la demande. Utilise usePrivy / useLogin / useModalStatus depuis '@/services/auth/privy' (seul PrivyRoot.tsx importe le SDK).",
    },
  ],
  patterns: [
    {
      group: ["@privy-io/*/*"],
      allowTypeImports: true,
      message:
        "Le SDK Privy est chargé à la demande : ses sous-modules ne doivent pas entrer dans le shell. Passe par '@/services/auth/privy'.",
    },
  ],
};

const ZOD_BARREL = "src/lib/zod-mini.ts";
const ZOD_RESTRICTED = {
  paths: ["zod", "zod/mini", "zod/v4", "zod/v4-mini", "zod/v4/mini"].map((name) => ({
    name,
    allowTypeImports: true,
    message:
      "Importe zod via `import * as z from '@/lib/zod-mini'` (ajoute la fonction au barrel si besoin) : le namespace de zod n'est pas tree-shaké par Turbopack.",
  })),
};

/** Design-system syntax bans shared by every app/component file (see the block below). */
const DS_SYNTAX_RULES = [
  {
    selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
    message:
      "Pas de hex hardcodé. Utilise un token Tailwind (brand-accent, brand-gold, ...) ou chartTheme.ts (chartPalette) pour les charts.",
  },
  {
    selector:
      "JSXAttribute[name.name='className'] Literal[value=/\\b(text|bg|border|fill|stroke|shadow|from|via|to|ring|outline|divide|placeholder|accent|caret|decoration)-\\[#[0-9a-fA-F]/]",
    message:
      "Pas de classe Tailwind arbitraire avec hex (ex: text-[#83E9FF]). Utilise un token (brand-accent, brand-gold, ...) ou rgb(var(--brand-*-rgb) / X) pour les opacités dynamiques.",
  },
  {
    selector:
      "JSXOpeningElement[name.name='input'] > JSXAttribute[name.name='type'][value.value='checkbox']",
    message:
      'Utilise <Checkbox> de @/components/ui/checkbox au lieu de <input type="checkbox">.',
  },
  {
    // Table cells are styled by the table (Column.type / Column.tone) or by
    // a primitive (ModuleAsset, StatusBadge, SideBadge, AddressDisplay…).
    // A column accessor never sets its own size, mono font or raw colour.
    selector:
      "Property[key.name='accessor'] JSXAttribute[name.name='className'] Literal[value=/(^|\\s)(text-(xs|sm|base|lg)|text-\\[[0-9.]+px\\]|font-mono|text-white|bg-white\\/|(text|bg|border)-(zinc|gray|slate|emerald|rose|green|red)-[0-9])/]",
    message:
      "Cellule de table stylée à la main. Utilise Column.type (numeric|change|fees|time|rank|address) + Column.tone, ou une primitive (ModuleAsset, CellValue, StatusBadge, SideBadge, AddressDisplay). Voir DESIGN_SYSTEM §5.",
  },
  {
    selector:
      "Property[key.name='accessor'] JSXAttribute[name.name='className'] TemplateElement[value.raw=/(^|\\s)(text-(xs|sm|base|lg)|text-\\[[0-9.]+px\\]|font-mono|text-white|bg-white\\/|(text|bg|border)-(zinc|gray|slate|emerald|rose|green|red)-[0-9])/]",
    message:
      "Cellule de table stylée à la main. Utilise Column.type (numeric|change|fees|time|rank|address) + Column.tone, ou une primitive (ModuleAsset, CellValue, StatusBadge, SideBadge, AddressDisplay). Voir DESIGN_SYSTEM §5.",
  },
  {
    // Match grid-cols-[…] with 3+ track segments AND at least one px-fixed
    // width — the typical signature of a hand-rolled table layout.
    // Layouts like grid-cols-[1fr_2fr] or grid-cols-[280px_1fr] are 2-col
    // page-shell patterns and stay allowed.
    selector:
      "JSXAttribute[name.name='className'] Literal[value=/grid-cols-\\[[^\\]]*[0-9]+px[^\\]]*_[^\\]]+_[^\\]]+\\]/]",
    message:
      "Pas de grid-template hardcodé pour une table. Utilise <ModuleTable> (compact card) ou <TypedDataTable> (page) — les largeurs viennent de la prop `columns`, plus de duplication header/rows.",
  },
];

/**
 * The `gap-px bg-border-*` hairline strip is the KpiRibbon recipe (DESIGN_SYSTEM
 * §7.b). Hand-rolled copies drift from the primitive's type scale and padding,
 * so the recipe is banned outside the primitive. Two attribute tests on the same
 * literal: both classes must sit in it, in any order.
 */
const KPI_STRIP_MESSAGE =
  "Bandeau KPI fait main (gap-px + bg-border-*). Utilise <KpiRibbon> de '@/components/common' (size=\"compact\" dans une carte). Voir DESIGN_SYSTEM §7.b.";
const KPI_STRIP_RULES = [
  {
    selector:
      "JSXAttribute[name.name='className'] Literal[value=/(^|\\s)gap-px(\\s|$)/][value=/(^|\\s)bg-border-/]",
    message: KPI_STRIP_MESSAGE,
  },
  {
    selector:
      "JSXAttribute[name.name='className'] TemplateElement[value.raw=/(^|\\s)gap-px(\\s|$)/][value.raw=/(^|\\s)bg-border-/]",
    message: KPI_STRIP_MESSAGE,
  },
];

/**
 * Card heads go through <CardHead> (DESIGN_SYSTEM §4). The shadcn title and
 * description parts only survive in the labs density demo; CardHeader /
 * CardContent / CardFooter stay allowed (they are the Card's density wrappers).
 */
const CARD_TITLE_RULES = [
  {
    selector: "JSXOpeningElement[name.name=/^Card(Title|Description)$/]",
    message:
      "Titre de carte shadcn (CardTitle / CardDescription). Utilise <CardHead> de '@/components/common' (DESIGN_SYSTEM §4).",
  },
];

/** StatsCard is retired: a key figure is a KpiRibbon cell (DESIGN_SYSTEM §7.b). */
const STATS_CARD_RULES = [
  {
    selector: "JSXOpeningElement[name.name='StatsCard']",
    message:
      "StatsCard est retiré. Un chiffre clé passe par <KpiRibbon> de '@/components/common' (size=\"compact\" dans une carte). Voir DESIGN_SYSTEM §7.b.",
  },
];

/**
 * The active-tab look lives in <TabsList size> / <TabsTrigger size> (Radix
 * panels) or PillTabs (selection); a consumer never pastes the recipe.
 */
const TAB_RECIPE_MESSAGE =
  "Recette d'onglet actif (data-[state=active]:) sur un consommateur. Le style vient de <TabsList size> / <TabsTrigger size> ou de <PillTabs>. Voir DESIGN_SYSTEM.";
const TAB_RECIPE_RULES = [
  {
    selector: "JSXAttribute[name.name='className'] Literal[value=/data-\\[state=active\\]:/]",
    message: TAB_RECIPE_MESSAGE,
  },
  {
    selector: "JSXAttribute[name.name='className'] TemplateElement[value.raw=/data-\\[state=active\\]:/]",
    message: TAB_RECIPE_MESSAGE,
  },
];

/** Tables go through ModuleTable (in a card) or TypedDataTable (a page), §5. */
const RAW_TABLE_RULES = [
  {
    selector: "JSXOpeningElement[name.name='table']",
    message:
      "Table brute. Utilise <ModuleTable> (dans une carte) ou <TypedDataTable> (page) de '@/components/common'. Voir DESIGN_SYSTEM §5.",
  },
];

/**
 * Percentages go through formatPct (@/lib/formatters/numberFormatting); a
 * component never redeclares its own pct / fmtPct / signedPct helper. Plain
 * numeric variables named `pct` stay allowed: only function values are banned.
 */
const LOCAL_PCT_NAMES = "/^(pct|fmtPct|fmtSignedPct|signedPct|formatPct|formatPercent)$/";
const LOCAL_PCT_MESSAGE =
  "Helper de pourcentage local. Utilise formatPct de '@/lib/formatters/numberFormatting' (ratio par défaut, from: 'percent' si la valeur est déjà en %, signed, decimals, fallback).";
const LOCAL_PCT_RULES = [
  {
    selector: `VariableDeclarator[id.name=${LOCAL_PCT_NAMES}][init.type=/^(ArrowFunctionExpression|FunctionExpression)$/]`,
    message: LOCAL_PCT_MESSAGE,
  },
  {
    selector: `FunctionDeclaration[id.name=${LOCAL_PCT_NAMES}]`,
    message: LOCAL_PCT_MESSAGE,
  },
];

/**
 * The 12 px floor of the new folders (SOCLE_FOLDERS): `text-2xs` (10 px),
 * `text-xs` (11 px) and arbitrary `text-[Npx]` under 12 px are banned there.
 * Legacy pages keep their small sizes until their section is rebuilt, so this
 * is not part of the global rules. Checks every string, not only `className`,
 * because these folders build classes through cva() and cn().
 */
const MIN_TEXT_SIZE_MESSAGE =
  "Text under 12 px in a socle or sections folder. Use text-sm (13 px) or larger, or text-[12px] at the minimum.";
const SMALL_TEXT_CLASS = String.raw`(^|[\s:])text-(2xs|xs|\[(\d|1[01])(\.\d+)?px\])(\s|$)`;
const MIN_TEXT_SIZE_RULES = [
  {
    selector: `Literal[value=/${SMALL_TEXT_CLASS}/]`,
    message: MIN_TEXT_SIZE_MESSAGE,
  },
  {
    selector: `TemplateElement[value.raw=/${SMALL_TEXT_CLASS}/]`,
    message: MIN_TEXT_SIZE_MESSAGE,
  },
];

/** Folders of the redesign: new primitives, rebuilt sections, and the hidden demo page. */
const SOCLE_FOLDERS = [
  "src/components/socle/**/*.{ts,tsx}",
  "src/components/sections/**/*.{ts,tsx}",
  "src/app/(app)/socle/**/*.{ts,tsx}",
];

/**
 * Migration locks: each one was switched on once every occurrence of its
 * pattern was migrated. `lockRules(...exempt)` returns all of them except the
 * named ones, for the few files that legitimately keep a pattern.
 */
const MIGRATION_LOCKS = {
  kpiStrip: KPI_STRIP_RULES,
  cardTitle: CARD_TITLE_RULES,
  statsCard: STATS_CARD_RULES,
  tabRecipe: TAB_RECIPE_RULES,
  rawTable: RAW_TABLE_RULES,
  localPct: LOCAL_PCT_RULES,
};
const lockRules = (...exempt) =>
  Object.entries(MIGRATION_LOCKS)
    .filter(([name]) => !exempt.includes(name))
    .flatMap(([, rules]) => rules);

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  /** React Compiler-oriented rules (eslint-plugin-react-hooks v7): off until the codebase is migrated incrementally. */
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
      "react-hooks/static-components": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/immutability": "off",
      "react-hooks/error-boundaries": "off",
      "react-hooks/refs": "off",
    },
  },
  /**
   * Design system governance — Lot 0.
   *
   * These rules enforce the Liquid Terminal design system:
   *   - No hex colors in JS strings or Tailwind arbitrary classes — use tokens.
   *   - No native <input type="checkbox"> — use <Checkbox> from @/components/ui/checkbox.
   *   - No direct <Loader2> import in app code — use ChartSkeleton / LoadingState.
   *   - Imports from @/components/common/* must go through the barrel.
   *
   * Existing violations are kept on purpose to surface during Lots 1–2 refactor.
   * They will be fixed lot by lot; the rules prevent re-introduction.
   *
   * Token references:
   *   - Tailwind: brand-accent / brand-gold / brand-main / brand-secondary / brand-tertiary / brand-dark / brand-success / brand-error / brand-warning / brand-telegram (tailwind.config.ts)
   *   - Chart palette (SSOT for chart-only hex): src/components/common/charts/chartTheme.ts (chartPalette)
   *   - Dynamic-alpha animations: rgb(var(--brand-accent-rgb) / X) etc. (src/app/globals.css)
   */
  {
    files: ["src/components/**/*.{ts,tsx}", "src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": ["error", ...DS_SYNTAX_RULES, ...lockRules()],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // lwcTheme is the one exception: it pulls the lightweight-charts
              // runtime, so it's kept out of the barrel (and the app shell).
              group: [
                "@/components/common/*",
                "!@/components/common/charts",
                "@/components/common/charts/*",
                "!@/components/common/charts/lwcTheme",
              ],
              message:
                "Import depuis '@/components/common' (barrel), pas le fichier interne. Si l'export est manquant, ajoute-le au barrel.",
            },
            {
              group: ["@/components/ui/table"],
              message:
                "N'utilise pas le <Table> brut. Construis les tableaux avec <TypedDataTable> de '@/components/common' (colonnes typées, tri, pagination, états V4).",
            },
          ],
          paths: [
            {
              /*
               * The liquid layer is scoped by PATH, not by taste: taste drifts,
               * routes lint. Allowed importers are listed in the override below.
               *
               * This has to be `paths` + `importNames` on the barrel, NOT a
               * `patterns` entry on "@/components/common/DataFlow" — the
               * `@/components/common/*` group above already bans that specifier,
               * so a pattern rule here would forbid an import nobody is allowed
               * to write and catch nothing.
               */
              name: "@/components/common",
              importNames: ["DataFlow", "LiquidSurface"],
              message:
                "La couche liquide (DESIGN_SYSTEM §13) est réservée aux surfaces narratives : landing, /funding, 404, étape welcome de l'onboarding. Jamais sous src/app/(app)/**, où la donnée se lit. <LiquidMark> reste libre : le logo n'est pas la couche.",
            },
            {
              name: "lucide-react",
              importNames: ["Loader2"],
              message:
                "Utilise <ChartSkeleton>/<ChartLoading> (@/components/common) ou <LoadingState> (@/components/ui/loading-state) au lieu de <Loader2> direct.",
            },
          ],
        },
      ],
    },
  },
  /**
   * Exceptions to the migration locks. Each block lifts only the lock its files
   * legitimately break; the shared DS bans and the other locks still apply.
   */
  {
    // The primitive that owns the hairline strip recipe.
    files: ["src/components/common/KpiRibbon.tsx"],
    rules: { "no-restricted-syntax": ["error", ...DS_SYNTAX_RULES, ...lockRules("kpiStrip")] },
  },
  {
    // HIP-4 static doc chapters keep their own tab look (DESIGN_SYSTEM exception).
    files: ["src/components/hip4/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...DS_SYNTAX_RULES, ...lockRules("tabRecipe")] },
  },
  {
    // ui/table is the table primitive.
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...DS_SYNTAX_RULES, ...lockRules("rawTable")] },
  },
  {
    // Labs mockups are isolated showcases: no migration lock.
    files: ["src/app/(app)/labs/**/*.{ts,tsx}", "src/components/labs/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...DS_SYNTAX_RULES] },
  },
  {
    // Redesign folders: everything above, plus the 12 px floor.
    files: SOCLE_FOLDERS,
    rules: {
      "no-restricted-syntax": ["error", ...DS_SYNTAX_RULES, ...lockRules(), ...MIN_TEXT_SIZE_RULES],
    },
  },
  /**
   * SSOT overrides — files where the banned patterns are intentional (canonical implementations).
   */
  {
    files: [
      "src/components/common/charts/chartTheme.ts",
      "src/components/common/charts/ChartSkeleton.tsx",
      "src/components/common/charts/ChartStates.tsx",
      "src/components/common/StatsCard.tsx",
      "src/components/ui/loading-state.tsx",
      "src/components/ui/inline-spinner.tsx",
      "src/components/ui/checkbox.tsx",
      "src/components/ui/sonner.tsx",
      "src/components/ui/table-states.tsx",
      // labs/charts/** are isolated showcases; hex is permitted there.
      "src/components/labs/charts/**/*.{ts,tsx}",
      // Share tiles are rendered by Satori, which understands neither CSS
      // variables nor Tailwind — only literal inline styles. This file is to
      // tiles what chartTheme.ts is to charts: the one place their hex lives.
      "src/lib/og/tileTheme.ts",
      // OverviewModule is the canonical compact-table primitive — it's allowed
      // to render the underlying <table>; the grid-cols rule isn't relevant
      // here either since it doesn't use Tailwind arbitrary grids.
      "src/components/common/OverviewModule.tsx",
      // Liquid layer allowlist (DESIGN_SYSTEM §13). These four surfaces are the
      // only places <DataFlow>/<LiquidSurface> may be imported. Adding a fifth
      // is a design decision, so it has to be made here, in a diff someone reads.
      "src/components/landing/**/*.tsx",
      "src/app/not-found.tsx",
      "src/app/funding/**/*.tsx",
      "src/components/onboarding/OnboardingVisual.tsx",
    ],
    rules: {
      "no-restricted-syntax": "off",
      "no-restricted-imports": "off",
    },
  },
  /**
   * `@/components/ui/table` consumers exempts de la règle no-restricted-imports :
   *   - les primitives qui construisent TypedDataTable lui-même ;
   *   - les tables legacy non encore migrées (lignes mémoïsées temps réel,
   *     table de comparaison à matrice JSX) — à migrer/supprimer en cleanup.
   * Les autres règles (hex, etc.) restent actives sur ces fichiers.
   */
  {
    files: [
      "src/components/common/DataTable.tsx",
      "src/components/common/tables/SortableTableHead.tsx",
    ],
    rules: {
      "no-restricted-imports": "off",
    },
  },
  /**
   * Privy is loaded on demand, outside the app shell (~500 KB gzipped with the
   * wallet SDKs it bundles). Code reads auth through `@/services/auth/privy`;
   * only the lazily imported PrivyRoot may import the SDK at runtime. Type
   * imports stay allowed (erased at build time).
   *
   * zod goes through `@/lib/zod-mini`: importing `zod` or `zod/mini` directly
   * hands Turbopack the library's namespace object, which it can't tree-shake
   * (~50 KB gzipped of schema types and locales on the dashboard).
   *
   * The typescript-eslint variant is used for `allowTypeImports`, and because
   * a separate rule name can't override the core `no-restricted-imports`
   * design-system config above. A later block replaces the rule's options
   * for its files, so the two exempt files get the other restriction back.
   */
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [PRIVY_ROOT, ZOD_BARREL],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        { paths: [...PRIVY_RESTRICTED.paths, ...ZOD_RESTRICTED.paths], patterns: PRIVY_RESTRICTED.patterns },
      ],
    },
  },
  {
    files: [PRIVY_ROOT],
    rules: { "@typescript-eslint/no-restricted-imports": ["error", ZOD_RESTRICTED] },
  },
  {
    files: [ZOD_BARREL],
    rules: { "@typescript-eslint/no-restricted-imports": ["error", PRIVY_RESTRICTED] },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      ...VENDOR_AGENT_PATHS,
    ],
  },
];

export default eslintConfig;
