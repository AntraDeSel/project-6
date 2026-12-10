import './style.css';
import { API_BASE_URL, createBookingApi, ROOMS } from './api';
import { getLocalDateString, sortBookings, validateBooking } from './booking-logic';
import { renderCalendarPanel } from './calendar-ui';
import { initApp } from './loading';
import { applyTheme, getSavedTheme, getSavedUser, loginUser, logoutUser } from './session';
import { createTemporaryMessage } from './temporary-message';
import { AppState, Booking, ThemeMode, UserSession } from './types';
import {
    fillFormForEdit,
    initStaticControls,
    readBookingForm,
    renderAuth,
    renderScreen,
    resetFormMode,
    setCalendarVisible,
    setFormDates,
    showErrorToast,
    updateRoomAvailability,
    updateThemeButton,
    } from './ui';

const api = createBookingApi();
const errorNotice = createTemporaryMessage(3500, showErrorToast);

let currentTheme: ThemeMode = getSavedTheme();
let currentUser: UserSession | null = getSavedUser();
let state: AppState = { status: 'loading' };
let selectedFilter = 'all';
let editingBookingId: string | null = null;

// Состояние календаря занятости
const now = new Date();
let isCalendarOpen = false;
let calYear = now.getFullYear();
let calMonth = now.getMonth();
let calSelectedDate = getLocalDateString(0);
let calActiveRooms: string[] = ROOMS.map((r) => r.id);

function refreshCalendar(): void {
    if (state.status !== 'ready') return;
    renderCalendarPanel({
        year: calYear,
        month: calMonth,
        selectedDate: calSelectedDate,
        rooms: state.rooms,
        activeRoomIds: calActiveRooms,
        bookings: state.bookings,
        onSelectDate(dateStr) {
        calSelectedDate = dateStr;
        refreshCalendar();
        },
        onToggleRoom(roomId) {
        if (calActiveRooms.includes(roomId)) {
            calActiveRooms = calActiveRooms.filter((id) => id !== roomId);
        } else {
            calActiveRooms = [...calActiveRooms, roomId];
        }
        refreshCalendar();
        },
    });
}


// Вспомогательная функция обновления доступности комнат в выпадающем списке
function syncRoomsDropdown(): void {
    if (state.status === 'ready') {
        updateRoomAvailability(state.rooms, state.bookings, editingBookingId);
    }
}

function publish(next: AppState): void {
    state =
        next.status === 'ready' ? { ...next, bookings: sortBookings(next.bookings) } : next;
    if (currentUser) {
        renderScreen(state, selectedFilter, editingBookingId);
        refreshCalendar();
        syncRoomsDropdown();
    }
}

function updateBookings(bookings: Booking[]): void {
    publish({ status: 'ready', rooms: ROOMS, bookings });
}

const reload = () => initApp(api, publish);

applyTheme(currentTheme);
updateThemeButton(currentTheme);
initStaticControls(ROOMS, Boolean(API_BASE_URL), syncRoomsDropdown);

// Отслеживаем изменение дат и времени для блокировки занятых переговорных
for (const fieldId of ['startDate', 'endDate', 'startTime', 'endTime']) {
    const el = document.getElementById(fieldId);
    el?.addEventListener('change', syncRoomsDropdown);
    el?.addEventListener('input', syncRoomsDropdown);
}

document.getElementById('theme-toggle')?.addEventListener('click', () => {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    applyTheme(currentTheme);
    updateThemeButton(currentTheme);
});

// Переключение календаря занятости
document.getElementById('calendar-toggle-btn')?.addEventListener('click', () => {
    isCalendarOpen = !isCalendarOpen;
    setCalendarVisible(isCalendarOpen);
    if (isCalendarOpen) refreshCalendar();
});

document.getElementById('cal-prev-btn')?.addEventListener('click', () => {
    calMonth -= 1;
    if (calMonth < 0) {
        calMonth = 11;
        calYear -= 1;
    }
    refreshCalendar();
});

document.getElementById('cal-next-btn')?.addEventListener('click', () => {
    calMonth += 1;
    if (calMonth > 11) {
        calMonth = 0;
        calYear += 1;
    }
    refreshCalendar();
});

document.getElementById('cal-book-day-btn')?.addEventListener('click', () => {
    setFormDates(calSelectedDate);
    syncRoomsDropdown();
    document.getElementById('booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

// Авторизация
const authForm = document.getElementById('auth-form') as HTMLFormElement;
authForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(authForm);
    try {
        currentUser = loginUser(
        String(fd.get('authName') ?? ''),
        String(fd.get('authPassword') ?? '')
        );
        renderAuth(currentUser);
        resetFormMode(currentUser.name);
        void reload();
    } catch (err) {
        renderAuth(null, err instanceof Error ? err.message : 'Ошибка входа');
    }
});

document.getElementById('logout-btn')?.addEventListener('click', () => {
    logoutUser();
    currentUser = null;
    editingBookingId = null;
    isCalendarOpen = false;
    setCalendarVisible(false);
    renderAuth(null);
});

document.getElementById('reload-btn')?.addEventListener('click', reload);

const filterSelect = document.getElementById('room-filter') as HTMLSelectElement;
filterSelect.addEventListener('change', () => {
    selectedFilter = filterSelect.value;
    renderScreen(state, selectedFilter, editingBookingId);
});

document.getElementById('cancel-edit-btn')?.addEventListener('click', () => {
    editingBookingId = null;
    resetFormMode(currentUser?.name ?? '');
    syncRoomsDropdown();
    renderScreen(state, selectedFilter, editingBookingId);
});

const form = document.getElementById('booking-form') as HTMLFormElement;
const submitBtn = document.getElementById('submit-btn') as HTMLButtonElement;

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.status !== 'ready') return;

    try {
        const input = readBookingForm(form);
        validateBooking(input, state.bookings, editingBookingId ?? undefined);

        submitBtn.disabled = true;

        if (editingBookingId) {
        const updated = await api.update(editingBookingId, input);
        updateBookings(state.bookings.map((b) => (b.id === updated.id ? updated : b)));
        editingBookingId = null;
        } else {
        const created = await api.create(input);
        updateBookings([...state.bookings, created]);
        }

        resetFormMode(currentUser?.name ?? '');
        syncRoomsDropdown();
        errorNotice.clear();
    } catch (err) {
        errorNotice.show(err);
    } finally {
        submitBtn.disabled = false;
        syncRoomsDropdown();
    }
});

document.getElementById('booking-list')?.addEventListener('click', async (e) => {
    if (state.status !== 'ready') return;
    const target = e.target as HTMLElement;

    const editBtn = target.closest<HTMLButtonElement>('[data-edit-id]');
    if (editBtn) {
        const booking = state.bookings.find((b) => b.id === editBtn.dataset.editId);
        if (!booking) return;
        editingBookingId = booking.id;
        fillFormForEdit(booking);
        syncRoomsDropdown();
        renderScreen(state, selectedFilter, editingBookingId);
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
    }

    const delBtn = target.closest<HTMLButtonElement>('[data-delete-id]');
    if (delBtn) {
        const id = delBtn.dataset.deleteId!;
        delBtn.disabled = true;
        try {
        await api.remove(id);
        if (editingBookingId === id) {
            editingBookingId = null;
            resetFormMode(currentUser?.name ?? '');
        }
        updateBookings(state.bookings.filter((b) => b.id !== id));
        } catch (err) {
        delBtn.disabled = false;
        errorNotice.show(err);
        }
    }
});

document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const brandModal = document.getElementById('brand-modal');
    if (!brandModal) return;

    if (target.closest('#brand-logo-btn')) {
        brandModal.hidden = false;
    } else if (target.closest('#brand-modal-close') || target === brandModal) {
        brandModal.hidden = true;
    }
});


renderAuth(currentUser);
if (currentUser) {
    resetFormMode(currentUser.name);
    void reload();
}

// Нажатие на логотип ООО «Кошачьи лапки»
const brandModal = document.getElementById('brand-modal');
document.getElementById('brand-logo-btn')?.addEventListener('click', () => {
    if (brandModal) brandModal.hidden = false;
});
document.getElementById('brand-modal-close')?.addEventListener('click', () => {
    if (brandModal) brandModal.hidden = true;
});
brandModal?.addEventListener('click', (e) => {
    if (e.target === brandModal) brandModal.hidden = true;
});
