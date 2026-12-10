import { CLIENT_RESCHEDULE_CUTOFF_HOURS } from '@my-barber/config';

/**
 * Landing page texts, Uzbek first. Only features that exist in the app are
 * described; no ratings, user counts or testimonials.
 */
export const LANDING = {
  uz: {
    metaTitle: 'my barber — sartaroshga bir daqiqada yoziling',
    metaDescription:
      "Sartarosh, xizmat, kun va bo'sh vaqtni tanlang — sartarosh so'rovni tasdiqlaydi. Sartaroshlar uchun: so'rovlar, kalendar va mijozlar bitta ilovada.",
    eyebrow: 'Sartaroshga yozilish ilovasi',
    title: ['Sartaroshga', 'bir daqiqada'],
    lead: "Sartarosh, xizmat, kun va bo'sh vaqtni tanlang. Sartarosh so'rovni tasdiqlaydi.",
    soon: 'Tez orada',
    storeNote: "Ilova do'konlarga tez orada chiqadi. Yangiliklar — Instagram sahifamizda.",
    sample: 'Namuna',
    sampleNote: "Namuna: ilova ekranlari sinov ma'lumotlari bilan",
    steps: {
      eyebrow: 'Qanday ishlaydi',
      title: 'Uch qadam',
      items: [
        {
          title: 'Sartaroshni tanlang',
          body: "Ro'yxatda — masofa va narx, profilda — ishlari rasmlari.",
          shot: '06-barbers',
        },
        {
          title: 'Vaqtni belgilang',
          body: "Xizmat, kun va bo'sh vaqtni tanlang.",
          shot: '04-slots',
        },
        {
          title: 'Tasdiqni kuting',
          body: "Sartarosh so'rovni tasdiqlaydi, ilova sizga xabar beradi.",
          shot: '05-confirmed',
        },
      ],
    },
    map: {
      eyebrow: 'Xarita',
      title: 'Yaqin sartarosh xaritada',
      body: "Manzil, ish vaqti va yo'nalish — bir joyda. Joylashuvingiz faqat telefoningizda ishlatiladi va serverga yuborilmaydi.",
    },
    barbers: {
      eyebrow: 'Barberlar uchun',
      title: 'Sartaroshmisiz?',
      body: "Ilovada sartarosh sifatida ro'yxatdan o'ting va salon manzilini xaritada belgilang. Profilingiz tekshiruvdan so'ng mijozlarga ko'rinadi.",
      items: [
        { title: "So'rovlar", body: "Mijozlar so'rovlarini qabul qiling yoki rad eting." },
        {
          title: 'Kalendar',
          body: "Kun jadvali: yozuvlar, ilovasiz kelgan mijozlar va band qilingan vaqt. Yozuvni boshqa vaqtga ko'chirish mumkin.",
        },
        {
          title: 'Dam olish kunlari',
          body: "Dam olish kunlarini belgilang — bu kunlarga mijozlar yozila olmaydi.",
        },
        {
          title: 'Xizmatlar va portfolio',
          body: "Xizmatlar va narxlar, ish vaqti hamda ishlaringiz rasmlari — profilingizda.",
        },
        { title: 'Daromad', body: "Bajarilgan tashriflar bo'yicha daromad hisobi." },
      ],
    },
    reviews: {
      eyebrow: 'Sharhlar',
      title: 'Faqat haqiqiy mijozlardan',
      items: [
        "Sharh yozuvga bog'langan: uni faqat tashrif buyurgan mijoz qoldiradi.",
        "Sharhlar sartarosh profilidagi «Sharhlar» bo'limida ko'rinadi.",
        "Birinchi sharhlar tez orada paydo bo'ladi. Soxta baholar yo'q.",
      ],
    },
    faq: {
      eyebrow: 'Savollar',
      title: "Ko'p beriladigan savollar",
      items: [
        {
          q: 'Qanday yozilaman?',
          a: "Sartarosh, xizmat, kun va vaqtni tanlang. Sartarosh so'rovni tasdiqlaydi.",
        },
        {
          q: "Bekor qilsa bo'ladimi?",
          a: "Ha, «Buyurtmalar» bo'limida — tashrif boshlanishigacha.",
        },
        {
          q: "Vaqtni ko'chirsa bo'ladimi?",
          a: `Ha, bir marta va boshlanishiga kamida ${CLIENT_RESCHEDULE_CUTOFF_HOURS} soat qolganda. Yangi vaqtni sartarosh tasdiqlaydi.`,
        },
        {
          q: "To'lov qanday qilinadi?",
          a: "To'lov to'g'ridan-to'g'ri sartaroshga qilinadi. Ilova to'lovlarni qabul qilmaydi.",
        },
        {
          q: 'Sartaroshmisiz?',
          a: "Ilovada sartarosh sifatida ro'yxatdan o'ting. Profil tekshiruvdan so'ng ochiladi.",
        },
        {
          q: 'Savolingiz bormi?',
          a: "{email} manziliga yoki Instagram'da Direct orqali yozing.",
        },
      ],
    },
    cta: {
      title: 'Sartaroshingiz bitta ilovada',
      contacts: 'Aloqa',
    },
  },
  ru: {
    metaTitle: 'my barber — запись к барберу за минуту',
    metaDescription:
      'Выберите барбера, услугу, день и свободное время — барбер подтвердит заявку. Для барберов: заявки, календарь и клиенты в одном приложении.',
    eyebrow: 'Приложение для записи к барберу',
    title: ['К барберу', 'за минуту'],
    lead: 'Выберите барбера, услугу, день и свободное время. Барбер подтвердит заявку.',
    soon: 'Скоро',
    storeNote: 'Приложение скоро появится в магазинах. Новости — в нашем Instagram.',
    sample: 'Пример',
    sampleNote: 'Пример: экраны приложения с тестовыми данными',
    steps: {
      eyebrow: 'Как это работает',
      title: 'Три шага',
      items: [
        {
          title: 'Выберите барбера',
          body: 'В списке — расстояние и цены, в профиле — фото работ.',
          shot: '06-barbers',
        },
        {
          title: 'Выберите время',
          body: 'Услуга, день и свободное время.',
          shot: '04-slots',
        },
        {
          title: 'Дождитесь подтверждения',
          body: 'Барбер подтвердит заявку, приложение пришлёт уведомление.',
          shot: '05-confirmed',
        },
      ],
    },
    map: {
      eyebrow: 'Карта',
      title: 'Барбер рядом на карте',
      body: 'Адрес, часы работы и маршрут — в одном месте. Ваше местоположение используется только на телефоне и не отправляется на сервер.',
    },
    barbers: {
      eyebrow: 'Для барберов',
      title: 'Вы барбер?',
      body: 'Зарегистрируйтесь в приложении как барбер и отметьте салон на карте. Профиль станет виден клиентам после проверки.',
      items: [
        { title: 'Заявки', body: 'Принимайте или отклоняйте заявки клиентов.' },
        {
          title: 'Календарь',
          body: 'День по часам: записи, клиенты без приложения и занятое время. Запись можно перенести.',
        },
        {
          title: 'Выходные',
          body: 'Отметьте выходные — в эти дни к вам не запишутся.',
        },
        {
          title: 'Услуги и портфолио',
          body: 'Услуги с ценами, часы работы и фото ваших работ — в профиле.',
        },
        { title: 'Доход', body: 'Учёт дохода по выполненным визитам.' },
      ],
    },
    reviews: {
      eyebrow: 'Отзывы',
      title: 'Только от настоящих клиентов',
      items: [
        'Отзыв привязан к записи: оставить его может только клиент после визита.',
        'Отзывы видны в профиле барбера, во вкладке «Отзывы».',
        'Первые отзывы скоро появятся. Накруток нет.',
      ],
    },
    faq: {
      eyebrow: 'Вопросы',
      title: 'Частые вопросы',
      items: [
        {
          q: 'Как записаться?',
          a: 'Выберите барбера, услугу, день и время. Барбер подтвердит заявку.',
        },
        { q: 'Можно отменить?', a: 'Да, в разделе «Записи» — до начала визита.' },
        {
          q: 'Можно перенести время?',
          a: `Да, один раз и не позже чем за ${CLIENT_RESCHEDULE_CUTOFF_HOURS} часа до начала. Новое время подтверждает барбер.`,
        },
        {
          q: 'Как оплатить?',
          a: 'Оплата — напрямую барберу. Приложение не принимает платежи.',
        },
        {
          q: 'Вы барбер?',
          a: 'Зарегистрируйтесь в приложении как барбер. Профиль откроется после проверки.',
        },
        { q: 'Остались вопросы?', a: 'Пишите на {email} или в Direct в Instagram.' },
      ],
    },
    cta: {
      title: 'Ваш барбер в одном приложении',
      contacts: 'Контакты',
    },
  },
} as const;

export type LandingLocale = keyof typeof LANDING;
