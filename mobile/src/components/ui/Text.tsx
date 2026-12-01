import { Text as RNText, type TextProps } from 'react-native';
import { type ReactNode } from 'react';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption';

/** Sizes follow the design system (§11.1.9): 24 / 18 / 16 / 14-16 / 12. */
const VARIANTS: Record<Variant, string> = {
  display: 'text-[24px] leading-8 font-semibold text-heading dark:text-white',
  title: 'text-[18px] leading-6 font-semibold text-heading dark:text-white',
  heading: 'text-base font-semibold text-heading dark:text-white',
  body: 'text-[15px] text-ink-600 dark:text-ink-300',
  label: 'text-sm font-medium text-ink-600 dark:text-ink-300',
  caption: 'text-xs text-ink-400 dark:text-ink-400',
};

const SIZE = /^text-(\[\d+(\.\d+)?px\]|2xs|xs|sm|base|lg|[2-9]?xl)$/;
const ALIGN = /^text-(left|center|right|justify)$/;

/** Which kind of style a class sets, so a caller's class can replace the variant's. */
function kind(token: string): string | null {
  const dark = token.startsWith('dark:');
  const base = dark ? token.slice(5) : token;
  let group: string | null = null;
  if (SIZE.test(base)) group = 'size';
  else if (base.startsWith('text-') && !ALIGN.test(base)) group = 'color';
  else if (base.startsWith('font-')) group = 'weight';
  else if (base.startsWith('leading-')) group = 'leading';
  return group ? `${dark ? 'dark:' : ''}${group}` : null;
}

/**
 * Variant classes, minus anything the caller overrides. NativeWind doesn't
 * resolve two font sizes (or colours) by their order in the string, so
 * `text-[15px] text-[10px]` could render at 15px; dropping the variant's
 * version makes the caller's class win every time.
 */
function merge(variant: string, className: string): string {
  const overridden = new Set(
    className
      .split(/\s+/)
      .map(kind)
      .filter((group): group is string => group !== null),
  );
  // A caller's size resets the variant's line height too.
  if (overridden.has('size')) overridden.add('leading');
  const kept = variant.split(/\s+/).filter((token) => {
    const group = kind(token);
    return !group || !overridden.has(group);
  });
  return `${kept.join(' ')} ${className}`.trim();
}

/**
 * Inter ships one font file per weight, so the weight class has to pick the
 * matching family (fontWeight alone would fall back to the system font).
 */
function interFamily(classes: string): string {
  if (/\bfont-(bold|extrabold|black)\b/.test(classes)) return 'font-inter-bold';
  if (/\bfont-semibold\b/.test(classes)) return 'font-inter-semibold';
  if (/\bfont-medium\b/.test(classes)) return 'font-inter-medium';
  return 'font-inter';
}

interface Props extends TextProps {
  variant?: Variant;
  className?: string;
  children: ReactNode;
}

/** Typography is centralised so headings and body copy stay consistent. */
export function Text({ variant = 'body', className = '', children, ...rest }: Props) {
  const classes = merge(VARIANTS[variant], className);
  return (
    <RNText className={`${classes} ${interFamily(classes)}`} {...rest}>
      {children}
    </RNText>
  );
}
