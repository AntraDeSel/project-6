import { Booking, Room } from './types';

const MONTHS_RU = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

const WEEKDAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function formatYmd(year: number, monthIndex: number, day: number): string {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Возвращает бронирования, затрагивающие конкретный день YYYY-MM-DD */
export function getBookingsForDate(bookings: Booking[], dateStr: string): Booking[] {
    return bookings.filter((b) => b.startDate <= dateStr && dateStr <= b.endDate);
}

export function renderCalendarPanel(params: {
    year: number;
    month: number; // 0..11
    selectedDate: string;
    rooms: Room[];
    bookings: Booking[];
    onSelectDate: (dateStr: string) => void;
    }): void {
    const { year, month, selectedDate, rooms, bookings, onSelectDate } = params;

    const titleEl = document.getElementById('cal-month-title');
    const gridEl = document.getElementById('cal-grid');
    const dayTitleEl = document.getElementById('cal-day-title');
    const dayDetailsEl = document.getElementById('cal-day-details');

    if (!titleEl || !gridEl || !dayTitleEl || !dayDetailsEl) return;

    titleEl.textContent = `${MONTHS_RU[month]} ${year}`;
    gridEl.replaceChildren();

    // Заголовки дней недели (Пн–Вс)
    for (const wd of WEEKDAYS_RU) {
        const head = document.createElement('div');
        head.className = 'cal-weekday';
        head.textContent = wd;
        gridEl.append(head);
    }

    const firstDay = new Date(year, month, 1);
    // Преобразуем JS-день (0=Вс..6=Сб) в формат Пн=0..Вс=6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = new Date().toISOString().slice(0, 10);

    for (let i = 0; i < startOffset; i++) {
        const blank = document.createElement('div');
        blank.className = 'cal-cell cal-blank';
        gridEl.append(blank);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = formatYmd(year, month, day);
        const dayBookings = getBookingsForDate(bookings, dateStr);

        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'cal-cell';
        if (dateStr === todayStr) cell.classList.add('is-today');
        if (dateStr === selectedDate) cell.classList.add('is-selected');

        const num = document.createElement('span');
        num.className = 'cal-day-num';
        num.textContent = String(day);
        cell.append(num);

        // Цветные индикаторы занятых переговорных в этот день
        if (dayBookings.length > 0) {
        const dots = document.createElement('div');
        dots.className = 'cal-dots';

        const uniqueRoomIds = Array.from(new Set(dayBookings.map((b) => b.roomId)));
        for (const rId of uniqueRoomIds) {
            const dot = document.createElement('span');
            dot.className = `cal-dot room-dot-${rId}`;
            dots.append(dot);
        }
        cell.append(dots);
        }

        cell.addEventListener('click', () => onSelectDate(dateStr));
        gridEl.append(cell);
    }

    // Детализация выбранного дня по каждой переговорной
    dayTitleEl.textContent = `Занятость на ${selectedDate}`;
    dayDetailsEl.replaceChildren();

    const selectedDayBookings = getBookingsForDate(bookings, selectedDate);

    for (const room of rooms) {
        const roomBookings = selectedDayBookings.filter((b) => b.roomId === room.id);

        const card = document.createElement('div');
        card.className = `cal-room-card room-border-${room.id}`;

        const header = document.createElement('div');
        header.className = 'cal-room-header';

        const badge = document.createElement('span');
        badge.className = `room-tag room-color-${room.id}`;
        badge.textContent = room.name;

        const status = document.createElement('span');
        status.className = roomBookings.length === 0 ? 'status-free' : 'status-busy';
        status.textContent =
        roomBookings.length === 0 ? 'Свободна весь день' : `Броней: ${roomBookings.length}`;

        header.append(badge, status);
        card.append(header);

        if (roomBookings.length > 0) {
        const list = document.createElement('ul');
        list.className = 'cal-slot-list';

        for (const b of roomBookings) {
            const li = document.createElement('li');
            const range =
            b.startDate === b.endDate
                ? `${b.startTime}–${b.endTime}`
                : `${b.startDate} ${b.startTime} → ${b.endDate} ${b.endTime}`;
            li.textContent = `${range} • «${b.title}» (${b.userName})`;
            list.append(li);
        }
        card.append(list);
        }

        dayDetailsEl.append(card);
    }
}
