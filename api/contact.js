/* global process */
export default async function handler(req, res) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Parse the incoming request body
  const { name, email, contact, message, type = 'Contact Form' } = req.body;
  const contactInfo = (contact || email || '').trim();

  if (!contactInfo) {
    return res.status(400).json({ error: 'Email or phone number is required' });
  }

  // Build the email HTML dynamically based on the form type
  const htmlContent = `
    <h2>New Submission: ${type}</h2>
    ${name ? `<p><strong>Name:</strong> ${name}</p>` : ''}
    <p><strong>${contact && !email ? 'Contact (Email / Phone)' : 'Email / Contact'}:</strong> ${contactInfo}</p>
    ${message ? `<p><strong>Message:</strong><br/>${message}</p>` : ''}
  `;

  try {
    // Send email using Resend REST API securely from the backend
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM_EMAIL || 'Efecto Agency <info@efectoagency.com>',
        to: process.env.CONTACT_TO_EMAIL || 'dvcreativo@gmail.com',
        subject: `New ${type} Inquiry from ${name || contactInfo}`,
        html: htmlContent
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Failed to send email');
    }

    const data = await response.json();

    // Log inquiry in Supabase (namespaced public.efecto_inquiries table)
    const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
    const sbKey = (
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      ''
    ).trim();

    if (sbUrl && sbKey) {
      const headers = {
        apikey: sbKey,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      };
      if (sbKey.startsWith('eyJ')) {
        headers.Authorization = `Bearer ${sbKey}`;
      }

      fetch(`${sbUrl}/rest/v1/efecto_inquiries`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type,
          name: name || '',
          contact: contactInfo,
          message: message || '',
          status: 'new',
        }),
      }).catch((err) => console.error('Supabase inquiry log skipped:', err));
    }

    return res.status(200).json({ success: true, data });

  } catch (error) {
    console.error('Resend API Error:', error);
    return res.status(500).json({ error: error.message });
  }
}
