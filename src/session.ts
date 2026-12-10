import { ThemeMode, UserSession } from './types';

const USER_KEY = 'meeting_rooms_user_v1';
const ACCOUNTS_KEY = 'meeting_rooms_accounts_v1';
const THEME_KEY = 'meeting_rooms_theme_v1';

interface StoredAccount {
    userId: string;
    name: string;
    password: string;
}

// Зафиксированная учётная запись администратора
const ADMIN_ACCOUNT: StoredAccount = {
    userId: 'user_тыры-пыры',
    name: 'Тыры-пыры',
    password: '123123',
};

export function buildUserId(name: string): string {
    return `user_${name.trim().toLowerCase().replace(/\s+/g, '_')}`;
}

function loadAccounts(): StoredAccount[] {
    let stored: StoredAccount[] = [];
    try {
        const raw = localStorage.getItem(ACCOUNTS_KEY);
        if (raw) {
            const parsed: unknown = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                stored = parsed as StoredAccount[];
            }
        }
    } catch {
        stored = [];
    }

    // Убеждаемся, что учётная запись «Тыры-пыры» всегда существует и защищена вашим паролем
    const withoutAdmin = stored.filter(
        (acc) => acc.name.trim().toLowerCase() !== ADMIN_ACCOUNT.name.toLowerCase()
    );
    return [ADMIN_ACCOUNT, ...withoutAdmin];
}

function saveAccounts(accounts: StoredAccount[]): void {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function getSavedUser(): UserSession | null {
    try {
        const raw = localStorage.getItem(USER_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<UserSession>;
        if (typeof parsed.name === 'string' && parsed.name.trim()) {
            const cleanName = parsed.name.trim();
            const isAdmin = cleanName.toLowerCase() === ADMIN_ACCOUNT.name.toLowerCase();
            if (isAdmin && parsed.password !== ADMIN_ACCOUNT.password) {
                localStorage.removeItem(USER_KEY);
                return null;
            }
            return {
                userId: typeof parsed.userId === 'string' && parsed.userId.trim()
                    ? parsed.userId.trim()
                    : buildUserId(cleanName),
                name: isAdmin ? ADMIN_ACCOUNT.name : cleanName,
                password: String(parsed.password ?? ''),
            };
        }
        return null;
    } catch {
        return null;
    }
}

export function loginUser(name: string, password: string): UserSession {
    const cleanName = name.trim();
    if (!cleanName) {
        throw new Error('Введите ваше имя для входа или регистрации.');
    }
    if (password.trim().length < 4) {
        throw new Error('Пароль должен содержать минимум 4 символа.');
    }

    const normalizedKey = cleanName.toLowerCase();
    const accounts = loadAccounts();
    const existing = accounts.find((acc) => acc.name.trim().toLowerCase() === normalizedKey);

    let session: UserSession;

    if (existing) {
        if (existing.password !== password) {
            throw new Error('Неверный пароль для этого имени пользователя.');
        }
        session = {
            userId: existing.userId,
            name: existing.name,
            password: existing.password,
        };
    } else {
        const newAccount: StoredAccount = {
            userId: buildUserId(cleanName),
            name: cleanName,
            password,
        };
        saveAccounts([...accounts, newAccount]);
        session = { ...newAccount };
    }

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
