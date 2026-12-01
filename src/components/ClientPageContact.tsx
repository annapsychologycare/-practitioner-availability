import React from 'react';

// Verified existing app contact source: DEFAULT_EMAIL_TEMPLATE_CONFIG.signature,
// src/emailTemplateConfig.ts. Static public details only; no browser-stored config.
export function ClientPageContact({externalTest}:{externalTest:boolean}) {
 return <section className="pc-contact-footer" aria-label="PsychologyCare contact and privacy information">
  <h3>PsychologyCare</h3>
  <p><a href="tel:0390881122">03 9088 1122</a><span aria-hidden="true"> · </span><a href="mailto:info@psychologycare.com.au">info@psychologycare.com.au</a></p>
  <p><a href="https://www.psychologycare.com.au" target="_blank" rel="noopener noreferrer">www.psychologycare.com.au</a></p>
  <p className="pc-small">Privacy in this test: {externalTest?'only share fictional details. Sharing preferences sends them to the restricted test email queue; delivery is not confirmed here.':'choices stay only in this open preview and are not sent or saved.'} Do not include sensitive personal or clinical information.</p>
 </section>;
}
