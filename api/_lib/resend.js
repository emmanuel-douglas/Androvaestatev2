// Transactional email through Resend's HTTP API (no SDK needed in Workers).
export async function sendEmail({ to, subject, lines }) {
  const { RESEND_API_KEY, RESEND_FROM_EMAIL, APP_URL } = process.env;
  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL || !to) return false;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL, to: [to], subject,
        text: [...lines, '', 'Androva Estate', (APP_URL || '').split(',')[0]].join('\n') // plain text only
      })
    });
    if (!response.ok) console.error('Resend refused the email:', response.status);
    return response.ok;
  } catch (error) {
    console.error('Resend:', error.message);
    return false;
  }
}
