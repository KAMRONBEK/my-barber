/** Landing page texts, Uzbek first. */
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
    barbers: {
      eyebrow: 'Barberlar uchun',
      title: 'Sartaroshmisiz?',
      body: "Ilovani yuklab oling va sartarosh sifatida ro'yxatdan o'ting. Profilingiz tekshiruvdan so'ng mijozlarga ko'rinadi.",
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
    barbers: {
      eyebrow: 'Для барберов',
      title: 'Вы барбер?',
      body: 'Скачайте приложение и зарегистрируйтесь как барбер. Профиль станет виден клиентам после проверки.',
    },
  },
} as const;

export type LandingLocale = keyof typeof LANDING;
