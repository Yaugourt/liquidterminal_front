import { NUMBER_FORMATS, NumberFormatType } from '@/store/number-format.store';

/**
 * Tronque une adresse pour l'affichage
 * @param address Adresse à tronquer
 * @returns Adresse tronquée (ex: 0x1234...5678)
 */
export const truncateAddress = (address: string): string => {
  if (address.length <= 10) return address;
  return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
};

export function formatLargeNumber(value: number, options: { 
  prefix?: string, 
  decimals?: number,
  forceDecimals?: boolean,
  suffix?: string 
} = {}): string {
  const { 
    prefix = '', 
    decimals = 2,
    forceDecimals = false,
    suffix = ''
  } = options;

  // Fonction helper pour formater le nombre sans arrondi
  const formatNum = (num: number): string => {
    const factor = Math.pow(10, decimals);
    // num * factor can land just under the integer (4.35 * 100 = 434.99999999999994):
    // snap the float noise before truncating so 4350 stays "4.35 K", not "4.34 K"
    const truncated = Math.floor(Number((num * factor).toFixed(6))) / factor;
    const fixed = truncated.toFixed(decimals);
    return forceDecimals ? fixed : fixed.replace(/\.?0+$/, '');
  };

  // Units work on the magnitude; the sign goes in front of the prefix ("-$5 K"),
  // and is dropped when the truncated value is zero.
  const abs = Math.abs(value);
  const sign = (text: string) => (value < 0 && text !== '0' && Number(text) !== 0 ? '-' : '');

  if (abs >= 1e9) {
    const text = formatNum(abs / 1e9);
    return `${sign(text)}${prefix}${text} B`;
  }
  
  if (abs >= 1e6) {
    const text = formatNum(abs / 1e6);
    return `${sign(text)}${prefix}${text} M`;
  }
  
  if (abs >= 1e3) {
    const text = formatNum(abs / 1e3);
    return `${sign(text)}${prefix}${text} K`;
  }
  
  const text = formatNum(abs);
  return `${sign(text)}${prefix}${text}${suffix ? ' ' + suffix : ''}`;
}

/**
 * Formate un nombre selon le format sélectionné
 * @param value Nombre à formater
 * @param format Type de format à utiliser
 * @param options Options de formatage
 * @returns Chaîne formatée selon le format choisi
 */
export function formatNumber(
  value: number,
  format: NumberFormatType,
  options: {
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
    currency?: string;
    showCurrency?: boolean;
  } = {}
): string {
  const {
    maximumFractionDigits = 2,
    currency,
    showCurrency = false
  } = options;

  const formatConfig = NUMBER_FORMATS[format];
  
  // Règle: Si le nombre dépasse 1 million, enlever toutes les décimales
  const finalMaximumFractionDigits = Math.abs(value) >= 1_000_000 ? 0 : maximumFractionDigits;
  // Formatter le nombre complet avec séparateur de milliers
  const fixed = Math.abs(value).toFixed(finalMaximumFractionDigits);
  const parts = fixed.split('.');
  
  // Ajouter les séparateurs de milliers
  if (formatConfig.thousandsSeparator) {
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, formatConfig.thousandsSeparator);
  }
  
  // Assembler le nombre avec le séparateur décimal approprié
  let formattedNumber = parts.join(formatConfig.decimalSeparator);
  
  // Ajouter le signe négatif si nécessaire (pas de "-0.00" quand l'arrondi vaut zéro)
  if (value < 0 && Number(fixed) !== 0) {
    formattedNumber = '-' + formattedNumber;
  }
  
  // Ajouter la devise si demandé
  if (showCurrency && currency) {
    formattedNumber = `${currency}${formattedNumber}`;
  }
  
  return formattedNumber;
}

/**
 * Options communes pour le formatage des valeurs numériques
 */
export interface ValueFormattingOptions {
  prefix?: string;
  suffix?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  format?: NumberFormatType;
  showCurrency?: boolean;
}

/**
 * Formate une valeur numérique avec des suffixes K, M selon des règles spécifiques
 */
export function formatMetricValue(
  value: number | string,
  options: ValueFormattingOptions = {}
): string {
  const numValue = typeof value === 'string' ? parseFloat(value) : value;
  const {
    prefix = '',
    suffix = '',
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
    format = 'standard' as NumberFormatType,
    showCurrency = false
  } = options;

  if (isNaN(numValue)) return '0';

  const formatOptions = {
    minimumFractionDigits,
    maximumFractionDigits,
    showCurrency
  };

  // Unit by raw value, then carry to the next unit when the rounded scaled
  // value reaches 1000 (999,999.9 -> "1.00 M", never "1,000.00 K").
  const units = [
    { div: 1, label: '' },
    { div: 1e3, label: ' K' },
    { div: 1e6, label: ' M' },
    { div: 1e9, label: ' B' }
  ];
  let i = numValue >= 1e9 ? 3 : numValue >= 1e6 ? 2 : numValue >= 1e3 ? 1 : 0;
  while (i < units.length - 1 && numValue > 0 && Number((numValue / units[i].div).toFixed(maximumFractionDigits)) >= 1000) i++;
  const unit = units[i];
  return `${prefix}${formatNumber(numValue / unit.div, format, formatOptions)}${suffix}${unit.label}`;
}

/**
 * Formate un prix avec un nombre adaptatif de décimales
 * @param price Prix à formater
 * @param format Format de nombre à utiliser
 * @param options Options supplémentaires
 * @returns Prix formaté avec le bon nombre de décimales
 */
export function formatPrice(
  price: number,
  format: NumberFormatType,
  options: {
    showCurrency?: boolean;
    currency?: string;
  } = {}
): string {
  const { showCurrency = true, currency = '$' } = options;
  
  if (isNaN(price) || price === 0) {
    return showCurrency ? `${currency}0.00` : '0.00';
  }

  // Déterminer le nombre de décimales selon la valeur
  let maximumFractionDigits = 2; // Défaut pour les prix >= 0.01
  let minimumFractionDigits = 2;

  if (price < 0.01) {
    // Pour les très petits prix, montrer jusqu'à 6 décimales significatives
    if (price < 0.000001) {
      maximumFractionDigits = 8;
      minimumFractionDigits = 8;
    } else if (price < 0.0001) {
      maximumFractionDigits = 6;
      minimumFractionDigits = 6;
    } else if (price < 0.001) {
      maximumFractionDigits = 5;
      minimumFractionDigits = 5;
    } else {
      maximumFractionDigits = 4;
      minimumFractionDigits = 4;
    }
  } else if (price >= 1000) {
    // Pour les gros prix, pas de décimales
    maximumFractionDigits = 0;
    minimumFractionDigits = 0;
  }

  const formattedNumber = formatNumber(price, format, {
    minimumFractionDigits,
    maximumFractionDigits,
    currency: showCurrency ? currency : undefined,
    showCurrency
  });

  return formattedNumber;
}

/**
 * Formate une valeur de Stake
 */
export function formatStakeValue(value: number, format: NumberFormatType): string {
  return formatMetricValue(value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    format
  });
}

/**
 * Formate une valeur monétaire pour l'affichage des assets
 */
export function formatAssetValue(value: number, format: NumberFormatType): string {
  // Four decimals for what is under a cent; nothing at all is "$0.00", and dust is not nothing.
  const underACent = value !== 0 && Math.abs(value) < 0.01;
  const dust = value > 0 && value < 0.0001;
  const text = formatNumber(dust ? 0.0001 : value, format, {
    currency: '$',
    showCurrency: true,
    minimumFractionDigits: underACent ? 4 : 2,
    maximumFractionDigits: underACent ? 4 : 2
  });
  return dust ? `<${text}` : text;
}

/**
 * Formate une quantité de token pour l'affichage des assets
 */
export function formatAssetTokenAmount(value: number, format: NumberFormatType): string {
  return formatNumber(value, format, {
    minimumFractionDigits: Math.abs(value) >= 1 ? 2 : Math.abs(value) >= 0.1 ? 3 : 4,
    maximumFractionDigits: Math.abs(value) >= 1 ? 2 : Math.abs(value) >= 0.1 ? 3 : 4
  });
}

/**
 * Formate un pourcentage pour l'affichage des assets
 */
export function formatAssetPercent(value: number, format: NumberFormatType): string {
  // A negative that rounds to 0 stays "+0%", never "-0%"
  const sign = value >= 0 || Math.round(-value) === 0 ? '+' : '-';
  return sign + formatNumber(Math.abs(value), format, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }) + '%';
}

/** One step of a compact scale: values from `min` up, divided by `div`, printed with `dp` decimals. */
interface CompactUnit {
  min: number;
  div: number;
  suffix: string;
  dp: number;
}

/**
 * Picks the unit from the raw value, then carries to the next unit while the
 * rounded scaled value reaches 1000 (999,960 -> `1.00M`, never `1000.0K`).
 * `abs` must be finite and >= 0; `units` ascending, the first one is the base.
 * The sign is left to the caller, which drops it when `value` rounds to zero.
 */
function compactParts(abs: number, units: CompactUnit[]): { value: string; suffix: string } {
  let i = 0;
  while (i + 1 < units.length && abs >= units[i + 1].min) i++;
  while (i + 1 < units.length && Number((abs / units[i].div).toFixed(units[i].dp)) >= 1000) i++;
  const unit = units[i];
  return { value: (abs / unit.div).toFixed(unit.dp), suffix: unit.suffix };
}

/**
 * Formatage USD compact pour charts et labels — `$1.23M`, `$45.6K`, `$182.00`.
 *
 * Source unique de vérité : remplace les ~10 réimplémentations locales de
 * `compactUsd` éparpillées dans `market/hip4`, `market/builders`, `labs/charts`.
 * Superset des variantes : gère B/M/K, les valeurs négatives, null/NaN.
 */
export function compactUsd(
  n: number | null | undefined,
  opts: { decimals?: number; fallback?: string } = {}
): string {
  const { decimals, fallback = '—' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  const { value, suffix } = compactParts(Math.abs(n), [
    { min: 0, div: 1, suffix: '', dp: decimals ?? 2 },
    { min: 1e3, div: 1e3, suffix: 'K', dp: decimals ?? 1 },
    { min: 1e6, div: 1e6, suffix: 'M', dp: decimals ?? 2 },
    { min: 1e9, div: 1e9, suffix: 'B', dp: decimals ?? 2 },
  ]);
  const sign = n < 0 && Number(value) !== 0 ? '-' : '';
  return `${sign}$${value}${suffix}`;
}

/**
 * `compactUsd` avec signe explicite — `+$1.23M` / `-$45.6K` / `+$0.00`.
 *
 * Pour les deltas et PnL où le `+` porte l'information. Remplace les
 * `signedUsd` locaux (TraderPnlCard, SmartMoney*, …).
 */
export function signedCompactUsd(
  n: number | null | undefined,
  opts: { decimals?: number; fallback?: string } = {}
): string {
  const { fallback = '—' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  return `${n < 0 ? '-' : '+'}${compactUsd(Math.abs(n), opts)}`;
}

/**
 * USD plein avec séparateurs de milliers — `$1,234,567`.
 *
 * Pour les tooltips et totaux où la valeur exacte compte. Remplace les
 * `formatUsdFull`/`fmtUsdFull` locaux (FeesRevenuePanel, StablecoinsCard).
 */
export function fullUsd(n: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '—' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.round(Math.abs(n)).toLocaleString('en-US')}`;
}

/**
 * `fullUsd` to the cent, in two parts so the cents can be styled apart —
 * `{ whole: '$1,234', cents: '.56' }`. Truncated, not rounded: the whole
 * dollars never run ahead of the cents (`1234.999` → `$1,234` + `.99`). For
 * amounts that run on continuously (the TWAP drain), where the cents are what
 * moves between two whole dollars.
 */
export function fullUsdParts(n: number | null | undefined, opts: { fallback?: string } = {}): { whole: string; cents: string } {
  const { fallback = '—' } = opts;
  if (n == null || !Number.isFinite(n)) return { whole: fallback, cents: '' };
  // Rounded to 1e-4 first, so binary noise (1234.56 * 100 = 123455.99…) does not lose a cent.
  const c = Math.floor(Math.round(Math.abs(n) * 1e4) / 100);
  const sign = n < 0 && c > 0 ? '-' : '';
  return { whole: `${sign}$${Math.floor(c / 100).toLocaleString('en-US')}`, cents: `.${String(c % 100).padStart(2, '0')}` };
}

/**
 * Compact HYPE amount — `1.23B` / `4.56M` / `7.8K` / `123`.
 *
 * Same shape as `compactUsd` but without the `$` prefix — HYPE is a unit
 * appended in the caller (`{compactHype(x)} HYPE`). Replaces the three local
 * redeclarations in `Hip3AuctionRow`, `UpcomingUnstaking`, `NetworkPulse`.
 */
export function compactHype(
  n: number | null | undefined,
  opts: { decimals?: number; fallback?: string } = {}
): string {
  const { decimals, fallback = '—' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  const abs = Math.abs(n);
  const { value, suffix } = compactParts(abs, [
    { min: 0, div: 1, suffix: '', dp: abs >= 100 ? 0 : decimals ?? 2 },
    { min: 1e3, div: 1e3, suffix: 'K', dp: decimals ?? 1 },
    { min: 1e6, div: 1e6, suffix: 'M', dp: decimals ?? 1 },
    { min: 1e9, div: 1e9, suffix: 'B', dp: decimals ?? 2 },
  ]);
  const sign = n < 0 && Number(value) !== 0 ? '-' : '';
  return `${sign}${value}${suffix}`;
}

/**
 * Compact integer count — `20.00B` / `1.20M` / `4.5K` / `123`.
 *
 * For follower/holder/depositor counts: integers, no prefix, no decimals
 * below 1K. Distinct from `compactHype` (which keeps 2 decimals for small
 * fractional amounts) since counts are integers by nature.
 */
export function compactCount(
  n: number | null | undefined,
  opts: { fallback?: string } = {}
): string {
  const { fallback = '—' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  const { value, suffix } = compactParts(Math.abs(n), [
    { min: 0, div: 1, suffix: '', dp: 0 },
    { min: 1e3, div: 1e3, suffix: 'K', dp: 1 },
    { min: 1e6, div: 1e6, suffix: 'M', dp: 2 },
    { min: 1e9, div: 1e9, suffix: 'B', dp: 2 },
  ]);
  const sign = n < 0 && Number(value) !== 0 ? '-' : '';
  return `${sign}${value}${suffix}`;
}

/**
 * Funding-rate display — signed percentage with 4 decimals (`+0.0125%` / `-0.0030%`).
 * Single source of truth: replaces the identical local copies in
 * PerpDexTable, PerpDexMarketsTable and the perpdex/[dex] detail page.
 */
export function formatFunding(funding: number | null | undefined): string {
  if (funding == null || !Number.isFinite(funding)) return '-';
  const percentage = funding * 100;
  const text = Math.abs(percentage).toFixed(4);
  // A negative that rounds to 0.0000 stays unsigned-positive, never "-0.0000%"
  return `${percentage >= 0 || Number(text) === 0 ? '+' : '-'}${text}%`;
}

/**
 * Percentage display — `12.3%`, or `+12.3%` / `-4.0%` with `signed`.
 *
 * Single source of truth: replaces the local `pct` / `fmtPct` / `signedPct`
 * helpers. `n` is a ratio by default (`0.123` → `12.3%`); pass
 * `from: 'percent'` when the value is already in percent units
 * (`12.3` → `12.3%`). `signed` prefixes `+` on zero and positive values, like
 * `signedCompactUsd`; negatives always carry `-`.
 */
export function formatPct(
  n: number | null | undefined,
  opts: { decimals?: number; signed?: boolean; from?: 'ratio' | 'percent'; fallback?: string } = {}
): string {
  const { decimals = 1, signed = false, from = 'ratio', fallback = '—' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  const value = from === 'ratio' ? n * 100 : n;
  const fixed = Math.abs(value).toFixed(decimals);
  const text = `${fixed}%`;
  if (value < 0 && Number(fixed) !== 0) return `-${text}`;
  return signed ? `+${text}` : text;
}

/* ------------------------------------------------------------------------
 * Data design system formats (docs: DESIGN_SYSTEM.md "Formats of the data
 * panels"). One fixed US format for every figure of a rebuilt page, whatever
 * the visitor's number setting, so a Capture reads like the screen. Unlike the
 * helpers above, an absent value gives an EMPTY string by default: the DS
 * writes absence as an empty cell, never as 0 and never as a dash.
 * ---------------------------------------------------------------------- */

const US_LOCALE = 'en-US';

const groupDigits = (value: number, decimals: number): string =>
  value.toLocaleString(US_LOCALE, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/**
 * Amount in dollars, compact, as the data panels write it: `$18.84B`,
 * `$430.2M` (1 decimal from 10M, else 2), `$6.73M`, `$205K` (0 decimals from
 * 10K, else 1), `$742`. `signed` adds `+` on positive values (`-` is always
 * written). Differs from `compactUsd` (K and M always have the same decimals).
 */
export function formatUsdFigure(
  n: number | null | undefined,
  opts: { signed?: boolean; fallback?: string } = {}
): string {
  const { signed = false, fallback = '' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  const { value, suffix } = compactParts(Math.abs(n), [
    { min: 0, div: 1, suffix: '', dp: 0 },
    { min: 1e3, div: 1e3, suffix: 'K', dp: 1 },
    { min: 1e4, div: 1e3, suffix: 'K', dp: 0 },
    { min: 1e6, div: 1e6, suffix: 'M', dp: 2 },
    { min: 1e7, div: 1e6, suffix: 'M', dp: 1 },
    { min: 1e9, div: 1e9, suffix: 'B', dp: 2 },
  ]);
  const sign = n < 0 && Number(value) !== 0 ? '-' : signed && n > 0 ? '+' : '';
  const [whole, decimals] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${decimals === undefined ? grouped : `${grouped}.${decimals}`}${suffix}`;
}

/**
 * Amount in dollars on the axis of a chart, whole units only: `$20M`, `$500K`,
 * `$2B`, `$0`. (A value on the axis is a mark of the scale, not a reading:
 * the readings keep `formatUsdFigure`.)
 */
export function formatUsdAxis(n: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e9) return `${sign}$${groupDigits(a / 1e9, a % 1e9 === 0 ? 0 : 1)}B`;
  if (a >= 1e6) return `${sign}$${groupDigits(a / 1e6, a % 1e6 === 0 ? 0 : 1)}M`;
  if (a >= 1e3) return `${sign}$${groupDigits(a / 1e3, a % 1e3 === 0 ? 0 : 1)}K`;
  return `${sign}$${groupDigits(a, 0)}`;
}

/**
 * A part of a whole, as a whole percent: `34%`, and `<1%` for a part that
 * exists but rounds to nothing. Pass `decimals` to keep decimals (then no
 * `<1%` rule). A zero whole gives the fallback.
 */
export function formatShare(
  part: number | null | undefined,
  whole: number | null | undefined,
  opts: { decimals?: number; fallback?: string } = {}
): string {
  const { decimals = 0, fallback = '' } = opts;
  if (part == null || whole == null || !Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return fallback;
  const share = (part / whole) * 100;
  if (decimals === 0 && part > 0 && share < 0.5) return '<1%';
  return `${groupDigits(share, decimals)}%`;
}

/**
 * A part of a whole with one decimal, for a table where most rows are small (`21.2%`, `0.4%`), and `<0.1%` for a
 * part that exists but rounds to nothing. A zero whole gives the fallback.
 */
export function formatShareFine(part: number | null | undefined, whole: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (part == null || whole == null || !Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) return fallback;
  const share = (part / whole) * 100;
  if (part > 0 && share < 0.05) return '<0.1%';
  return `${groupDigits(share, 1)}%`;
}

/** Hours in a year of funding payments: the DS annualises the hourly rate with it. */
const FUNDING_PAYMENTS_PER_YEAR = 24 * 365;

/**
 * Hourly funding rate (a ratio, `0.0000125`) as a signed rate per year with
 * 1 decimal: `+11.0%`, `-390.1%`. Not coloured by the DS: funding has no good
 * or bad side.
 */
export function formatFundingYear(hourlyRate: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (hourlyRate == null || !Number.isFinite(hourlyRate)) return fallback;
  return formatFundingYearPercent(hourlyRate * FUNDING_PAYMENTS_PER_YEAR * 100, opts);
}

/**
 * The same rate when it is already a percent per year (the backend's
 * `fundingYr` and the weighted figures of its funding block): `10.95` gives
 * `+11.0%`.
 */
export function formatFundingYearPercent(percentPerYear: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (percentPerYear == null || !Number.isFinite(percentPerYear)) return fallback;
  // Intl rounds the decimal value (10.95 -> 11.0, the hourly rate of 0.0000125 so many markets sit at), `toFixed` the binary one (10.9).
  const text = groupDigits(Math.abs(percentPerYear), 1);
  if (percentPerYear < 0 && Number(text.replace(/,/g, '')) !== 0) return `-${text}%`;
  return `+${text}%`;
}

/**
 * A gap between two annual rates, in percentage points with 1 decimal and no unit (the panel says "pts"):
 * `45.4`, or `+2.1` / `-3.0` with `signed`.
 */
export function formatPoints(points: number | null | undefined, opts: { signed?: boolean; fallback?: string } = {}): string {
  const { signed = false, fallback = '' } = opts;
  if (points == null || !Number.isFinite(points)) return fallback;
  const text = groupDigits(Math.abs(points), 1);
  if (points < 0 && Number(text.replace(/,/g, '')) !== 0) return `-${text}`;
  return signed ? `+${text}` : text;
}

/**
 * A ratio in basis points, no unit (the panel says "bp"): `+34.6` (a premium:
 * signed, 1 decimal) or `1.11` (an execution cost: `signed: false`,
 * `decimals: 2`).
 */
export function formatBasisPoints(
  ratio: number | null | undefined,
  opts: { decimals?: number; signed?: boolean; fallback?: string } = {}
): string {
  const { decimals = 1, signed = true, fallback = '' } = opts;
  if (ratio == null || !Number.isFinite(ratio)) return fallback;
  const bp = ratio * 1e4;
  const text = groupDigits(Math.abs(bp), decimals);
  if (bp < 0 && Number(text.replace(/,/g, '')) !== 0) return `-${text}`;
  return signed ? `+${text}` : text;
}

/**
 * Market price, decimals by size: 0 from 10,000 (`58,004`), 2 from 100
 * (`128.54`), 3 from 1 (`25.313`), 5 below (`0.28248`). No currency sign:
 * the column or label says it.
 */
export function formatMarketPrice(price: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (price == null || !Number.isFinite(price)) return fallback;
  const abs = Math.abs(price);
  return groupDigits(price, abs >= 1e4 ? 0 : abs >= 100 ? 2 : abs >= 1 ? 3 : 5);
}

/** An amount in dollars with a fixed number of decimals, `$12.34` or `$0.0100`: one fill's amount or fee. */
export function formatUsdExact(n: number | null | undefined, decimals: number, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  return `${n < 0 ? '-' : ''}$${groupDigits(Math.abs(n), decimals)}`;
}

/** A count: an integer with thousands separators, `35,662`. */
export function formatCount(n: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (n == null || !Number.isFinite(n)) return fallback;
  return groupDigits(Math.round(n), 0);
}

/**
 * A ratio of two amounts that the screen already worked out (24 h volume over open interest): `1.88x`, 2 decimals,
 * grouped. Empty when the ratio is absent. (`formatMultiple` divides two amounts itself and keeps 1 decimal.)
 */
export function formatRatio(ratio: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (ratio == null || !Number.isFinite(ratio)) return fallback;
  return `${groupDigits(ratio, 2)}x`;
}

/**
 * A multiple of a reference: `18.7x`, 1 decimal, none from 100 (`112x`). Empty when either side is missing or
 * the reference is 0 (a multiple of nothing is not a figure).
 */
export function formatMultiple(value: number | null | undefined, reference: number | null | undefined, opts: { fallback?: string } = {}): string {
  const { fallback = '' } = opts;
  if (value == null || reference == null || !Number.isFinite(value) || !Number.isFinite(reference) || reference === 0) return fallback;
  const multiple = value / reference;
  return `${groupDigits(multiple, Math.abs(multiple) >= 100 ? 0 : 1)}x`;
}
