import { buildUserId } from './session';
import { Booking, BookingSource, CreateBookingInput, Room } from './types';

export const API_BASE_URL = 'https://6b19467b024dcaf4a4c20b83.mockapi.io/bookings';

const STORAGE_KEY = 'meeting_rooms_db_v1';

export const ROOMS: Room[] = [
    { id: 'alpha', name: 'Переговорная «Альфа»', capacity: 4, equipment: 'ТВ, маркерная доска' },
    { id: 'beta', name: 'Конференц-зал «Бета»', capacity: 12, equipment: 'Проектор, ВКС, микрофоны' },
    { id: 'gamma', name: 'Зум-комната «Гамма»', capacity: 2, equipment: 'Кольцевой свет, шумоизоляция' },
];

const VALID_ROOM_IDS = new Set(ROOMS.map((r) => r.id));

const sleep = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

function normalizeBooking(raw: unknown): Booking {
    if (!raw || typeof raw !== 'object') {
        throw new Error('Сервер вернул некорректный формат записи бронирования.');
    }

    const item = raw as Record<string, unknown>;
    const id = typeof item.id === 'string' || typeof item.id === 'number' ? String(item.id).trim() : '';
    const roomId = typeof item.roomId === 'string' ? item.roomId.trim() : '';
    const userName = typeof item.userName === 'string' ? item.userName.trim() : '';
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const startDate =
        typeof item.startDate === 'string' && item.startDate.trim()
            ? item.startDate.trim()
            : typeof item.date === 'string'
                ? item.date.trim()
                : '';
    const endDate =
        typeof item.endDate === 'string' && item.endDate.trim()
            ? item.endDate.trim()
            : startDate;
    const startTime = typeof item.startTime === 'string' ? item.startTime.trim() : '';
    const endTime = typeof item.endTime === 'string' ? item.endTime.trim() : '';

    if (!id || !roomId || !VALID_ROOM_IDS.has(roomId) || !userName || !title || !startDate || !endDate || !startTime || !endTime) {
        throw new Error('Сервер вернул неполные или повреждённые данные бронирования.');
    }

    const userId =
        typeof item.userId === 'string' && item.userId.trim()
            ? item.userId.trim()
            : buildUserId(userName);

    const mode = item.repeatMode;
    const repeatMode =
        mode === 'weekdays' || mode === 'custom' || mode === 'continuous' ? mode : 'continuous';
    const weekdays = Array.isArray(item.weekdays)
        ? item.weekdays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
        : [];

    return {
        id,
        roomId,
        userId,
        userName,
        title,
        comment: typeof item.comment === 'string' ? item.comment : '',
        startDate,
        endDate,
        startTime,
        endTime,
        repeatMode,
        weekdays,
    };
}

export function createBookingApi(baseUrl = API_BASE_URL): BookingSource {
    if (baseUrl.trim() !== '') {
        return {
            async load(): Promise<Booking[]> {
                const res = await fetch(baseUrl);
                if (!res.ok) throw new Error(`Ошибка сервера: ${res.status}`);
                const data: unknown = await res.json();
                if (!Array.isArray(data)) {
                    throw new Error('Некорректный формат списка бронирований от сервера.');
                }
                return data.map(normalizeBooking);
            },
            async create(input: CreateBookingInput): Promise<Booking> {
                const res = await fetch(baseUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(input),
                });
                if (!res.ok) throw new Error('Не удалось сохранить бронь на сервере');
                return normalizeBooking(await res.json());
            },
            async update(id: string, input: CreateBookingInput): Promise<Booking> {
                const res = await fetch(`${baseUrl}/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(input),
                });
                if (!res.ok) throw new Error('Не удалось обновить бронь на сервере');
                return normalizeBooking(await res.json());
            },
            async remove(id: string): Promise<void> {
                const res = await fetch(`${baseUrl}/${id}`, { method: 'DELETE' });
                if (!res.ok) throw new Error('Не удалось отменить бронь на сервере');
            },
        };
    }

    const readDb = (): Booking[] => {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(normalizeBooking) : [];
    };

    const writeDb = (items: Booking[]) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    };

    return {
        async load(): Promise<Booking[]> {
            await sleep(350);
            return readDb();
        },
        async create(input: CreateBookingInput): Promise<Booking> {
            await sleep(250);
            const created: Booking = { ...input, id: crypto.randomUUID() };
            writeDb([...readDb(), created]);
            return created;
        },
        async update(id: string, input: CreateBookingInput): Promise<Booking> {
            await sleep(250);
            const updated: Booking = { ...input, id };
            writeDb(readDb().map((item) => (item.id === id ? updated : item)));
            return updated;
        },
        async remove(id: string): Promise<void> {
            await sleep(200);
            writeDb(readDb().filter((item) => item.id !== id));
        },
    };
}
