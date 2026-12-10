const DEFAULT_WHATSAPP_PHONE = '917204094741';

export const getWhatsAppPhoneNumber = () =>
  process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER || DEFAULT_WHATSAPP_PHONE;

const DEFAULT_CAKE_WHATSAPP_PHONE = '919778349399';

export const getCakeWhatsAppPhoneNumber = () =>
  process.env.NEXT_PUBLIC_CAKE_WHATSAPP_PHONE_NUMBER ||
  DEFAULT_CAKE_WHATSAPP_PHONE;

export const buildWhatsAppUrl = (phone: string, text: string) => {
  const normalizedPhone = phone.replace(/[^\d]/g, '');
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(text)}`;
};

export const preopenWhatsAppWindow = (): Window | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.open('', '_blank', 'noopener,noreferrer');
  } catch {
    return null;
  }
};

export const openWhatsAppUrl = (
  url: string,
  preopened?: Window | null,
  fallbackToSameTab = true
) => {
  if (typeof window === 'undefined') return;

  if (preopened && !preopened.closed) {
    try {
      preopened.location.href = url;
      preopened.focus?.();
      return;
    } catch {
      // fall through to normal open
    }
  }

  const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
  if (!newWindow && fallbackToSameTab) {
    window.location.href = url;
  }
};
