import { createContext } from 'react';

export type DiagramTheme = 'dark' | 'light';

export const DiagramThemeContext = createContext<DiagramTheme>('dark');
