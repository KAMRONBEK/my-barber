import type { Locale } from './routes';

/**
 * Legal pages as data, so the three languages stay in step.
 *
 * Inline markup understood by `RichText`: `**bold**`, `[text](@pageKey)` for a
 * page of this site in the same language, `[text](https://…)` for other
 * links, `{app}` for the app name, `{email}` for the support address and
 * `{emailDelete}` for the support address with a "delete my account" subject.
 */
export type Block = string | { ul: string[] } | { ol: string[] };
export type LegalSection = { heading: string; blocks: Block[] };
export type LegalDoc = {
  title: string;
  description: string;
  intro: Block[];
  sections: LegalSection[];
  updated?: string;
};

export type LegalKey = 'privacy' | 'terms' | 'deleteAccount';

export const LEGAL: Record<LegalKey, Record<Locale, LegalDoc>> = {
  privacy: {
    en: {
      title: 'Privacy Policy',
      description: 'What personal data my barber collects, why, and how to remove it.',
      intro: [
        '{app} connects clients with barbers in Uzbekistan. This policy explains what we collect, why, and how you can remove it.',
      ],
      sections: [
        {
          heading: 'What we collect',
          blocks: [
            {
              ul: [
                '**Clients:** first and last name, phone number (also your login), a password (stored only as a hash), an optional profile photo, your bookings, saved barbers and the reviews you write.',
                '**Barbers:** the above plus date of birth, salon location on the map, working hours, services with prices and portfolio photos. Barber profiles are shown to clients.',
                '**Device data:** a push-notification token and your app language, so we can send booking notifications in your language.',
                '**Location:** if you allow it, your position is used on your phone to show nearby barbers and is not sent to our servers or stored.',
              ],
            },
            'We do not use advertising or analytics tools and we do not sell personal data.',
          ],
        },
        {
          heading: 'Why we use it',
          blocks: [
            'To create your account, make and manage bookings, show barber profiles and reviews, send notifications about your bookings, and keep the service safe (reports and blocks).',
          ],
        },
        {
          heading: 'Who sees it',
          blocks: [
            {
              ul: [
                'Barbers see the name of clients who book with them; clients see barber profiles, photos and reviews.',
                'Service providers that run the app for us: Google Firebase (database), cloud storage for photos, Vercel (hosting) and Expo (push notifications). They process data only on our behalf.',
              ],
            },
          ],
        },
        {
          heading: 'Security',
          blocks: [
            'Data travels over HTTPS. Passwords are hashed and cannot be read by us. Access to the database is restricted to the service.',
          ],
        },
        {
          heading: 'Your choices and deleting your data',
          blocks: [
            'You can edit your profile in the app and delete your account at any time: Profile → Delete account. See [how to delete your account](@deleteAccount) for what is removed and the short list of what is kept (finished bookings without a name, abuse reports and short-lived logs).',
          ],
        },
        { heading: 'Children', blocks: ['The app is for people aged 18 and over.'] },
        { heading: 'Contact', blocks: ['Questions or requests: {email}.'] },
      ],
      updated: 'Last updated: 30 November 2026.',
    },
    uz: {
      title: 'Maxfiylik siyosati',
      description:
        "my barber qanday shaxsiy ma'lumotlarni yig'adi, nima uchun va ularni qanday o'chirish mumkin.",
      intro: [
        "{app} O'zbekistondagi mijozlarni sartaroshlar bilan bog'laydi. Ushbu siyosat qanday ma'lumotlarni yig'ishimiz, nima uchun va ularni qanday o'chirishingiz mumkinligini tushuntiradi.",
      ],
      sections: [
        {
          heading: "Qanday ma'lumotlarni yig'amiz",
          blocks: [
            {
              ul: [
                "**Mijozlar:** ism va familiya, telefon raqami (u login ham hisoblanadi), parol (faqat xesh ko'rinishida saqlanadi), ixtiyoriy profil rasmi, yozuvlaringiz, saqlangan sartaroshlar va siz yozgan sharhlar.",
                "**Sartaroshlar:** yuqoridagilar va qo'shimcha ravishda tug'ilgan sana, xaritadagi salon manzili, ish vaqti, narxlari bilan xizmatlar va portfolio rasmlari. Sartarosh profillari mijozlarga ko'rsatiladi.",
                "**Qurilma ma'lumotlari:** push-bildirishnomalar tokeni va ilova tili — yozuvlar haqidagi bildirishnomalarni sizning tilingizda yuborish uchun.",
                "**Joylashuv:** agar ruxsat bersangiz, joylashuvingiz yaqin atrofdagi sartaroshlarni ko'rsatish uchun faqat telefoningizda ishlatiladi, serverlarimizga yuborilmaydi va saqlanmaydi.",
              ],
            },
            "Biz reklama yoki analitika vositalaridan foydalanmaymiz va shaxsiy ma'lumotlarni sotmaymiz.",
          ],
        },
        {
          heading: 'Nima uchun foydalanamiz',
          blocks: [
            "Akkauntingizni yaratish, yozuvlarni qilish va boshqarish, sartarosh profillari va sharhlarini ko'rsatish, yozuvlaringiz haqida bildirishnomalar yuborish hamda xizmat xavfsizligini ta'minlash (shikoyatlar va bloklash) uchun.",
          ],
        },
        {
          heading: "Kim ko'radi",
          blocks: [
            {
              ul: [
                "Sartaroshlar o'zlariga yozilgan mijozlarning ismini ko'radi; mijozlar sartarosh profillari, rasmlari va sharhlarini ko'radi.",
                "Ilovaning ishlashini ta'minlaydigan xizmatlar: Google Firebase (ma'lumotlar bazasi), rasmlar uchun bulutli xotira, Vercel (xosting) va Expo (push-bildirishnomalar). Ular ma'lumotlarni faqat bizning topshirig'imiz bilan qayta ishlaydi.",
              ],
            },
          ],
        },
        {
          heading: 'Xavfsizlik',
          blocks: [
            "Ma'lumotlar HTTPS orqali uzatiladi. Parollar xeshlanadi va biz ularni o'qiy olmaymiz. Ma'lumotlar bazasiga faqat xizmatning o'zi kira oladi.",
          ],
        },
        {
          heading: "Tanlovingiz va ma'lumotlarni o'chirish",
          blocks: [
            "Profilingizni ilovada tahrirlashingiz va akkauntingizni istalgan vaqtda o'chirishingiz mumkin: Profil → Akkauntni o'chirish. Nima o'chirilishi va nima saqlanib qolishi (ismsiz tugallangan yozuvlar, qoidabuzarlik haqidagi shikoyatlar va qisqa muddatli loglar) haqida — [akkauntni qanday o'chirish](@deleteAccount) sahifasida.",
          ],
        },
        { heading: 'Bolalar', blocks: ["Ilova 18 yosh va undan katta shaxslar uchun."] },
        { heading: 'Aloqa', blocks: ["Savollar yoki so'rovlar: {email}."] },
      ],
      updated: 'Oxirgi yangilanish: 2026-yil 30-noyabr.',
    },
    ru: {
      title: 'Политика конфиденциальности',
      description: 'Какие персональные данные собирает my barber, зачем и как их удалить.',
      intro: [
        '{app} связывает клиентов с барберами в Узбекистане. Эта политика объясняет, какие данные мы собираем, зачем и как их удалить.',
      ],
      sections: [
        {
          heading: 'Какие данные мы собираем',
          blocks: [
            {
              ul: [
                '**Клиенты:** имя и фамилия, номер телефона (он же логин), пароль (хранится только в виде хеша), фото профиля по желанию, ваши записи, сохранённые барберы и написанные вами отзывы.',
                '**Барберы:** всё перечисленное, а также дата рождения, расположение салона на карте, часы работы, услуги с ценами и фото портфолио. Профили барберов видны клиентам.',
                '**Данные устройства:** токен push-уведомлений и язык приложения — чтобы присылать уведомления о записях на вашем языке.',
                '**Местоположение:** если вы разрешите, оно используется только на телефоне, чтобы показать барберов рядом, не отправляется на наши серверы и не хранится.',
              ],
            },
            'Мы не используем рекламные и аналитические инструменты и не продаём персональные данные.',
          ],
        },
        {
          heading: 'Зачем мы их используем',
          blocks: [
            'Чтобы создать аккаунт, оформлять записи и управлять ими, показывать профили барберов и отзывы, присылать уведомления о ваших записях и обеспечивать безопасность сервиса (жалобы и блокировки).',
          ],
        },
        {
          heading: 'Кто их видит',
          blocks: [
            {
              ul: [
                'Барберы видят имена клиентов, которые к ним записались; клиенты видят профили барберов, фото и отзывы.',
                'Сервисы, которые обеспечивают работу приложения: Google Firebase (база данных), облачное хранилище для фото, Vercel (хостинг) и Expo (push-уведомления). Они обрабатывают данные только по нашему поручению.',
              ],
            },
          ],
        },
        {
          heading: 'Безопасность',
          blocks: [
            'Данные передаются по HTTPS. Пароли хешируются, и мы не можем их прочитать. Доступ к базе данных есть только у самого сервиса.',
          ],
        },
        {
          heading: 'Ваш выбор и удаление данных',
          blocks: [
            'Профиль можно изменить в приложении, а аккаунт — удалить в любой момент: Профиль → Удалить аккаунт. Что удаляется и что остаётся (завершённые записи без имени, жалобы о нарушениях и кратковременные логи) — на странице [как удалить аккаунт](@deleteAccount).',
          ],
        },
        { heading: 'Дети', blocks: ['Приложение предназначено для лиц от 18 лет.'] },
        { heading: 'Контакты', blocks: ['Вопросы и запросы: {email}.'] },
      ],
      updated: 'Последнее обновление: 30 ноября 2026 г.',
    },
  },

  terms: {
    en: {
      title: 'Terms of Service',
      description: 'The rules for using my barber as a client or a barber.',
      intro: [
        'These terms govern your use of {app}. By creating an account or using the app you agree to them.',
      ],
      sections: [
        {
          heading: 'The service',
          blocks: [
            '{app} lets clients find barbers and book appointments. We provide the platform; the haircut or other service is provided by the barber, who is responsible for it, its price and the premises. We are not a party to that service.',
          ],
        },
        {
          heading: 'Your account',
          blocks: [
            {
              ul: [
                'You must be 18 or older and give accurate information.',
                'Keep your password secret; you are responsible for what happens under your account.',
                'You can delete your account at any time: Profile → Delete account.',
              ],
            },
          ],
        },
        {
          heading: 'Bookings',
          blocks: [
            {
              ul: [
                'A booking is an agreement between the client and the barber for a time slot.',
                'Please cancel in the app if you cannot come, so the slot can go to someone else. Repeated no-shows may lead us to limit an account.',
                'Payment is made to the barber directly; the app does not process payments.',
              ],
            },
          ],
        },
        {
          heading: 'Barbers',
          blocks: [
            'Barber profiles, photos, services and prices must be truthful and belong to you. We may hide or remove a profile that is misleading or breaks these terms.',
          ],
        },
        {
          heading: 'Reviews and content',
          blocks: [
            'Reviews must be honest and about a real visit. Do not post offensive, illegal or misleading content or content that is not yours. You can report or block another user in the app; we may remove content and suspend accounts that break these rules.',
          ],
        },
        {
          heading: 'Availability and liability',
          blocks: [
            'We work to keep the app running but do not promise it will always be available or error free. To the extent the law allows, we are not liable for the barber’s service or for losses that result from using the app.',
          ],
        },
        {
          heading: 'Changes and contact',
          blocks: [
            'We may update these terms; the date below shows the latest version. Questions: {email}. See also our [Privacy Policy](@privacy).',
          ],
        },
      ],
      updated: 'Last updated: 30 November 2026.',
    },
    uz: {
      title: 'Foydalanish shartlari',
      description: "my barber'dan mijoz yoki sartarosh sifatida foydalanish qoidalari.",
      intro: [
        "Ushbu shartlar {app} ilovasidan foydalanish tartibini belgilaydi. Akkaunt yaratish yoki ilovadan foydalanish orqali siz ularga rozilik bildirasiz.",
      ],
      sections: [
        {
          heading: 'Xizmat',
          blocks: [
            "{app} mijozlarga sartaroshlarni topish va ularga yozilish imkonini beradi. Biz platformani taqdim etamiz; soch olish yoki boshqa xizmatni sartarosh ko'rsatadi va u xizmat, uning narxi hamda joy uchun javobgar. Biz bu xizmatda tomon emasmiz.",
          ],
        },
        {
          heading: 'Akkauntingiz',
          blocks: [
            {
              ul: [
                "18 yoshdan katta bo'lishingiz va to'g'ri ma'lumot berishingiz kerak.",
                "Parolingizni sir saqlang; akkauntingizda sodir bo'ladigan harakatlar uchun siz javobgarsiz.",
                "Akkauntingizni istalgan vaqtda o'chirishingiz mumkin: Profil → Akkauntni o'chirish.",
              ],
            },
          ],
        },
        {
          heading: 'Yozuvlar',
          blocks: [
            {
              ul: [
                "Yozuv — mijoz va sartarosh o'rtasidagi muayyan vaqt bo'yicha kelishuv.",
                "Kela olmasangiz, yozuvni ilovada bekor qiling — bu vaqt boshqa mijozga o'tadi. Takroriy kelmasliklar akkauntni cheklashimizga sabab bo'lishi mumkin.",
                "To'lov to'g'ridan-to'g'ri sartaroshga qilinadi; ilova to'lovlarni qabul qilmaydi.",
              ],
            },
          ],
        },
        {
          heading: 'Sartaroshlar',
          blocks: [
            "Sartarosh profillari, rasmlari, xizmatlari va narxlari haqqoniy va o'zingizniki bo'lishi kerak. Chalg'ituvchi yoki ushbu shartlarni buzadigan profilni yashirishimiz yoki o'chirishimiz mumkin.",
          ],
        },
        {
          heading: 'Sharhlar va kontent',
          blocks: [
            "Sharhlar halol va haqiqiy tashrif haqida bo'lishi kerak. Haqoratli, noqonuniy, chalg'ituvchi yoki sizga tegishli bo'lmagan kontentni joylamang. Ilovada boshqa foydalanuvchi ustidan shikoyat qilishingiz yoki uni bloklashingiz mumkin; qoidalarni buzgan kontentni o'chirishimiz va akkauntlarni to'xtatib qo'yishimiz mumkin.",
          ],
        },
        {
          heading: 'Mavjudlik va javobgarlik',
          blocks: [
            "Ilova ishlab turishi uchun harakat qilamiz, lekin u har doim mavjud yoki xatosiz bo'lishini va'da qilmaymiz. Qonun ruxsat bergan darajada biz sartarosh xizmati yoki ilovadan foydalanish natijasida yuzaga kelgan zararlar uchun javobgar emasmiz.",
          ],
        },
        {
          heading: "O'zgarishlar va aloqa",
          blocks: [
            "Biz ushbu shartlarni yangilashimiz mumkin; quyidagi sana so'nggi versiyani ko'rsatadi. Savollar: {email}. Shuningdek qarang: [Maxfiylik siyosati](@privacy).",
          ],
        },
      ],
      updated: 'Oxirgi yangilanish: 2026-yil 30-noyabr.',
    },
    ru: {
      title: 'Условия использования',
      description: 'Правила использования my barber для клиентов и барберов.',
      intro: [
        'Эти условия регулируют использование {app}. Создавая аккаунт или пользуясь приложением, вы соглашаетесь с ними.',
      ],
      sections: [
        {
          heading: 'Сервис',
          blocks: [
            '{app} помогает клиентам находить барберов и записываться к ним. Мы предоставляем платформу; стрижку или другую услугу оказывает барбер, который отвечает за неё, её цену и помещение. Мы не являемся стороной этой услуги.',
          ],
        },
        {
          heading: 'Ваш аккаунт',
          blocks: [
            {
              ul: [
                'Вам должно быть не меньше 18 лет, а указанные данные должны быть точными.',
                'Храните пароль в секрете; вы отвечаете за всё, что происходит в вашем аккаунте.',
                'Удалить аккаунт можно в любой момент: Профиль → Удалить аккаунт.',
              ],
            },
          ],
        },
        {
          heading: 'Записи',
          blocks: [
            {
              ul: [
                'Запись — это договорённость между клиентом и барбером о времени визита.',
                'Если не можете прийти, отмените запись в приложении, чтобы время досталось другому клиенту. Повторные неявки могут привести к ограничению аккаунта.',
                'Оплата производится барберу напрямую; приложение не принимает платежи.',
              ],
            },
          ],
        },
        {
          heading: 'Барберы',
          blocks: [
            'Профили, фото, услуги и цены барберов должны быть правдивыми и принадлежать вам. Мы можем скрыть или удалить профиль, который вводит в заблуждение или нарушает эти условия.',
          ],
        },
        {
          heading: 'Отзывы и контент',
          blocks: [
            'Отзывы должны быть честными и о реальном визите. Не публикуйте оскорбительный, незаконный, вводящий в заблуждение или чужой контент. В приложении можно пожаловаться на другого пользователя или заблокировать его; мы можем удалять контент и приостанавливать аккаунты, нарушающие правила.',
          ],
        },
        {
          heading: 'Доступность и ответственность',
          blocks: [
            'Мы стараемся, чтобы приложение работало, но не обещаем, что оно всегда будет доступно и без ошибок. В пределах, допускаемых законом, мы не несём ответственности за услугу барбера и за убытки, возникшие при использовании приложения.',
          ],
        },
        {
          heading: 'Изменения и контакты',
          blocks: [
            'Мы можем обновлять эти условия; дата ниже указывает последнюю версию. Вопросы: {email}. См. также [Политику конфиденциальности](@privacy).',
          ],
        },
      ],
      updated: 'Последнее обновление: 30 ноября 2026 г.',
    },
  },

  deleteAccount: {
    en: {
      title: 'Delete your {app} account',
      description: 'How to delete your my barber account and what is removed.',
      intro: [
        'You can delete your account, as a client or as a barber, and the personal data attached to it. Deleting is permanent and cannot be undone.',
      ],
      sections: [
        {
          heading: 'In the app (fastest)',
          blocks: [
            {
              ol: [
                'Open the app and sign in.',
                'Go to the Profile tab.',
                'Tap “Delete account”, enter your password and confirm.',
              ],
            },
          ],
        },
        {
          heading: 'If you cannot use the app',
          blocks: [
            'Email {emailDelete} from a message that includes your phone number or username and says you want the account deleted. We may ask a question only you can answer before we delete anything. We delete the account within 30 days.',
          ],
        },
        {
          heading: 'What is deleted',
          blocks: [
            {
              ul: [
                'Your profile: name, phone number, username, password and profile photo.',
                'For barbers: portfolio photos, services, working hours and the salon location.',
                'Saved barbers, notifications, blocks, and reviews you wrote (or, for a barber, received).',
                'Your upcoming bookings are cancelled and the other side is notified.',
              ],
            },
          ],
        },
        {
          heading: 'What we keep',
          blocks: [
            {
              ul: [
                'Finished bookings stay in the other person’s history and earnings, with no name attached.',
                'Reports about abuse that moderators may still need.',
                'Short-lived server logs, which are removed automatically within 30 days.',
              ],
            },
          ],
        },
      ],
    },
    uz: {
      title: "{app} akkauntini o'chirish",
      description: "my barber akkauntini qanday o'chirish va nima o'chiriladi.",
      intro: [
        "Mijoz yoki sartarosh sifatidagi akkauntingizni va unga bog'langan shaxsiy ma'lumotlarni o'chirishingiz mumkin. O'chirish butunlay amalga oshiriladi va uni qaytarib bo'lmaydi.",
      ],
      sections: [
        {
          heading: 'Ilovada (eng tez)',
          blocks: [
            {
              ol: [
                'Ilovani oching va akkauntingizga kiring.',
                "«Profil» bo'limiga o'ting.",
                "«Akkauntni o'chirish» tugmasini bosing, parolingizni kiriting va tasdiqlang.",
              ],
            },
          ],
        },
        {
          heading: "Ilovadan foydalana olmasangiz",
          blocks: [
            "{emailDelete} manziliga telefon raqamingiz yoki loginingiz ko'rsatilgan va akkauntni o'chirishni so'ragan xat yuboring. Biror narsani o'chirishdan oldin faqat siz javob bera oladigan savol berishimiz mumkin. Akkaunt 30 kun ichida o'chiriladi.",
          ],
        },
        {
          heading: "Nima o'chiriladi",
          blocks: [
            {
              ul: [
                'Profilingiz: ism, telefon raqami, login, parol va profil rasmi.',
                'Sartaroshlar uchun: portfolio rasmlari, xizmatlar, ish vaqti va salon manzili.',
                "Saqlangan sartaroshlar, bildirishnomalar, bloklashlar va siz yozgan (sartarosh uchun — sizga yozilgan) sharhlar.",
                "Kelgusi yozuvlaringiz bekor qilinadi va ikkinchi tomonga xabar beriladi.",
              ],
            },
          ],
        },
        {
          heading: 'Nima saqlanadi',
          blocks: [
            {
              ul: [
                'Tugallangan yozuvlar boshqa tomonning tarixi va daromadida ismsiz qoladi.',
                "Moderatorlarga hali kerak bo'lishi mumkin bo'lgan qoidabuzarlik haqidagi shikoyatlar.",
                "Qisqa muddatli server loglari — ular 30 kun ichida avtomatik o'chiriladi.",
              ],
            },
          ],
        },
      ],
    },
    ru: {
      title: 'Удаление аккаунта {app}',
      description: 'Как удалить аккаунт my barber и что при этом удаляется.',
      intro: [
        'Вы можете удалить свой аккаунт клиента или барбера и связанные с ним персональные данные. Удаление окончательное, отменить его нельзя.',
      ],
      sections: [
        {
          heading: 'В приложении (быстрее всего)',
          blocks: [
            {
              ol: [
                'Откройте приложение и войдите в аккаунт.',
                'Перейдите во вкладку «Профиль».',
                'Нажмите «Удалить аккаунт», введите пароль и подтвердите.',
              ],
            },
          ],
        },
        {
          heading: 'Если вы не можете воспользоваться приложением',
          blocks: [
            'Напишите на {emailDelete}: укажите номер телефона или логин и попросите удалить аккаунт. Перед удалением мы можем задать вопрос, на который можете ответить только вы. Мы удаляем аккаунт в течение 30 дней.',
          ],
        },
        {
          heading: 'Что удаляется',
          blocks: [
            {
              ul: [
                'Ваш профиль: имя, номер телефона, логин, пароль и фото профиля.',
                'Для барберов: фото портфолио, услуги, часы работы и расположение салона.',
                'Сохранённые барберы, уведомления, блокировки и отзывы, которые вы написали (для барбера — которые вы получили).',
                'Ваши предстоящие записи отменяются, другая сторона получает уведомление.',
              ],
            },
          ],
        },
        {
          heading: 'Что остаётся',
          blocks: [
            {
              ul: [
                'Завершённые записи остаются в истории и доходах другой стороны — без вашего имени.',
                'Жалобы о нарушениях, которые ещё могут понадобиться модераторам.',
                'Кратковременные серверные логи, которые удаляются автоматически в течение 30 дней.',
              ],
            },
          ],
        },
      ],
    },
  },
};
