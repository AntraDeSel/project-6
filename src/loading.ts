import { ROOMS } from './api';
import { AppState, BookingSource } from './types';

export async function initApp(
    source: BookingSource,
    publish: (state: AppState) => void
): Promise<void> {
    publish({ status: 'loading' });
    try {
        const bookings = await source.load();
        publish({ status: 'ready', rooms: ROOMS, bookings });
    } catch {
        publish({
            status: 'error',
            message: 'Сбой сети. Не удалось загрузить расписание переговорных.',
        });
    }
}
