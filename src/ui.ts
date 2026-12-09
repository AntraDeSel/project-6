import { AppState, Booking, CreateBookingInput, Room } from './types';

const viewLoading = document.getElementById('view-loading')!;
const viewError = document.getElementById('view-error')!;
const viewReady = document.getElementById('view-ready')!;

const loadErrorText = document.getElementById('load-error-text')!;
const toastEl = document.getElementById('toast-error')!;
const sourceBadge = document.getElementById('source-badge')!;

const roomSelect = document.getElementById('roomId') as HTMLSelectElement;
const filterSelect = document.getElementById('room-filter') as HTMLSelectElement;
const dateInput = document.getElementById('date') as HTMLInputElement;

const countEl = document.getElementById('bookings-count')!;
const emptyEl = document.getElementById('empty-state')!;
const listEl = document.getElementById('booking-list')!;

export function initStaticControls(rooms: Room[], isRemoteApi: boolean): void {
    sourceBadge.textContent = isRemoteApi ? 'REST API (MockAPI)' : 'LocalStorage БД';
    dateInput.value = new Date().toISOString().slice(0, 10);

    roomSelect.replaceChildren();
    filterSelect.length = 1; // оставляем первый пункт "Все переговорные"

    for (const room of rooms) {
        roomSelect.add(new Option(`${room.name} (до ${room.capacity} чел. • ${room.equipment})`, room.id));
        filterSelect.add(new Option(room.name, room.id));
    }
}

export function showErrorToast(message: string): void {
    toastEl.textContent = message;
    toastEl.classList.toggle('visible', Boolean(message));
}

export function readBookingForm(form: HTMLFormElement): CreateBookingInput {
    const fd = new FormData(form);
    return {
        roomId: String(fd.get('roomId') ?? ''),
        title: String(fd.get('title') ?? '').trim(),
        userName: String(fd.get('userName') ?? '').trim(),
        date: String(fd.get('date') ?? ''),
        startTime: String(fd.get('startTime') ?? ''),
    endTime: String(fd.get('endTime') ?? ''),
    };
}

export function renderScreen(state: AppState, selectedRoomId: string): void {
    viewLoading.hidden = state.status !== 'loading';
    viewError.hidden = state.status !== 'error';
    viewReady.hidden = state.status !== 'ready';

    if (state.status === 'error') {
        loadErrorText.textContent = state.message;
        return;
    }

    if (state.status !== 'ready') return;

    const roomById = new Map(state.rooms.map((r) => [r.id, r.name]));
    const visible =
        selectedRoomId === 'all'
            ? state.bookings
            : state.bookings.filter((b) => b.roomId === selectedRoomId);

    countEl.textContent = String(visible.length);
    emptyEl.hidden = visible.length > 0;
    listEl.replaceChildren(...visible.map((b) => createBookingItem(b, roomById.get(b.roomId))));
}

function createBookingItem(booking: Booking, roomName?: string): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'booking-item';

    const info = document.createElement('div');
    info.className = 'booking-info';

    const top = document.createElement('div');
    top.className = 'booking-top';

    const roomTag = document.createElement('span');
    roomTag.className = 'room-tag';
    roomTag.textContent = roomName ?? booking.roomId;

    const timeTag = document.createElement('span');
    timeTag.className = 'time-tag';
    timeTag.textContent = `${booking.date} · ${booking.startTime}–${booking.endTime}`;

    top.append(roomTag, timeTag);

    const title = document.createElement('div');
    title.className = 'booking-title';
    title.textContent = booking.title;

    const author = document.createElement('div');
    author.className = 'booking-author';
    author.textContent = `Организатор: ${booking.userName}`;

    info.append(top, title, author);

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-danger';
    cancelBtn.dataset.deleteId = booking.id;
    cancelBtn.textContent = 'Отменить';

    li.append(info, cancelBtn);
    return li;
}
