import { occursOnDate, timeToMinutes } from './booking-logic';
import { Booking, Room } from './types';

const MONTHS_RU = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
    ];

const WEEKDAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const START_HOUR = 8;
const END_HOUR = 23;
const HOUR_HEIGHT_PX = 38;

function formatYmd(year: number, monthIndex: number, day: number): string {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getBookingsForDate(bookings: Booking[], dateStr: string): Booking[] {
    return bookings.filter((b) => occursOnDate(b, dateStr));
}

export function renderCalendarPanel(params: {
    year: number;
    month: number;
    selectedDate: string;
    rooms: Room[];
    activeRoomIds: string[];
    bookings: Booking[];
    onSelectDate: (dateStr: string) => void;
    onToggleRoom: (roomId: string) => void;
    }): void {
    const {
        year,
        month,
        selectedDate,
        rooms,
        activeRoomIds,
        bookings,
        onSelectDate,
        onToggleRoom,
    } = params;

    const titleEl = document.getElementById('cal-month-title');
    const gridEl = document.getElementById('cal-grid');
    const dayTitleEl = document.getElementById('cal-day-title');
    const outlookEl = document.getElementById('outlook-schedule');

    if (!titleEl || !gridEl || !dayTitleEl || !outlookEl) return;

    // Фильтруем бронирования только по выбранным в календаре аудиториям
    const filteredBookings = bookings.filter((b) => activeRoomIds.includes(b.roomId));

    titleEl.textContent = `${MONTHS_RU[month]} ${year}`;
    gridEl.replaceChildren();

    for (const wd of WEEKDAYS_RU) {
        const head = document.createElement('div');
        head.className = 'cal-weekday';
        head.textContent = wd;
        gridEl.append(head);
    }

    const firstDay = new Date(year, month, 1);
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
        const dayBookings = getBookingsForDate(filteredBookings, dateStr);

        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'cal-cell';
        if (dateStr === todayStr) cell.classList.add('is-today');
        if (dateStr === selectedDate) cell.classList.add('is-selected');

        const num = document.createElement('span');
        num.className = 'cal-day-num';
        num.textContent = String(day);
        cell.append(num);

        if (dayBookings.length > 0) {
        const dots = document.createElement('div');
        dots.className = 'cal-dots';
        const uniqueRooms = Array.from(new Set(dayBookings.map((b) => b.roomId)));
        for (const rId of uniqueRooms) {
            const dot = document.createElement('span');
            dot.className = `cal-dot room-dot-${rId}`;
            dots.append(dot);
        }
        cell.append(dots);
        }

        cell.addEventListener('click', () => onSelectDate(dateStr));
        gridEl.append(cell);
    }

    // Заголовок и панель выбора аудиторий для наложения
    dayTitleEl.textContent = `Расписание на ${selectedDate}`;
    outlookEl.replaceChildren();

    const filterBar = document.createElement('div');
    filterBar.className = 'cal-room-toggles';

    for (const room of rooms) {
        const label = document.createElement('label');
        const isChecked = activeRoomIds.includes(room.id);
        label.className = isChecked
        ? `cal-room-toggle room-color-${room.id} is-active`
        : 'cal-room-toggle';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = isChecked;
        checkbox.addEventListener('change', () => onToggleRoom(room.id));

        const dot = document.createElement('span');
        dot.className = `cal-dot room-dot-${room.id}`;

        const text = document.createElement('span');
        text.textContent = room.name
        .replace('Переговорная ', '')
        .replace('Конференц-зал ', '')
        .replace('Зум-комната ', '');

        label.append(checkbox, dot, text);
        filterBar.append(label);
    }

    outlookEl.append(filterBar);

    const activeRooms = rooms.filter((r) => activeRoomIds.includes(r.id));
    if (activeRooms.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'empty-state';
        emptyMsg.textContent = 'Выберите хотя бы одну аудиторию выше, чтобы увидеть занятость.';
        outlookEl.append(emptyMsg);
        return;
    }

    // Единая временная шкала Outlook с наложением выбранных аудиторий
    const totalHours = END_HOUR - START_HOUR + 1;
    const totalHeight = totalHours * HOUR_HEIGHT_PX;

    const timeline = document.createElement('div');
    timeline.className = 'outlook-overlay-grid';

    const timeCol = document.createElement('div');
    timeCol.className = 'outlook-time-col';

    const corner = document.createElement('div');
    corner.className = 'outlook-col-header';
    corner.textContent = 'Время';
    timeCol.append(corner);

    const timeBody = document.createElement('div');
    timeBody.className = 'outlook-time-body';
    timeBody.style.height = `${totalHeight}px`;

    for (let h = START_HOUR; h <= END_HOUR; h++) {
        const label = document.createElement('div');
        label.className = 'outlook-hour-label';
        label.style.height = `${HOUR_HEIGHT_PX}px`;
        label.textContent = `${String(h).padStart(2, '0')}:00`;
        timeBody.append(label);
    }
    timeCol.append(timeBody);
    timeline.append(timeCol);

    // Общая область наложения событий выбранных аудиторий
    const stageCol = document.createElement('div');
    stageCol.className = 'outlook-stage-col';

    const stageHeader = document.createElement('div');
    stageHeader.className = 'outlook-col-header';
    stageHeader.textContent =
        activeRooms.length === 1
        ? activeRooms[0].name
        : `Наложение аудиторий (${activeRooms.length})`;
    stageCol.append(stageHeader);

    const track = document.createElement('div');
    track.className = 'outlook-track';
    track.style.height = `${totalHeight}px`;

    for (let h = START_HOUR; h <= END_HOUR; h++) {
        const slotLine = document.createElement('div');
        slotLine.className = 'outlook-grid-line';
        slotLine.style.height = `${HOUR_HEIGHT_PX}px`;
        track.append(slotLine);
    }

    const dayBookings = getBookingsForDate(filteredBookings, selectedDate);
    const roomIndexMap = new Map(activeRooms.map((r, idx) => [r.id, idx]));
    const totalSelected = activeRooms.length;

    for (const ev of dayBookings) {
        const effectiveStart =
        ev.repeatMode === 'continuous' && ev.startDate < selectedDate ? '08:00' : ev.startTime;
        const effectiveEnd =
        ev.repeatMode === 'continuous' && ev.endDate > selectedDate ? '23:59' : ev.endTime;

        const startMin = Math.max(START_HOUR * 60, timeToMinutes(effectiveStart));
        const endMin = Math.min((END_HOUR + 1) * 60, timeToMinutes(effectiveEnd));
        if (endMin <= startMin) continue;

        const topPx = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;
        const heightPx = Math.max(24, ((endMin - startMin) / 60) * HOUR_HEIGHT_PX);

        // Каскадное наложение слоёв: каждая аудитория чуть сдвинута, чтобы перекрывающиеся слои читались
        const layerIdx = roomIndexMap.get(ev.roomId) ?? 0;
        const stepOffset = totalSelected > 1 ? Math.min(18, Math.floor(42 / totalSelected)) : 0;
        const leftPct = layerIdx * stepOffset;
        const rightPct = (totalSelected - 1 - layerIdx) * stepOffset;

        const roomObj = activeRooms.find((r) => r.id === ev.roomId);
        const shortRoom = (roomObj?.name ?? ev.roomId)
        .replace('Переговорная ', '')
        .replace('Конференц-зал ', '')
        .replace('Зум-комната ', '');

        const block = document.createElement('div');
        block.className = `outlook-event outlook-overlay-event room-color-${ev.roomId} room-border-${ev.roomId}`;
        block.style.top = `${topPx}px`;
        block.style.height = `${heightPx}px`;
        block.style.left = `calc(${leftPct}% + 4px)`;
        block.style.right = `calc(${rightPct}% + 4px)`;
        block.style.zIndex = String(2 + layerIdx);
        block.title = `[${shortRoom}] ${ev.startTime}–${ev.endTime} • ${ev.title} (${ev.userName})`;

        const evTime = document.createElement('div');
        evTime.className = 'outlook-event-time';
        evTime.textContent = `${shortRoom} · ${ev.startTime}–${ev.endTime}`;

        const evTitle = document.createElement('div');
        evTitle.className = 'outlook-event-title';
        evTitle.textContent = `${ev.title} (${ev.userName})`;

        block.append(evTime, evTitle);
        track.append(block);
    }

    stageCol.append(track);
    timeline.append(stageCol);
    outlookEl.append(timeline);
}
