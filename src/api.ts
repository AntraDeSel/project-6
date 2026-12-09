import { Booking, BookingSource, CreateBookingInput, Room } from './types';

// Укажите здесь адрес вашего ресурса из MockAPI.io (как в практике 4.2 / 5.2),
// например: 'https://mockapi.io'
// Если оставить строку пустой '', используется встроенное хранилище localStorage.
export const API_BASE_URL = 'https://6b19467b024dcaf4a4c20b83.mockapi.io/bookings';

const STORAGE_KEY = 'meeting_rooms_db_v1';

export const ROOMS: Room[] = [
    { id: 'alpha', name: 'Переговорная «Альфа»', capacity: 4, equipment: 'ТВ, маркерная доска' },
    { id: 'beta', name: 'Конференц-зал «Бета»', capacity: 12, equipment: 'Проектор, ВКС, микрофоны' },
    { id: 'gamma', name: 'Зум-комната «Гамма»', capacity: 2, equipment: 'Кольцевой свет, шумоизоляция' },
];

const sleep = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

export function createBookingApi(baseUrl = API_BASE_URL): BookingSource {
  // Режим реального REST API (MockAPI)
    if (baseUrl.trim() !== '') {
        return {
            async load(): Promise<Booking[]> {
                const res = await fetch(baseUrl);
                if (!res.ok) throw new Error(`Ошибка сервера: ${res.status}`);
                return res.json();
            },
            async create(input: CreateBookingInput): Promise<Booking> {
                const res = await fetch(baseUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(input),
                });
                if (!res.ok) throw new Error('Не удалось сохранить бронь на сервере');
                return res.json();
            },
            async remove(id: string): Promise<void> {
                const res = await fetch(`${baseUrl}/${id}`, { method: 'DELETE' });
                if (!res.ok) throw new Error('Не удалось отменить бронь на сервере');
            },
        };
    }

  // Режим локальной БД (localStorage) с имитацией сети
    const readDb = (): Booking[] => {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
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
        async remove(id: string): Promise<void> {
            await sleep(200);
            writeDb(readDb().filter((item) => item.id !== id));
        },
    };
}
