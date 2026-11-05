/* ===================================================================
   VIGO STORE — Direct UPI Payments Engine
   Supports dynamic UPI URI generation, QR codes & 12-digit UTR validation.
   Compatible with Google Pay, PhonePe, Paytm, BHIM, CRED & any Indian bank.
   =================================================================== */

export interface UpiPaymentDetails {
  upiId: string;
  payeeName: string;
  amount: number;
  orderId: string;
  note?: string;
}

/**
 * Generate standard NPCI UPI payment deep-link URI
 * Format: upi://pay?pa=<upi_id>&pn=<name>&am=<amount>&cu=INR&tn=<note>
 */
export function generateUpiUri({
  upiId,
  payeeName,
  amount,
  orderId,
  note,
}: UpiPaymentDetails): string {
  const transactionNote = note || `Order_${orderId.slice(0, 8)}`;
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: transactionNote,
  });

  return `upi://pay?${params.toString()}`;
}

/**
 * Generate a dynamic QR code image URL for instant UPI scanning
 * Uses standard QR code image service without extra heavy dependencies
 */
export function generateUpiQrUrl(upiUri: string, size = 300): string {
  const encoded = encodeURIComponent(upiUri);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${encoded}`;
}

/**
 * Validate standard Indian Banking 12-digit UTR (Unique Transaction Reference)
 * Every UPI payment (GPay, PhonePe, Paytm, BHIM) provides a 12-digit numeric reference
 */
export function isValidUtrNumber(utr: string): boolean {
  return /^\d{12}$/.test(utr.trim());
}
