import { Booking, CreateBookingInput } from './types';

export function timeToMinutes(time: string): number {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
    if (!match) return NaN;
    return Number(match[1]) * 60 + Number(match[2]);
}

export function isOverlapping(startA: number, endA: number, startB: number, endB: number): boolean {
    return startA < endB && endA > startB;
}

export function validateBooking(input: CreateBookingInput, existing: Booking[]): void {
    if (!input.roomId) throw new Error('Выберите переговорную.');
    if (!input.userName.trim()) throw new Error('Укажите ваше имя.');
    if (!input.title.trim()) throw new Error('Укажите тему встречи.');
    if (!input.date) throw new Error('Выберите дату бронирования.');

    const start = timeToMinutes(input.startTime);
    const end = timeToMinutes(input.endTime);

    if (Number.isNaN(start) || Number.isNaN(end)) {
        throw new Error('Некорректный формат времени.');
    }
    if (start >= end) {
        throw new Error('Время окончания должно быть позже времени начала.');
    }

    const conflict = existing
        .filter((b) => b.roomId === input.roomId && b.date === input.date)
        .find((b) => isOverlapping(start, end, timeToMinutes(b.startTime), timeToMinutes(b.endTime)));

    if (conflict) {
        throw new Error(
        `Переговорная занята с ${conflict.startTime} до ${conflict.endTime} (${conflict.userName}: «${conflict.title}»).`
        );
    }
}

export function sortBookings(bookings: Booking[]): Booking[] {
    return [...bookings].sort((a, b) => {
        const dateDiff = a.date.localeCompare(b.date);
        if (dateDiff !== 0) return dateDiff;
        return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    });
}
