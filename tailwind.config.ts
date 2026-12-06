import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

export default {
	darkMode: ["class"],
	content: [
		"./src/**/*.{js,ts,jsx,tsx}",
	],

	plugins: [
		/**
		 * The menu has three layouts. `rail:` styles the 64 px icon rail: it
		 * matches from 761 to 1180 px, and above that whenever the shell carries
		 * `data-rail="true"` (the visitor collapsed the menu). `full:` styles the
		 * 240 px menu: 1181 px and up, shell not collapsed. On a phone (up to
		 * 760 px) the menu is a drawer and neither applies. The two never match
		 * together, so they can override the same property without a tie.
		 */
		plugin(({ addVariant }) => {
			addVariant("rail", [
				"@media (min-width: 761px) and (max-width: 1180px)",
				'@media (min-width: 761px) { [data-rail="true"] & }',
			]);
			addVariant("full", '@media (min-width: 1181px) { [data-rail="false"] & }');
		}),
	],
	theme: {
		extend: {
			fontFamily: {
				/** Inter for UI / body / headings (`inter` kept as an alias of `sans`). */
				inter: ['var(--font-sans)', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
				sans: ['var(--font-sans)', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
				/** JetBrains Mono for all numeric data. Tabular-nums via `.mono` utility. */
				mono: ['var(--font-mono)', 'JetBrains Mono', 'SF Mono', 'Menlo', 'monospace'],
			},
			/**
			 * V4 type scale (docs/DESIGN_SYSTEM_V4.md §3.4). Absolute px values so
			 * they don't depend on root font-size. Replaces Tailwind defaults
			 * (which rendered text-sm=14px, text-xs=12px… — the V4 spec wants 13/11).
			 */
			fontSize: {
				'2xs': ['10px', { lineHeight: '1.4' }],
				'xs': ['11px', { lineHeight: '1.4' }],
				'sm': ['13px', { lineHeight: '1.5' }],
				'base': ['14px', { lineHeight: '1.5' }],
				'lg': ['16px', { lineHeight: '1.4' }],
				'xl': ['18px', { lineHeight: '1.3' }],
				'2xl': ['22px', { lineHeight: '1.2' }],
				'3xl': ['28px', { lineHeight: '1.1' }],
			},
			screens: {
				'custom': '1227px',
			},
			colors: {
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))'
				},
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				// Cyan: live data, selection, focus: `bg-brand`, `text-brand`, `bg-brand-hover`, `bg-brand-deep`.
				// `brand-text-on` is the legacy name of `on-brand`.
				brand: {
					DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
					hover: 'rgb(var(--brand-hover) / <alpha-value>)',
					deep: 'rgb(var(--brand-deep) / <alpha-value>)',
					'text-on': 'rgb(var(--brand-text-on) / <alpha-value>)',
					// External brand color (third-party service).
					telegram: '#0088cc',
				},
				// V4 surfaces (whisper navy signature) — `bg-base`, `bg-surface`, `bg-surface-2`, `bg-surface-3`
				base: 'rgb(var(--bg-base) / <alpha-value>)',
				surface: 'rgb(var(--bg-surface) / <alpha-value>)',
				'surface-2': 'rgb(var(--bg-surface-2) / <alpha-value>)',
				'surface-3': 'rgb(var(--bg-surface-3) / <alpha-value>)',
				// Text on cyan
				'on-brand': 'rgb(var(--on-brand) / <alpha-value>)',
				// Primary button (white): `bg-primary-btn`, `text-primary-btn-fg`, `hover:bg-primary-btn-hover`
				'primary-btn': {
					DEFAULT: 'rgb(var(--primary-btn-bg) / <alpha-value>)',
					fg: 'rgb(var(--primary-btn-fg) / <alpha-value>)',
					hover: 'rgb(var(--primary-btn-hover) / <alpha-value>)',
				},
				// Semantic: `text-up` / `text-down` (long, buy / short, sell), `text-warning`, `text-error`
				up: 'rgb(var(--up) / <alpha-value>)',
				down: 'rgb(var(--down) / <alpha-value>)',
				warning: 'rgb(var(--warning) / <alpha-value>)',
				error: 'rgb(var(--error) / <alpha-value>)',
				// Chart series 1..5: `bg-series-1`
				'series-1': 'rgb(var(--series-1) / <alpha-value>)',
				'series-2': 'rgb(var(--series-2) / <alpha-value>)',
				'series-3': 'rgb(var(--series-3) / <alpha-value>)',
				'series-4': 'rgb(var(--series-4) / <alpha-value>)',
				'series-5': 'rgb(var(--series-5) / <alpha-value>)',
				// Legacy V4 names, aliases of v2 values (see globals.css). They go away
				// with the last page that uses them: do not use them in new code.
				gold: 'rgb(var(--gold) / <alpha-value>)',
				success: 'rgb(var(--success) / <alpha-value>)',
				danger: 'rgb(var(--danger) / <alpha-value>)',
				'border-default': 'rgb(var(--border-default) / <alpha-value>)',
				// Semantic text colors
				'text-primary': 'rgb(var(--text-primary) / <alpha-value>)',
				'text-secondary': 'rgb(var(--text-secondary) / <alpha-value>)',
				'text-tertiary': 'rgb(var(--text-tertiary) / <alpha-value>)',
				// Borders: `border-border-subtle`, `border-border-strong`
				'border-subtle': 'rgb(var(--border-subtle) / <alpha-value>)',
				'border-strong': 'rgb(var(--border-strong) / <alpha-value>)',
				// shadcn/ui compatibility, aliased to the tokens above by role.
				primary: {
					DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
					foreground: 'rgb(var(--on-brand) / <alpha-value>)',
				},
				secondary: {
					DEFAULT: 'rgb(var(--bg-surface) / <alpha-value>)',
					foreground: 'rgb(var(--text-primary) / <alpha-value>)',
				},
				destructive: {
					DEFAULT: 'rgb(var(--danger) / <alpha-value>)',
					// Dark text: white on the v2 coral is 3.3:1, dark is 5.7:1.
					foreground: 'rgb(var(--on-brand) / <alpha-value>)',
				},
				muted: {
					DEFAULT: 'rgb(var(--bg-surface-2) / <alpha-value>)',
					foreground: 'rgb(var(--text-secondary) / <alpha-value>)',
				},
				accent: {
					DEFAULT: 'rgb(var(--brand) / <alpha-value>)',
					foreground: 'rgb(var(--on-brand) / <alpha-value>)',
				},
				card: {
					DEFAULT: 'rgb(var(--bg-surface) / <alpha-value>)',
					foreground: 'rgb(var(--text-primary) / <alpha-value>)',
				},
				popover: {
					DEFAULT: 'rgb(var(--bg-surface) / <alpha-value>)',
					foreground: 'rgb(var(--text-primary) / <alpha-value>)',
				},
				input: 'rgb(var(--border-default) / <alpha-value>)',
				ring: 'rgb(var(--brand) / <alpha-value>)',
			},
			/**
			 * V4 radius: cards/panels use `rounded-lg` (8px, Tailwind default).
			 * Many legacy consumers use `rounded-2xl` (default 16px) — override the
			 * `2xl` key to 8px so they snap to V4 without hunting 267 occurrences.
			 * `xl` (12px) is intentionally left untouched: it's the modal radius (spec §4.2).
			 */
			borderRadius: {
				'2xl': '8px',
				// New folders (components/socle, components/sections): panels and controls.
				panel: 'var(--radius-panel)',
				control: 'var(--radius-control)',
			},
		}
	}
} satisfies Config;
