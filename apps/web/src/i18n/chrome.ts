import type { Locale } from './routes';

/** Header and footer texts. */
export const CHROME: Record<
  Locale,
  {
    forBarbers: string;
    contact: string;
    privacy: string;
    terms: string;
    deleteAccount: string;
    language: string;
    home: string;
  }
> = {
  uz: {
    forBarbers: 'Sartaroshlar uchun',
    contact: 'Aloqa',
    privacy: 'Maxfiylik',
    terms: 'Foydalanish shartlari',
    deleteAccount: "Akkauntni o'chirish",
    language: 'Til',
    home: 'Bosh sahifa',
  },
  ru: {
    forBarbers: 'Для барберов',
    contact: 'Контакты',
    privacy: 'Конфиденциальность',
    terms: 'Условия использования',
    deleteAccount: 'Удалить аккаунт',
    language: 'Язык',
    home: 'Главная',
  },
  en: {
    forBarbers: 'For barbers',
    contact: 'Contact',
    privacy: 'Privacy',
    terms: 'Terms',
    deleteAccount: 'Delete account',
    language: 'Language',
    home: 'Home',
  },
};
