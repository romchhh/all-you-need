/** Format / parse business workingHours JSON (shared with Mini App settings). */

export const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type WeekdayKey = (typeof WEEKDAY_KEYS)[number];

export type DaySchedule = { open: boolean; from: string; to: string };
export type WorkingHoursSettings = {
  show: boolean;
  days: Record<WeekdayKey, DaySchedule>;
};

const DEFAULT_DAY: DaySchedule = { open: true, from: '09:00', to: '19:00' };

const DEFAULT_WORKING_HOURS: WorkingHoursSettings = {
  show: true,
  days: {
    mon: { ...DEFAULT_DAY },
    tue: { ...DEFAULT_DAY },
    wed: { ...DEFAULT_DAY },
    thu: { ...DEFAULT_DAY },
    fri: { ...DEFAULT_DAY },
    sat: { ...DEFAULT_DAY },
    sun: { open: false, from: '09:00', to: '19:00' },
  },
};

const WEEKDAY_LABELS = {
  uk: {
    mon: 'Пн',
    tue: 'Вт',
    wed: 'Ср',
    thu: 'Чт',
    fri: 'Пт',
    sat: 'Сб',
    sun: 'Нд',
  },
  ru: {
    mon: 'Пн',
    tue: 'Вт',
    wed: 'Ср',
    thu: 'Чт',
    fri: 'Пт',
    sat: 'Сб',
    sun: 'Вс',
  },
} as const;

function isWorkingHoursJson(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return trimmed.startsWith('{') && trimmed.includes('"days"');
}

export function parseWorkingHoursSettings(raw: string | null | undefined): WorkingHoursSettings {
  if (!raw || !isWorkingHoursJson(raw)) {
    return { ...DEFAULT_WORKING_HOURS };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<WorkingHoursSettings>;
    const days = { ...DEFAULT_WORKING_HOURS.days };
    if (parsed.days && typeof parsed.days === 'object') {
      for (const key of WEEKDAY_KEYS) {
        const day = parsed.days[key];
        if (day && typeof day === 'object') {
          days[key] = {
            open: Boolean(day.open),
            from: typeof day.from === 'string' ? day.from : DEFAULT_DAY.from,
            to: typeof day.to === 'string' ? day.to : DEFAULT_DAY.to,
          };
        }
      }
    }
    return {
      show: parsed.show !== false,
      days,
    };
  } catch {
    return { ...DEFAULT_WORKING_HOURS };
  }
}

export function serializeWorkingHoursSettings(settings: WorkingHoursSettings): string {
  return JSON.stringify(settings);
}

export const DEFAULT_WORKING_HOURS_EXPORT = DEFAULT_WORKING_HOURS;

/** Human-readable schedule lines, or plain text for legacy free-form hours. */
export function formatWorkingHoursForDisplay(
  raw: string | null | undefined,
  lang: 'uk' | 'ru' = 'ru',
): string | null {
  if (!raw?.trim()) return null;

  if (!isWorkingHoursJson(raw)) {
    return raw.trim();
  }

  const settings = parseWorkingHoursSettings(raw);
  if (!settings.show) return null;

  const labels = WEEKDAY_LABELS[lang] || WEEKDAY_LABELS.ru;
  const dayOff = lang === 'uk' ? 'вихідний' : 'выходной';

  return WEEKDAY_KEYS.map((key) => {
    const day = settings.days[key];
    const name = labels[key] || key;
    if (!day.open) return `${name}: ${dayOff}`;
    return `${name}: ${day.from} – ${day.to}`;
  }).join('\n');
}
