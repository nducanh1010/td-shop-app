export type SupportedLocale = 'vi' | 'en';

export const DEFAULT_LOCALE: SupportedLocale = 'vi';

const MESSAGES: Record<string, Record<SupportedLocale, string>> = {
  'Internal server error': {
    vi: 'Lỗi hệ thống nội bộ',
    en: 'Internal server error',
  },
  Unauthorized: {
    vi: 'Chưa xác thực hoặc phiên đăng nhập đã hết hạn',
    en: 'Unauthorized',
  },
  'Invalid credentials': {
    vi: 'Tên đăng nhập hoặc mật khẩu không chính xác',
    en: 'Invalid credentials',
  },
  Forbidden: {
    vi: 'Bạn không có quyền thực hiện thao tác này',
    en: 'Forbidden',
  },
  'Not Found': {
    vi: 'Không tìm thấy tài nguyên yêu cầu',
    en: 'Not Found',
  },
  'Too Many Requests': {
    vi: 'Quá nhiều yêu cầu, vui lòng thử lại sau',
    en: 'Too Many Requests',
  },
  'Validation failed (numeric string is expected)': {
    vi: 'Tham số phải là số nguyên hợp lệ',
    en: 'Validation failed (numeric string is expected)',
  },
};

/**
 * Resolves the requested locale from the Accept-Language header, defaulting to Vietnamese (`vi`).
 */
export function resolveLocale(headerValue?: string | string[]): SupportedLocale {
  if (!headerValue) {
    return DEFAULT_LOCALE;
  }
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  const normalized = raw.trim().toLowerCase();
  if (normalized.startsWith('en')) {
    return 'en';
  }
  if (normalized.startsWith('vi')) {
    return 'vi';
  }
  return DEFAULT_LOCALE;
}

/**
 * Translates known system/auth messages into the resolved locale.
 */
export function translateMessage(
  message: string | string[],
  locale: SupportedLocale,
): string | string[] {
  if (Array.isArray(message)) {
    return message.map((item) => MESSAGES[item]?.[locale] ?? item);
  }
  return MESSAGES[message]?.[locale] ?? message;
}
