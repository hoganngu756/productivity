import { createListStore } from '../../lib/listStore';
import type { StorageAdapter } from '../../lib/storage';
import { sanitizeEvents } from './logic/event';

// Public surface of the calendar events. Other parts of the app import from here only.
export { ComingUp } from './components/ComingUp';
export { EventItem } from './components/EventItem';
export { EventRow } from './components/EventRow';
export { EventWindow } from './components/EventWindow';
export { useEvents, type EventData, type EventsState } from './hooks/useEvents';
export { useOpenEvent } from './hooks/useOpenEvent';
export {
  FEED_COLORS,
  eventEntries,
  eventHref,
  eventLink,
  eventName,
  eventsOn,
  isOver,
  sanitizeEvents,
  startLabel,
  upcoming,
  type CalendarEvent,
  type EventFields,
  type FeedColor,
  type FeedInfo,
  type Service,
} from './logic/event';

export const createEventStore = (storage: StorageAdapter) => createListStore(storage, 'calendar.events', sanitizeEvents);
