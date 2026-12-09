import { ThemeMode, UserSession } from './types';

const USER_KEY = 'meeting_rooms_user_v1';
const THEME_KEY = 'meeting_rooms_theme_v1';

export function getSavedUser(): UserSession | null {
    try {
        const raw = localStorage.getItem(USER_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<UserSession>;
        if (typeof parsed.name === 'string' && parsed.name.trim()) {
        return { name: parsed.name.trim(), password: String(parsed.password ?? '') };
        }
        return null;
    } catch {
        return null;
    }
}

export function loginUser(name: string, password: string): UserSession {
    const cleanName = name.trim();
    if (!cleanName) {
        throw new Error('Введите ваше имя для входа.');
    }
    const session: UserSession = { name: cleanName, password };
    localStorage.setItem(USER_KEY, JSON.stringify(session));
    return session;
}

export function logoutUser(): void {
    localStorage.removeItem(USER_KEY);
}

export function getSavedTheme(): ThemeMode {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
}

export function applyTheme(mode: ThemeMode): void {
    document.documentElement.dataset.theme = mode;
    localStorage.setItem(THEME_KEY, mode);
}
