export function buildBillWhatsAppUrl(params: {
  farmerName: string
  village: string
  totalBilled: number
  totalPaid: number
  totalDue: number
  lines: string[]
  lang: 'en' | 'hi'
  phone?: string
}): string {
  const { farmerName, village, totalBilled, totalPaid, totalDue, lines, lang, phone } = params
  const header =
    lang === 'hi'
      ? `नमस्ते ${farmerName} जी,\nधरती एग्री रेंटल्स (कोई GST नहीं) — आपका बिल विवरण (${village}):`
      : `Namaste ${farmerName},\nDharti Agri Rentals (No GST) — Your bill summary (${village}):`
  const footer =
    lang === 'hi'
      ? `\nकुल बिल: ₹${totalBilled}\nजमा राशि: ₹${totalPaid}\nबकाया राशि: ₹${totalDue}\n(डेमो विवरण — भुगतान नकद / UPI / फसल बिक्री के बाद)`
      : `\nTotal Bill: ₹${totalBilled}\nPaid: ₹${totalPaid}\nBalance Due: ₹${totalDue}\n(Demo summary — Cash / UPI / After Crop Sale)`

  const text = `${header}\n${lines.map((l) => `• ${l}`).join('\n')}${footer}`
  const digits = (phone ?? '').replace(/\D/g, '')
  const target = digits.length >= 10 ? (digits.length === 10 ? `91${digits}` : digits) : ''
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`
}
