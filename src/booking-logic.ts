import { Booking, CreateBookingInput } from './types';

export function getLocalDateString(yearsOffset = 0): string {
    const d = new Date();
    d.setFullYear(d.getFullYear() + yearsOffset);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function toTimestamp(dateStr: string, timeStr: string): number {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!dateMatch || !timeMatch) return NaN;

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]) - 1;
    const day = Number(dateMatch[3]);
    const hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2]);

    const date = new Date(year, month, day, hours, minutes, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
        return NaN;
    }
    return date.getTime();
    }

export function isOverlapping(startA: number, endA: number, startB: number, endB: number): boolean {
    return startA < endB && endA > startB;
}

/** Проверяет, свободна ли конкретная переговорная на указанный период дат и времени */
export function isRoomAvailable(
    roomId: string,
    startDate: string,
    endDate: string,
    startTime: string,
    endTime: string,
    existing: Booking[],
    ignoreBookingId?: string
    ): boolean {
    const startTs = toTimestamp(startDate, startTime);
    const endTs = toTimestamp(endDate, endTime);

    // Если дата или время ещё не дописаны полностью, не блокируем выбор
    if (Number.isNaN(startTs) || Number.isNaN(endTs) || startTs >= endTs) {
        return true;
    }

    return !existing
        .filter((b) => b.roomId === roomId && b.id !== ignoreBookingId)
        .some((b) =>
        isOverlapping(
            startTs,
            endTs,
            toTimestamp(b.startDate, b.startTime),
            toTimestamp(b.endDate, b.endTime)
        )
        );
}

export function validateBooking(
    input: CreateBookingInput,
    existing: Booking[],
    ignoreBookingId?: string
    ): void {
    if (!input.roomId) throw new Error('Выберите переговорную.');
    if (!input.userName.trim()) throw new Error('Укажите ваше имя.');
    if (!input.title.trim()) throw new Error('Укажите тему встречи.');
    if (!input.startDate || !input.endDate) throw new Error('Укажите даты начала и окончания.');

    const startTs = toTimestamp(input.startDate, input.startTime);
    const endTs = toTimestamp(input.endDate, input.endTime);

    if (Number.isNaN(startTs) || Number.isNaN(endTs)) {
        throw new Error('Введите корректное время в формате ЧЧ:ММ (от 00:00 до 23:59).');
    }

    const todayStr = getLocalDateString(0);
    const maxDateStr = getLocalDateString(5);

    if (input.startDate < todayStr || startTs < Date.now()) {
        throw new Error('Нельзя забронировать переговорную в прошлом.');
    }

    if (input.startDate > maxDateStr || input.endDate > maxDateStr) {
        throw new Error(`Бронирование доступно только на ближайшие 5 лет (до ${maxDateStr}).`);
    }

    if (input.endDate < input.startDate) {
        throw new Error('Дата окончания не может быть раньше даты начала.');
    }

    if (startTs >= endTs) {
        throw new Error('Момент окончания должен быть позже момента начала.');
    }

    const conflict = existing
        .filter((b) => b.roomId === input.roomId && b.id !== ignoreBookingId)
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
