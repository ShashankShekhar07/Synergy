import { useEffect, useRef } from 'react';

export type LiveTopic = 'resource-requests' | 'emergency-requests' | 'shared-resources' | 'finance';

export interface LiveEvent {
  action?: string;
  id?: string;
  school?: string;
  status?: string;
  priority?: string;
  at: number;
}

type Listener = (event: LiveEvent) => void;

// One EventSource per tab, shared by every component that subscribes.
let source: EventSource | null = null;
const listeners = new Map<LiveTopic, Set<Listener>>();
const attached = new Set<LiveTopic>();

function dispatch(topic: LiveTopic, raw: MessageEvent) {
  let data: LiveEvent = { at: Date.now() };
  try {
    data = JSON.parse(raw.data);
  } catch {
    /* keep default payload */
  }
  listeners.get(topic)?.forEach((listener) => listener(data));
}

function subscribe(topic: LiveTopic, listener: Listener) {
  if (typeof EventSource === 'undefined') return () => {};
  if (!source) {
    source = new EventSource(`${import.meta.env.VITE_BACKEND_LINK}/api/events`);
    attached.clear();
  }
  if (!attached.has(topic)) {
    source.addEventListener(topic, (e) => dispatch(topic, e as MessageEvent));
    attached.add(topic);
  }
  const set = listeners.get(topic) ?? new Set();
  set.add(listener);
  listeners.set(topic, set);

  return () => {
    set.delete(listener);
    const remaining = [...listeners.values()].reduce((n, s) => n + s.size, 0);
    if (remaining === 0 && source) {
      source.close();
      source = null;
      attached.clear();
    }
  };
}

/** Calls `onChange` when the server reports a change on any topic, and when the tab regains focus. */
export function useLiveUpdates(topics: LiveTopic[], onChange: (event: LiveEvent) => void) {
  const callback = useRef(onChange);
  callback.current = onChange;
  const key = topics.join('|');

  useEffect(() => {
    const handler: Listener = (event) => callback.current(event);
    const unsubscribers = (key.split('|') as LiveTopic[]).map((topic) => subscribe(topic, handler));

    let lastFocusRefresh = 0;
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastFocusRefresh < 5000) return;
      lastFocusRefresh = Date.now();
      callback.current({ action: 'focus', at: Date.now() });
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [key]);
}
