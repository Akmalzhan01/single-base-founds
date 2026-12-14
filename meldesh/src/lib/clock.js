import { useSyncExternalStore } from 'react';

// Сервердин убактысы: баланын телефонундагы саат туура эмес болсо да тескери эсеп туура болот
let offset = 0;
export function syncClock(serverNow) {
  const t = serverNow ? new Date(serverNow).getTime() : NaN;
  if (!Number.isNaN(t)) offset = t - Date.now();
}
export const serverTime = () => Date.now() + offset;

// Бардык тескери эсептер үчүн бир гана таймер (секундасына бир жолу)
const subs = new Set();
let timer = null;
function subscribe(fn) {
  subs.add(fn);
  if (!timer) timer = setInterval(() => subs.forEach((f) => f()), 1000);
  return () => {
    subs.delete(fn);
    if (!subs.size) { clearInterval(timer); timer = null; }
  };
}
const snapshot = () => Math.floor(serverTime() / 1000) * 1000;
export const useNow = () => useSyncExternalStore(subscribe, snapshot);

// Мелдештин убакыт абалы этаптардын убактысынан:
//   starts — биринчи этап али башталган жок; next — этаптардын ортосу (кийинкиси күтүлүүдө);
//   live — этап жүрүп жатат; ended — баары бүттү. target — тескери эсептин аягы.
export function contestClock(times, now) {
  if (!times?.length) return null;
  const ts = times
    .map((x) => ({ order: x.order, a: new Date(x.startsAt).getTime(), b: new Date(x.endsAt).getTime() }))
    .sort((p, q) => p.a - q.a);
  const first = ts[0].a;
  const last = Math.max(...ts.map((x) => x.b));
  const base = { first, last, multi: ts.length > 1 };
  const open = ts.find((x) => now >= x.a && now <= x.b);
  if (open) return { ...base, mode: 'live', target: open.b, order: open.order };
  const next = ts.find((x) => x.a > now);
  if (next) return { ...base, mode: next.a === first ? 'starts' : 'next', target: next.a, order: next.order };
  return { ...base, mode: 'ended', target: null };
}

// ms → { d, h, m, s }
export function splitMs(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}
