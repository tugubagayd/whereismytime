/**
 * Validated categorical palette (fixed order; checked for colour-vision-deficiency separation).
 * New categories pick the first unused slot so colours follow the entity, never its rank.
 */
export const CATEGORY_PALETTE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']

export function nextPaletteColor(used: string[]): string {
  const lower = used.map((c) => c.toLowerCase())
  return CATEGORY_PALETTE.find((c) => !lower.includes(c)) ?? CATEGORY_PALETTE[used.length % CATEGORY_PALETTE.length]
}

/**
 * Chart colours per theme, taken from the design system (indigo/violet/emerald/amber) and checked for
 * colour-vision-deficiency separation in both modes. "planned" is a recessive neutral baseline.
 */
export function chartTheme(dark: boolean) {
  return dark
    ? {
        surface: '#111a2e',
        grid: '#2f3b57',
        axis: '#8e91a8',
        tooltipBg: '#e2e8f0',
        tooltipText: '#0f172a',
        tooltipBorder: '#e2e8f0',
        productive: '#6366f1',
        other: '#c06fd0',
        planned: '#475569',
        series: ['#6d70ee', '#c98500', '#199e70'],
      }
    : {
        surface: '#ffffff',
        grid: '#dce3f0',
        axis: '#767586',
        tooltipBg: '#213145',
        tooltipText: '#eaf1ff',
        tooltipBorder: '#213145',
        productive: '#4648d4',
        other: '#a78bfa',
        planned: '#cbd5e1',
        series: ['#4648d4', '#e0a100', '#0f9f6e'],
      }
}
