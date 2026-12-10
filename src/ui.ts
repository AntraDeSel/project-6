import { canManageBooking, formatRepeatBadge, getLocalDateString, isAdminUser, isRoomAvailable } from './booking-logic';
import { AppState, Booking, CreateBookingInput, RepeatMode, Room, ThemeMode, UserSession } from './types';

const viewAuth = document.getElementById('view-auth');
const viewLoading = document.getElementById('view-loading');
const viewError = document.getElementById('view-error');
const viewReady = document.getElementById('view-ready');

const calendarToggleBtn = document.getElementById('calendar-toggle-btn');
const calendarSection = document.getElementById('calendar-section');
const userBadge = document.getElementById('user-badge');
const logoutBtn = document.getElementById('logout-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const authErrorEl = document.getElementById('auth-error');

const loadErrorText = document.getElementById('load-error-text');
const toastEl = document.getElementById('toast-error');
const sourceBadge = document.getElementById('source-badge');

const formHeading = document.getElementById('form-heading');
const submitBtn = document.getElementById('submit-btn') as HTMLButtonElement | null;
const cancelEditBtn = document.getElementById('cancel-edit-btn') as HTMLButtonElement | null;

const roomSelect = document.getElementById('roomId') as HTMLSelectElement | null;
const titleInput = document.getElementById('title') as HTMLInputElement | null;
const userNameInput = document.getElementById('userName') as HTMLInputElement | null;
const commentInput = document.getElementById('comment') as HTMLTextAreaElement | null;
const filterSelect = document.getElementById('room-filter') as HTMLSelectElement | null;
const startDateInput = document.getElementById('startDate') as HTMLInputElement | null;
const endDateInput = document.getElementById('endDate') as HTMLInputElement | null;
const startTimeInput = document.getElementById('startTime') as HTMLInputElement | null;
const endTimeInput = document.getElementById('endTime') as HTMLInputElement | null;

const repeatBlock = document.getElementById('repeat-block');
const repeatModeSelect = document.getElementById('repeatMode') as HTMLSelectElement | null;
const weekdaysPicker = document.getElementById('weekdays-picker');

const countEl = document.getElementById('bookings-count');
const emptyEl = document.getElementById('empty-state');
const listEl = document.getElementById('booking-list');

function getAllTimeSlots(): string[] {
    const slots: string[] = [];
    for (let totalMinutes = 0; totalMinutes < 24 * 60; totalMinutes += 30) {
        const hour = Math.floor(totalMinutes / 60);
        const min = totalMinutes % 60;
        slots.push(`${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
    }
    slots.push('23:59');
    return slots;
}

function initCustomTimeDropdown(inputId: 'startTime' | 'endTime', onSelectCallback: () => void): void {
    const input = document.getElementById(inputId) as HTMLInputElement | null;
    const menu = document.getElementById(`menu-${inputId}`);
    const toggleBtn = document.querySelector<HTMLButtonElement>(`[data-time-toggle="${inputId}"]`);
    if (!input || !menu || !toggleBtn) return;

    const slots = getAllTimeSlots();
    menu.replaceChildren(
        ...slots.map((slot) => {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'time-option';
            item.textContent = slot;
            item.addEventListener('click', () => {
                input.value = slot;
                menu.hidden = true;
                onSelectCallback();
            });
            return item;
        })
    );

    const openMenu = () => {
        document.querySelectorAll<HTMLElement>('.time-menu').forEach((m) => {
            if (m !== menu) m.hidden = true;
        });
        menu.hidden = false;
        const currentOpt = Array.from(menu.children).find((el) => el.textContent === input.value.trim());
        currentOpt?.scrollIntoView({ block: 'nearest' });
    };

    toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (menu.hidden) {
            openMenu();
        } else {
            menu.hidden = true;
        }
    });

    input.addEventListener('blur', () => {
        const raw = input.value.trim();
        const digitsOnly = /^(\d{1,2})(\d{2})$/.exec(raw);
        if (digitsOnly) {
            input.value = `${digitsOnly[1].padStart(2, '0')}:${digitsOnly[2]}`;
            onSelectCallback();
            return;
        }
        const colonFormat = /^(\d{1,2}):(\d{1,2})$/.exec(raw);
        if (colonFormat) {
            input.value = `${colonFormat[1].padStart(2, '0')}:${colonFormat[2].padStart(2, '0')}`;
            onSelectCallback();
        }
    });
}

function updateRepeatVisibility(): void {
    if (!startDateInput || !endDateInput || !repeatBlock || !repeatModeSelect || !weekdaysPicker) return;
    const isMultiDay = Boolean(startDateInput.value && endDateInput.value && endDateInput.value > startDateInput.value);
    repeatBlock.hidden = !isMultiDay;
    weekdaysPicker.hidden = !isMultiDay || repeatModeSelect.value !== 'custom';
}

function getSelectedWeekdays(): number[] {
    return Array.from(document.querySelectorAll<HTMLInputElement>('input[name="weekday"]:checked')).map((el) =>
        Number(el.value)
    );
}

function setSelectedWeekdays(days: number[]): void {
    document.querySelectorAll<HTMLInputElement>('input[name="weekday"]').forEach((el) => {
        el.checked = days.includes(Number(el.value));
    });
}

export function initStaticControls(
    rooms: Room[],
    isRemoteApi: boolean,
    onScheduleInputChange: () => void
): void {
    if (sourceBadge) {
        sourceBadge.textContent = isRemoteApi ? 'REST API (MockAPI)' : 'LocalStorage БД';
    }

    const today = getLocalDateString(0);
    const maxDate = getLocalDateString(5);

    if (startDateInput && endDateInput) {
        startDateInput.min = today;
        startDateInput.max = maxDate;
        startDateInput.value = today;

        endDateInput.min = today;
        endDateInput.max = maxDate;
        endDateInput.value = today;

        startDateInput.addEventListener('change', () => {
            endDateInput.min = startDateInput.value || today;
            if (endDateInput.value < startDateInput.value) {
                endDateInput.value = startDateInput.value;
            }
            updateRepeatVisibility();
            onScheduleInputChange();
        });

        endDateInput.addEventListener('change', () => {
            updateRepeatVisibility();
            onScheduleInputChange();
        });
    }

    repeatModeSelect?.addEventListener('change', () => {
        updateRepeatVisibility();
        onScheduleInputChange();
    });

    document.querySelectorAll<HTMLInputElement>('input[name="weekday"]').forEach((cb) => {
        cb.addEventListener('change', onScheduleInputChange);
    });

    initCustomTimeDropdown('startTime', onScheduleInputChange);
    initCustomTimeDropdown('endTime', onScheduleInputChange);

    document.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        if (!target.closest('.time-combo')) {
            document.querySelectorAll<HTMLElement>('.time-menu').forEach((m) => {
                m.hidden = true;
            });
        }
    });

    if (roomSelect) {
        roomSelect.replaceChildren();
        for (const room of rooms) {
            roomSelect.add(new Option(`${room.name} (до ${room.capacity} чел. • ${room.equipment})`, room.id));
        }
    }

    if (filterSelect) {
        filterSelect.length = 1;
        for (const room of rooms) {
            filterSelect.add(new Option(room.name, room.id));
        }
    }
}

export function updateRoomAvailability(
    rooms: Room[],
    bookings: Booking[],
    ignoreBookingId: string | null,
    isSubmitting = false
): void {
    if (!roomSelect || !startDateInput || !endDateInput || !startTimeInput || !endTimeInput) return;

    const candidate = {
        startDate: startDateInput.value,
        endDate: endDateInput.value,
        startTime: startTimeInput.value.trim(),
        endTime: endTimeInput.value.trim(),
        repeatMode: (repeatModeSelect?.value as RepeatMode) || 'continuous',
        weekdays: getSelectedWeekdays(),
    };

    const previousValue = roomSelect.value;
    let firstAvailableId = '';

    roomSelect.replaceChildren();

    for (const room of rooms) {
        const free = isRoomAvailable(room.id, candidate, bookings, ignoreBookingId ?? undefined);
        const label = free
            ? `${room.name} (до ${room.capacity} чел. • ${room.equipment})`
            : `${room.name} — Занята на выбранное расписание`;

        const option = new Option(label, room.id);
        option.disabled = !free;
        roomSelect.add(option);

        if (free && !firstAvailableId) {
            firstAvailableId = room.id;
        }
    }

    const selectedOption = Array.from(roomSelect.options).find((o) => o.value === previousValue);
    if (selectedOption && !selectedOption.disabled) {
        roomSelect.value = previousValue;
    } else if (firstAvailableId) {
        roomSelect.value = firstAvailableId;
    }

    if (submitBtn) {
        submitBtn.disabled = isSubmitting || firstAvailableId === '';
    }
}

export function updateThemeButton(mode: ThemeMode): void {
    if (!themeToggleBtn) return;
    themeToggleBtn.textContent = mode === 'dark' ? '☀️ Светлая тема' : '🌙 Тёмная тема';
}

export function setCalendarVisible(isOpen: boolean): void {
    if (calendarSection) calendarSection.hidden = !isOpen;
    if (calendarToggleBtn) {
        calendarToggleBtn.textContent = isOpen ? '✕ Скрыть календарь' : '📅 Календарь занятости';
    }
}

export function setFormDates(dateStr: string): void {
    const today = getLocalDateString(0);
    const safeDate = dateStr < today ? today : dateStr;
    if (startDateInput) startDateInput.value = safeDate;
    if (endDateInput) {
        endDateInput.min = safeDate;
        endDateInput.value = safeDate;
    }
    updateRepeatVisibility();
    titleInput?.focus();
}

export function renderAuth(user: UserSession | null, authError = ''): void {
    const isLoggedIn = user !== null;
    if (viewAuth) viewAuth.hidden = isLoggedIn;
    if (calendarToggleBtn) calendarToggleBtn.hidden = !isLoggedIn;
    if (userBadge) {
        userBadge.hidden = !isLoggedIn;
        if (user) {
            userBadge.textContent = isAdminUser(user) ? `👑 ${user.name} (админ)` : `👤 ${user.name}`;
        } else {
            userBadge.textContent = '';
        }
    }
    if (logoutBtn) logoutBtn.hidden = !isLoggedIn;
    if (authErrorEl) {
        authErrorEl.textContent = authError;
        authErrorEl.classList.toggle('visible', Boolean(authError));
    }
    if (!isLoggedIn) {
        if (viewLoading) viewLoading.hidden = true;
        if (viewError) viewError.hidden = true;
        if (viewReady) viewReady.hidden = true;
    } else if (userNameInput) {
        userNameInput.value = user.name;
        userNameInput.readOnly = true;
    }
}

export function fillFormForEdit(booking: Booking): void {
    if (roomSelect) roomSelect.value = booking.roomId;
    if (titleInput) titleInput.value = booking.title;
    if (userNameInput) {
        userNameInput.value = booking.userName;
        userNameInput.readOnly = true;
    }
    if (startDateInput) startDateInput.value = booking.startDate;
    if (endDateInput) {
        endDateInput.min = booking.startDate;
        endDateInput.value = booking.endDate;
    }
    if (repeatModeSelect) repeatModeSelect.value = booking.repeatMode;
    setSelectedWeekdays(booking.weekdays.length > 0 ? booking.weekdays : [3]);
    updateRepeatVisibility();
    if (startTimeInput) startTimeInput.value = booking.startTime;
    if (endTimeInput) endTimeInput.value = booking.endTime;
    if (commentInput) commentInput.value = booking.comment;
    if (formHeading) formHeading.textContent = 'Редактирование брони';
    if (submitBtn) submitBtn.textContent = 'Сохранить изменения';
    if (cancelEditBtn) cancelEditBtn.hidden = false;
}

export function resetFormMode(currentUser: UserSession | null): void {
    const today = getLocalDateString(0);
    if (titleInput) titleInput.value = '';
    if (userNameInput) {
        userNameInput.value = currentUser?.name ?? '';
        userNameInput.readOnly = true;
    }
    if (commentInput) commentInput.value = '';
    if (startDateInput) startDateInput.value = today;
    if (endDateInput) {
        endDateInput.min = today;
        endDateInput.value = today;
    }
    if (repeatModeSelect) repeatModeSelect.value = 'continuous';
    setSelectedWeekdays([3]);
    updateRepeatVisibility();
    if (startTimeInput) startTimeInput.value = '10:00';
    if (endTimeInput) endTimeInput.value = '11:00';
    if (formHeading) formHeading.textContent = 'Новая бронь';
    if (submitBtn) submitBtn.textContent = 'Забронировать';
    if (cancelEditBtn) cancelEditBtn.hidden = true;
}

export function showErrorToast(message: string): void {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.toggle('visible', Boolean(message));
}

export function readBookingForm(form: HTMLFormElement, currentUser: UserSession): CreateBookingInput {
    const fd = new FormData(form);
    const startDate = String(fd.get('startDate') ?? '');
    const endDate = String(fd.get('endDate') ?? '');
    const repeatMode =
        startDate === endDate ? 'continuous' : ((fd.get('repeatMode') as RepeatMode) || 'continuous');
    return {
        roomId: String(fd.get('roomId') ?? ''),
        userId: currentUser.userId,
        userName: currentUser.name,
        title: String(fd.get('title') ?? '').trim(),
        comment: String(fd.get('comment') ?? '').trim(),
        startDate,
        endDate,
        startTime: String(fd.get('startTime') ?? '').trim(),
        endTime: String(fd.get('endTime') ?? '').trim(),
        repeatMode,
        weekdays: repeatMode === 'custom' ? getSelectedWeekdays() : [],
    };
}

export function renderScreen(
    state: AppState,
    selectedRoomId: string,
    editingId: string | null,
    currentUser: UserSession | null
): void {
    if (viewLoading) viewLoading.hidden = state.status !== 'loading';
    if (viewError) viewError.hidden = state.status !== 'error';
    if (viewReady) viewReady.hidden = state.status !== 'ready';
    if (state.status === 'error') {
        if (loadErrorText) loadErrorText.textContent = state.message;
        return;
    }
    if (state.status !== 'ready') return;
    const roomById = new Map(state.rooms.map((r) => [r.id, r.name]));
    const visible =
        selectedRoomId === 'all'
            ? state.bookings
            : state.bookings.filter((b) => b.roomId === selectedRoomId);
    if (countEl) countEl.textContent = String(visible.length);
    if (emptyEl) emptyEl.hidden = visible.length > 0;
    if (listEl) {
        listEl.replaceChildren(
            ...visible.map((b) =>
                createBookingItem(b, roomById.get(b.roomId), b.id === editingId, canManageBooking(b, currentUser))
            )
        );
    }
}

function createBookingItem(
    booking: Booking,
    roomName?: string,
    isEditing = false,
    canManage = false
): HTMLLIElement {
    const li = document.createElement('li');
    li.className = isEditing
        ? `booking-item room-border-${booking.roomId} is-editing`
        : `booking-item room-border-${booking.roomId}`;

    const info = document.createElement('div');
    info.className = 'booking-info';

    const top = document.createElement('div');
    top.className = 'booking-top';

    const roomTag = document.createElement('span');
    roomTag.className = `room-tag room-color-${booking.roomId}`;
    roomTag.textContent = roomName ?? booking.roomId;

    const timeTag = document.createElement('span');
    timeTag.className = 'time-tag';
    timeTag.textContent =
        booking.startDate === booking.endDate
            ? `${booking.startDate} · ${booking.startTime}–${booking.endTime}`
            : `${booking.startDate} → ${booking.endDate} · ${booking.startTime}–${booking.endTime}`;

    top.append(roomTag, timeTag);

    const repeatLabel = formatRepeatBadge(booking.repeatMode, booking.weekdays);
    if (repeatLabel) {
        const repTag = document.createElement('span');
        repTag.className = 'repeat-tag';
        repTag.textContent = `🔁 ${repeatLabel}`;
        top.append(repTag);
    }

    const title = document.createElement('div');
    title.className = 'booking-title';
    title.textContent = booking.title;

    const author = document.createElement('div');
    author.className = 'booking-author';
    author.textContent = `Организатор: ${booking.userName}`;

    info.append(top, title, author);

    if (booking.comment) {
        const comment = document.createElement('div');
        comment.className = 'booking-comment';
        comment.textContent = `Комментарий: ${booking.comment}`;
        info.append(comment);
    }

    li.append(info);

    if (canManage) {
        const actions = document.createElement('div');
        actions.className = 'booking-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-edit';
        editBtn.dataset.editId = booking.id;
        editBtn.textContent = 'Изменить';

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger';
        delBtn.dataset.deleteId = booking.id;
        delBtn.textContent = 'Отменить';

        actions.append(editBtn, delBtn);
        li.append(actions);
    }

    return li;
}