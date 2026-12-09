import { Booking, BookingSource, CreateBookingInput, Room } from './types';

export const API_BASE_URL = 'https://6b19467b024dcaf4a4c20b83.mockapi.io/bookings';

const STORAGE_KEY = 'meeting_rooms_db_v1';

export const ROOMS: Room[] = [
    { id: 'alpha', name: 'Переговорная «Альфа»', capacity: 4, equipment: 'ТВ, маркерная доска' },
    { id: 'beta', name: 'Конференц-зал «Бета»', capacity: 12, equipment: 'Проектор, ВКС, микрофоны' },
    { id: 'gamma', name: 'Зум-комната «Гамма»', capacity: 2, equipment: 'Кольцевой свет, шумоизоляция' },
];

const sleep = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

function normalizeBooking(raw: Record<string, unknown>): Booking {
    const fallbackDate = typeof raw.date === 'string' ? raw.date : '2026-12-10';
    const mode = raw.repeatMode;
    const repeatMode =
        mode === 'weekdays' || mode === 'custom' || mode === 'continuous' ? mode : 'continuous';
    const weekdays = Array.isArray(raw.weekdays)
        ? raw.weekdays.map(Number).filter((n) => n >= 0 && n <= 6)
        : [];

    return {
        id: String(raw.id ?? ''),
        roomId: String(raw.roomId ?? 'alpha'),
        userName: String(raw.userName ?? ''),
        title: String(raw.title ?? ''),
        comment: typeof raw.comment === 'string' ? raw.comment : '',
        startDate: typeof raw.startDate === 'string' ? raw.startDate : fallbackDate,
        endDate: typeof raw.endDate === 'string' ? raw.endDate : fallbackDate,
        startTime: String(raw.startTime ?? '10:00'),
        endTime: String(raw.endTime ?? '11:00'),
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
            const data: Record<string, unknown>[] = await res.json();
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
        return raw ? (JSON.parse(raw) as Record<string, unknown>[]).map(normalizeBooking) : [];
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
