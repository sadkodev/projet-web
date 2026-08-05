import { Injectable, computed, signal } from '@angular/core';

type AppTheme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'dev-quebec.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<AppTheme>(this.readStoredTheme());
  readonly isDark = computed(() => this.theme() === 'dark');
  readonly label = computed(() => (this.isDark() ? 'Mode clair' : 'Mode sombre'));

  constructor() {
    this.applyTheme(this.theme());
  }

  toggleTheme(): void {
    const nextTheme: AppTheme = this.isDark() ? 'light' : 'dark';
    this.theme.set(nextTheme);
    this.writeStorage(nextTheme);
    this.applyTheme(nextTheme);
  }

  private readStoredTheme(): AppTheme {
    try {
      const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);

      if (storedTheme === 'light' || storedTheme === 'dark') {
        return storedTheme;
      }
    } catch {
      return 'light';
    }

    if (typeof window === 'undefined') {
      return 'light';
    }

    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private writeStorage(theme: AppTheme): void {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      return;
    }
  }

  private applyTheme(theme: AppTheme): void {
    if (typeof document === 'undefined') {
      return;
    }

    document.documentElement.dataset['theme'] = theme;
    document.documentElement.style.colorScheme = theme;
  }
}
