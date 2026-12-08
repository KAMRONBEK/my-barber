import { BookingStatus } from "@/lib/api";

export const BOOKING_LABEL: Record<BookingStatus, string> = {
  pending_confirmation: "Ждёт ответа",
  confirmed: "Подтверждена",
  declined: "Отклонена барбером",
  cancelled: "Отменена",
  rescheduled: "Перенесена",
  completed: "Завершена",
  no_show: "Не пришёл",
};

export const BOOKING_COLOR = {
  pending_confirmation: "warning",
  confirmed: "info",
  declined: "error",
  cancelled: "dark",
  rescheduled: "info",
  completed: "success",
  no_show: "error",
} as const;

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
