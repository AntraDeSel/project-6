import { Booking, CreateBookingInput } from './types';

/** Переводит время "HH:MM" в минуты от начала суток. Возвращает NaN при ошибке. */
export function timeToMinutes(time: string): number {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
    if (!match) return NaN;
    return Number(match[1]) * 60 + Number(match[2]);
}

/** Проверяет, пересекаются ли два временных интервала [startA, endA) и [startB, endB) */
export function isOverlapping(
    startA: number,
    endA: number,
    startB: number,
    endB: number
): boolean {
    return startA < endB && endA > startB;
}

/** Валидация данных и проверка конфликтов по конкретной переговорной */
export function validateBooking(
    input: CreateBookingInput,
    existingBookings: Booking[]
): void {
    if (!input.roomId.trim()) {
        throw new Error('Выберите переговорную комнату.');
    }
    if (!input.userName.trim()) {
        throw new Error('Укажите имя бронирующего.');
    }

    const start = timeToMinutes(input.startTime);
    const end = timeToMinutes(input.endTime);

    if (Number.isNaN(start) || Number.isNaN(end)) {
    throw new Error('Некорректный формат времени (используйте ЧЧ:ММ).');
    }
    if (start >= end) {
        throw new Error('Время окончания должно быть позже времени начала.');
    }

  // Фильтрация бронирований только для выбранной комнаты и поиск пересечений
    const hasConflict = existingBookings
        .filter((b) => b.roomId === input.roomId)
        .some((b) => isOverlapping(start, end, timeToMinutes(b.startTime), timeToMinutes(b.endTime)));

    if (hasConflict) {
        throw new Error('Выбранное время пересекается с уже существующим бронированием.');
    }
}

/** Создаёт новую бронь и возвращает обновлённый отсортированный список */
export function addBooking(
    input: CreateBookingInput,
    existingBookings: Booking[]
    ): Booking[] {
    validateBooking(input, existingBookings);

    const newBooking: Booking = {
        ...input,
        userName: input.userName.trim(),
        id: crypto.randomUUID(),
    };

    return [...existingBookings, newBooking].sort(
        (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
    );
}

/** Отменяет бронирование по ID */
    export function removeBooking(bookingId: string, existingBookings: Booking[]): Booking[] {
    return existingBookings.filter((b) => b.id !== bookingId);
    }
