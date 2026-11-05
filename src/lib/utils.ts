/* ===================================================================
   Utility helpers
   =================================================================== */

type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ClassValue[]
  | Record<string, boolean | null | undefined>;

/** Simple clsx implementation to avoid external dependency issues */
function clsx(...args: ClassValue[]): string {
  const classes: string[] = [];

  for (const arg of args) {
    if (!arg) continue;
    if (typeof arg === 'string') {
      classes.push(arg);
    } else if (Array.isArray(arg)) {
      const inner = clsx(...arg);
      if (inner) classes.push(inner);
    } else if (typeof arg === 'object') {
      for (const [key, value] of Object.entries(arg)) {
        if (value) classes.push(key);
      }
    }
  }

  return classes.join(' ');
}

/** Merge Tailwind class names */
export function cn(...inputs: ClassValue[]): string {
  return clsx(...inputs);
}

/** Format price in INR */
export function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Generate a WhatsApp click-to-chat URL with a pre-filled message */
export function whatsappOrderLink(
  phone: string,
  productName: string,
  price: number
): string {
  const message = encodeURIComponent(
    `Hi! I'd like to order:\n\n` +
    `🛍️ *${productName}*\n` +
    `💰 Price: ${formatPrice(price)}\n\n` +
    `Please share the payment and delivery details.`
  );
  return `https://wa.me/${phone}?text=${message}`;
}

/** Create a URL-safe slug from a string */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Truncate text to a max length with ellipsis */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

/** Sleep helper for async operations */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Safe JSON parse */
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}
