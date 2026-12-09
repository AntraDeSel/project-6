import { Booking, CreateBookingInput } from './types';

/** Переводит дату "YYYY-MM-DD" и время "HH:MM" в единую временную метку (мс) */
export function toTimestamp(dateStr: string, timeStr: string): number {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return NaN;
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(timeStr.trim())) return NaN;

    const ts = Date.parse(`${dateStr.trim()}T${timeStr.trim()}:00`);
    return ts;
}

export function isOverlapping(startA: number, endA: number, startB: number, endB: number): boolean {
    return startA < endB && endA > startB;
}

export function validateBooking(input: CreateBookingInput, existing: Booking[]): void {
    if (!input.roomId) throw new Error('Выберите переговорную.');
    if (!input.userName.trim()) throw new Error('Укажите ваше имя.');
    if (!input.title.trim()) throw new Error('Укажите тему встречи.');
    if (!input.startDate || !input.endDate) throw new Error('Укажите даты начала и окончания.');

    const startTs = toTimestamp(input.startDate, input.startTime);
    const endTs = toTimestamp(input.endDate, input.endTime);

    if (Number.isNaN(startTs) || Number.isNaN(endTs)) {
        throw new Error('Некорректный формат даты или времени.');
    }

    if (input.endDate < input.startDate) {
        throw new Error('Дата окончания не может быть раньше даты начала.');
    }

    if (startTs >= endTs) {
        throw new Error('Момент окончания должен быть позже момента начала.');
    }

    const conflict = existing
        .filter((b) => b.roomId === input.roomId)
        .find((b) =>
        isOverlapping(
            startTs,
            endTs,
            toTimestamp(b.startDate, b.startTime),
            toTimestamp(b.endDate, b.endTime)
        )
        );

    if (conflict) {
        const period =
        conflict.startDate === conflict.endDate
            ? `${conflict.startDate} с ${conflict.startTime} до ${conflict.endTime}`
            : `с ${conflict.startDate} (${conflict.startTime}) по ${conflict.endDate} (${conflict.endTime})`;

        throw new Error(
        `Аудитория занята ${period} — ${conflict.userName}: «${conflict.title}».`
        );
    }
    }

    export function sortBookings(bookings: Booking[]): Booking[] {
    return [...bookings].sort(
        (a, b) => toTimestamp(a.startDate, a.startTime) - toTimestamp(b.startDate, b.startTime)
    );
}
