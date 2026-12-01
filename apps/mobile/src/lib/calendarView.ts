// Which view of the day the barber last used: the list of visits and free
// windows, or the hour grid. Kept on the device.

import { create } from 'zustand';
import { getItem, setItem } from './storage';

export type CalendarView = 'list' | 'grid';
const KEY = 'calendarView';

interface CalendarViewState {
  view: CalendarView;
  setView: (view: CalendarView) => void;
}

export const useCalendarViewStore = create<CalendarViewState>((set) => ({
  view: 'list',
  setView: (view) => {
    set({ view });
    void setItem(KEY, view).catch(() => {});
  },
}));

void getItem(KEY)
  .then((saved) => {
    if (saved === 'list' || saved === 'grid') useCalendarViewStore.setState({ view: saved });
  })
  .catch(() => {});
