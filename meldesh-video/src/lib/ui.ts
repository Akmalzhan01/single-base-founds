import uzB from '../../public/ui/uz/rects-b.json';
import uzC from '../../public/ui/uz/rects-c.json';
import kyB from '../../public/ui/ky/rects-b.json';
import kyC from '../../public/ui/ky/rects-c.json';
import type { Lang } from '../i18n';

export type Rect = number[]; // [x, y, w, h] — sayt piksellarida (telefon eni 390)
type B = { map1: { nodes: Rect[] }; map2: { nodes: Rect[] }; quiz: { pick: number; secs: number[]; fs?: Rect[]; opt?: Rect[]; timer?: Rect[]; nav?: Rect[] }[] };
type Cc = { podium: Rect[]; persons: Rect[]; blocks: Rect[]; cards: Rect[]; like: Rect[]; wordInput: Rect[]; upImg: Rect[] };
// Sayt elementlarining aniq joylari (skrinshot olingan paytda o'lchangan)
export const RECTS: Record<Lang, B & Cc> = { uz: { ...(uzB as B), ...(uzC as Cc) }, ky: { ...(kyB as B), ...(kyC as Cc) } };
