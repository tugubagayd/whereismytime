import { chartTheme } from './palette'

/** Dark tooltip on light charts and vice versa, 8px radius, tabular numbers (design system). */
export function tooltipStyle(theme: ReturnType<typeof chartTheme>) {
  return {
    contentStyle: {
      background: theme.tooltipBg,
      border: `1px solid ${theme.tooltipBorder}`,
      borderRadius: 8,
      fontSize: 12,
      color: theme.tooltipText,
      fontVariantNumeric: 'tabular-nums' as const,
      boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.15)',
    },
    labelStyle: { fontWeight: 600, marginBottom: 4, color: theme.tooltipText },
    itemStyle: { color: theme.tooltipText },
  }
}
