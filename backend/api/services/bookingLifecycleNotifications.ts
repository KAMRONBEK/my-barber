import { formatTashkentDateTime } from '../utils/tashkentTime';

/**
 * Single source for booking-driven inbox + Expo push copy and recipient routing.
 * Keep in sync with lifecycle callers in BookingServiceClass.
 *
 * Copy is localized per recipient (their `locale` field, synced from the
 * mobile app's language setting — see PUT /client/locale, /barber/locale).
 * A recipient with no stored locale yet (pre-dates this field, or never
 * touched the language setting) falls back to 'uz', matching the mobile
 * app's own DEFAULT_LOCALE (src/lib/i18n.ts).
 */

export type LifecycleRecipientRole = 'barber' | 'client';
export type NotificationLocale = 'uz' | 'ru';

const DEFAULT_NOTIFICATION_LOCALE: NotificationLocale = 'uz';

export function resolveNotificationLocale(
  locale: string | null | undefined
): NotificationLocale {
  return locale === 'ru' ? 'ru' : DEFAULT_NOTIFICATION_LOCALE;
}

/** Per-recipient locale, as read from their stored profile. */
export interface LifecycleLocales {
  barber?: string | null;
  client?: string | null;
}

export interface BookingLifecycleSnapshot {
  id: string;
  barberId: string;
  clientId: string;
  timestamp: string;
}

export interface BookingLifecycleDelivery {
  recipientType: LifecycleRecipientRole;
  notificationType: string;
  title: string;
  body: string;
}

/** Push data uses string fields only for reliable Expo payloads. */
export function buildBookingLifecyclePushData(
  kind: string,
  bookingId: string,
  notificationType: string,
  extra?: Record<string, unknown>
): Record<string, string> {
  const data: Record<string, string> = {
    booking_id: bookingId,
    kind,
    notification_type: notificationType,
  };
  const by = extra?.cancelled_by;
  if (typeof by === 'string') {
    data.cancelled_by = by;
  }
  return data;
}

interface LocalizedCopy {
  title: string;
  body: string;
}

/** Some bodies interpolate the formatted booking time — a function instead of a fixed string. */
type CopyOrBuilder = LocalizedCopy | ((time: string) => LocalizedCopy);

type LocalizedCopyByLocale = Record<NotificationLocale, CopyOrBuilder>;

function resolveCopy(
  byLocale: LocalizedCopyByLocale,
  locale: NotificationLocale,
  timestamp: string
): LocalizedCopy {
  const copy = byLocale[locale];
  return typeof copy === 'function'
    ? copy(formatTashkentDateTime(timestamp, locale))
    : copy;
}

// cancelled_by 'client' -> notify barber; cancelled_by 'barber' -> notify client.
const CANCELLED_COPY: Record<'client' | 'barber', LocalizedCopyByLocale> = {
  client: {
    uz: time => ({
      title: 'Yozuv bekor qilindi',
      body: `Mijoz yozuvni bekor qildi: ${time}.`,
    }),
    ru: time => ({
      title: 'Запись отменена',
      body: `Клиент отменил запись на ${time}.`,
    }),
  },
  barber: {
    uz: time => ({
      title: 'Yozuv bekor qilindi',
      body: `Sartarosh yozuvingizni bekor qildi: ${time}.`,
    }),
    ru: time => ({
      title: 'Запись отменена',
      body: `Барбер отменил вашу запись на ${time}.`,
    }),
  },
};

interface RoleTemplate {
  notificationType: string;
  copy: LocalizedCopyByLocale;
}

// The same words as the app: "yozuv" / "запись" for a booking, "so'rov" /
// "заявка" for one the barber has not answered yet.
const TEMPLATES: Record<
  string,
  Partial<Record<LifecycleRecipientRole, RoleTemplate>>
> = {
  booking_created: {
    barber: {
      notificationType: 'booking_request',
      copy: {
        uz: time => ({
          title: "Yangi so'rov",
          body: `Yozilish so'rovi: ${time}.`,
        }),
        ru: time => ({
          title: 'Новая заявка',
          body: `Заявка на ${time}.`,
        }),
      },
    },
  },
  // A client asks to move a booking; the barber answers it in the requests list.
  booking_reschedule_requested: {
    barber: {
      notificationType: 'booking_request',
      copy: {
        uz: time => ({
          title: "Ko'chirish so'rovi",
          body: `Mijoz yozuvni ko'chirishni so'radi. Yangi vaqt: ${time}.`,
        }),
        ru: time => ({
          title: 'Просьба о переносе',
          body: `Клиент просит перенести запись на ${time}.`,
        }),
      },
    },
  },
  booking_confirmed: {
    client: {
      notificationType: 'booking_confirmed',
      copy: {
        uz: time => ({
          title: 'Yozuv tasdiqlandi',
          body: `Sartarosh yozuvingizni tasdiqladi: ${time}.`,
        }),
        ru: time => ({
          title: 'Запись подтверждена',
          body: `Барбер подтвердил вашу запись на ${time}.`,
        }),
      },
    },
  },
  booking_declined: {
    client: {
      notificationType: 'booking_declined',
      copy: {
        uz: time => ({
          title: "So'rov rad etildi",
          body: `Sartarosh so'rovingizni rad etdi: ${time}.`,
        }),
        ru: time => ({
          title: 'Заявка отклонена',
          body: `Барбер отклонил заявку на ${time}.`,
        }),
      },
    },
  },
  // Nobody answered before the time came.
  booking_expired: {
    client: {
      notificationType: 'booking_cancelled',
      copy: {
        uz: time => ({
          title: 'Ariza javobsiz qoldi',
          body: `Sartarosh javob bermadi, ${time} uchun ariza bekor qilindi.`,
        }),
        ru: time => ({
          title: 'Заявка осталась без ответа',
          body: `Барбер не ответил, заявка на ${time} отменена.`,
        }),
      },
    },
  },
  booking_reschedule_expired: {
    client: {
      notificationType: 'booking_declined',
      copy: {
        uz: time => ({
          title: "Ko'chirishga javob bo'lmadi",
          body: `Yozuvingiz o'z vaqtida qoladi: ${time}.`,
        }),
        ru: time => ({
          title: 'На перенос не ответили',
          body: `Ваша запись остаётся на ${time}.`,
        }),
      },
    },
  },
  // The barber said no to a client's new time; the old booking stands.
  booking_reschedule_declined: {
    client: {
      notificationType: 'booking_declined',
      copy: {
        uz: time => ({
          title: "Ko'chirish rad etildi",
          body: `Sartarosh yangi vaqtni qabul qilmadi. Yozuvingiz o'z vaqtida qoladi: ${time}.`,
        }),
        ru: time => ({
          title: 'Перенос отклонён',
          body: `Барбер не принял новое время. Ваша запись остаётся на ${time}.`,
        }),
      },
    },
  },
  // Only the barber moves a visit this way, so only the client is told.
  booking_rescheduled: {
    client: {
      notificationType: 'booking_rescheduled',
      copy: {
        uz: time => ({
          title: "Yozuv ko'chirildi",
          body: `Yangi vaqt: ${time}.`,
        }),
        ru: time => ({
          title: 'Запись перенесена',
          body: `Новое время: ${time}.`,
        }),
      },
    },
  },
  no_show: {
    client: {
      notificationType: 'no_show',
      copy: {
        uz: time => ({
          title: 'Kelmadi deb belgilandi',
          body: `Sartarosh sizni yozuvga kelmadi deb belgiladi: ${time}.`,
        }),
        ru: time => ({
          title: 'Отмечена неявка',
          body: `Барбер отметил, что вы не пришли на запись ${time}.`,
        }),
      },
    },
  },
  booking_completed: {
    client: {
      notificationType: 'booking_completed',
      copy: {
        uz: {
          title: 'Tashrif yakunlandi',
          body: 'Tashrifingiz uchun rahmat.',
        },
        ru: {
          title: 'Визит завершён',
          body: 'Спасибо за визит.',
        },
      },
    },
  },
  booking_client_no_show_signal: {
    barber: {
      notificationType: 'booking_client_no_show_signal',
      copy: {
        uz: {
          title: 'Mijoz hali kelmadi',
          body: 'Mijoz hali yetib kelmaganini bildirdi.',
        },
        ru: {
          title: 'Клиент ещё не пришёл',
          body: 'Клиент сообщил, что ещё не пришёл.',
        },
      },
    },
  },
};

export function getBookingLifecycleDeliveries(
  kind: string,
  booking: BookingLifecycleSnapshot,
  extra?: Record<string, unknown>,
  locales?: LifecycleLocales
): BookingLifecycleDelivery[] {
  if (kind === 'booking_cancelled') {
    const by = extra?.cancelled_by as string | undefined;
    if (by === 'client') {
      const locale = resolveNotificationLocale(locales?.barber);
      return [
        {
          recipientType: 'barber',
          notificationType: 'booking_cancelled',
          ...resolveCopy(CANCELLED_COPY.client, locale, booking.timestamp),
        },
      ];
    }
    if (by === 'barber') {
      const locale = resolveNotificationLocale(locales?.client);
      return [
        {
          recipientType: 'client',
          notificationType: 'booking_cancelled',
          ...resolveCopy(CANCELLED_COPY.barber, locale, booking.timestamp),
        },
      ];
    }
    return [];
  }

  const t = TEMPLATES[kind];
  if (!t) return [];

  const out: BookingLifecycleDelivery[] = [];
  if (t.barber) {
    const locale = resolveNotificationLocale(locales?.barber);
    out.push({
      recipientType: 'barber',
      notificationType: t.barber.notificationType,
      ...resolveCopy(t.barber.copy, locale, booking.timestamp),
    });
  }
  if (t.client) {
    const locale = resolveNotificationLocale(locales?.client);
    out.push({
      recipientType: 'client',
      notificationType: t.client.notificationType,
      ...resolveCopy(t.client.copy, locale, booking.timestamp),
    });
  }
  return out;
}
