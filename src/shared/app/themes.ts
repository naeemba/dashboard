import { THEME, type ThemeColour } from './theme';

// The themes the settings screen lists, by the id settings.json names one with. Each palette is from a
// theme file Ghostty ships (its themes folder), cursor-text as cursorAccent; a row names its file where
// the two names differ. Near Black is the app's own. Default is first. theme-tokens.test.ts holds each
// to readable text on every surface, which is why Solarized Light is not here: its foreground falls
// short on its own background.
export type BuiltInTheme = { id: string; name: string; colours: Record<ThemeColour, string> };

// The theme the app ships with (defaultSettings), its greys measured from Linear's dark theme.
export const NEAR_BLACK: BuiltInTheme = {
  id: 'near-black', name: 'Near Black', colours: {
    background: '#0f1011', foreground: '#f7f8f8', cursor: '#f7f8f8', cursorAccent: '#0f1011',
    selectionBackground: '#2c2e4a', selectionForeground: '#f7f8f8',
    black: '#23252a', red: '#eb5757', green: '#4cb782', yellow: '#e2b93b',
    blue: '#7c89f9', magenta: '#c58fff', cyan: '#4fb8cc', white: '#d0d6e0',
    brightBlack: '#62666d', brightRed: '#ff5a40', brightGreen: '#6fd3a0', brightYellow: '#f5d469',
    brightBlue: '#a5aeff', brightMagenta: '#dab6ff', brightCyan: '#7dd6e6', brightWhite: '#ffffff',
  },
};

export const THEMES: readonly BuiltInTheme[] = [
  { id: 'default', name: 'Default', colours: THEME },
  NEAR_BLACK,
  {
    id: 'catppuccin-mocha', name: 'Catppuccin Mocha', colours: {
      background: '#1e1e2e', foreground: '#cdd6f4', cursor: '#f5e0dc', cursorAccent: '#1e1e2e',
      selectionBackground: '#f5e0dc', selectionForeground: '#1e1e2e',
      black: '#45475a', red: '#f38ba8', green: '#a6e3a1', yellow: '#f9e2af',
      blue: '#89b4fa', magenta: '#f5c2e7', cyan: '#94e2d5', white: '#bac2de',
      brightBlack: '#585b70', brightRed: '#f7aec2', brightGreen: '#c2ecbf', brightYellow: '#fcd682',
      brightBlue: '#aeccfc', brightMagenta: '#f398da', brightCyan: '#b1eae1', brightWhite: '#a6adc8',
    },
  },
  {
    id: 'catppuccin-latte', name: 'Catppuccin Latte', colours: {
      background: '#eff1f5', foreground: '#4c4f69', cursor: '#dc8a78', cursorAccent: '#eff1f5',
      selectionBackground: '#dc8a78', selectionForeground: '#eff1f5',
      black: '#bcc0cc', red: '#d20f39', green: '#40a02b', yellow: '#df8e1d',
      blue: '#1e66f5', magenta: '#ea76cb', cyan: '#179299', white: '#5c5f77',
      brightBlack: '#acb0be', brightRed: '#e7103f', brightGreen: '#46b02f', brightYellow: '#e49931',
      brightBlue: '#3878f6', brightMagenta: '#ef95d7', brightCyan: '#19a1a8', brightWhite: '#6c6f85',
    },
  },
  {
    // Ghostty's GitHub Dark Default, an older revision of it: the file named GitHub Dark is another palette.
    id: 'github-dark', name: 'GitHub Dark', colours: {
      background: '#0d1117', foreground: '#e6edf3', cursor: '#2f81f7', cursorAccent: '#6fc1ff',
      selectionBackground: '#e6edf3', selectionForeground: '#0d1117',
      black: '#484f58', red: '#ff7b72', green: '#3fb950', yellow: '#d29922',
      blue: '#58a6ff', magenta: '#bc8cff', cyan: '#39c5cf', white: '#b1bac4',
      brightBlack: '#6e7681', brightRed: '#ffa198', brightGreen: '#56d364', brightYellow: '#e3b341',
      brightBlue: '#79c0ff', brightMagenta: '#d2a8ff', brightCyan: '#56d4dd', brightWhite: '#ffffff',
    },
  },
  {
    // Ghostty's GitHub Light Default, an older revision of it.
    id: 'github-light', name: 'GitHub Light', colours: {
      background: '#ffffff', foreground: '#1f2328', cursor: '#0969da', cursorAccent: '#3c9cff',
      selectionBackground: '#1f2328', selectionForeground: '#ffffff',
      black: '#24292f', red: '#cf222e', green: '#116329', yellow: '#4d2d00',
      blue: '#0969da', magenta: '#8250df', cyan: '#1b7c83', white: '#6e7781',
      brightBlack: '#57606a', brightRed: '#a40e26', brightGreen: '#1a7f37', brightYellow: '#633c01',
      brightBlue: '#218bff', brightMagenta: '#a475f9', brightCyan: '#3192aa', brightWhite: '#8c959f',
    },
  },
  {
    // Ghostty's One Half Light.
    id: 'one-light', name: 'One Light', colours: {
      background: '#fafafa', foreground: '#383a42', cursor: '#a5b4e5', cursorAccent: '#383a42',
      selectionBackground: '#bfceff', selectionForeground: '#383a42',
      black: '#383a42', red: '#e45649', green: '#50a14f', yellow: '#c18401',
      blue: '#0184bc', magenta: '#a626a4', cyan: '#0997b3', white: '#bababa',
      brightBlack: '#4f525e', brightRed: '#e06c75', brightGreen: '#98c379', brightYellow: '#d8b36e',
      brightBlue: '#61afef', brightMagenta: '#c678dd', brightCyan: '#56b6c2', brightWhite: '#ffffff',
    },
  },
  {
    // Ghostty's iTerm2 Solarized Dark.
    id: 'solarized-dark', name: 'Solarized Dark', colours: {
      background: '#002b36', foreground: '#839496', cursor: '#839496', cursorAccent: '#073642',
      selectionBackground: '#073642', selectionForeground: '#93a1a1',
      black: '#073642', red: '#dc322f', green: '#859900', yellow: '#b58900',
      blue: '#268bd2', magenta: '#d33682', cyan: '#2aa198', white: '#eee8d5',
      brightBlack: '#335e69', brightRed: '#cb4b16', brightGreen: '#586e75', brightYellow: '#657b83',
      brightBlue: '#839496', brightMagenta: '#6c71c4', brightCyan: '#93a1a1', brightWhite: '#fdf6e3',
    },
  },
];
