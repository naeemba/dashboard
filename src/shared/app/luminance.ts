type Rgb = [number, number, number];

export function channels(hex: string): Rgb {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

// WCAG 2's relative luminance.
export function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((value) => {
    const fraction = value / 255;
    return fraction <= 0.03928 ? fraction / 12.92 : ((fraction + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export const isDark = ({ background, foreground }: Record<string, string>): boolean => luminance(background) < luminance(foreground);
