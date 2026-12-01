import type {EmailTemplateConfig} from '../emailTemplateConfig';
import {intakeContactFirstName} from './clientPersonalNote';

export const CLIENT_OPTIONS_PREVIEW_ANCHOR = '#staff-client-options-preview';
const escape = (value:string) => value.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
const lines = (value:string) => escape(value).replace(/\r?\n/g,'<br>');

// Staff-only mock-up. The fragment is an internal preview action, NOT a client
// capability link. Copy/send remain disabled until secure client links exist.
// No clinical record, availability claim or automatic personalisation is imported.
export function buildClientInvitationEmail(clientName:string,note:string,senderName:string,practitioners:Array<{name:string;title:string}>,config:EmailTemplateConfig,_originalIntro:string):string {
 const s=config.signature;
 const firstName=intakeContactFirstName(clientName)||'there';
 const count=practitioners.length;
 const selection=count===1?'one practitioner who we feel may be well suited':`${count===2?'a couple of':'some'} practitioners who we feel may be well suited`;
 const anna=/^Anna(?:\s+Donaldson)?$/i.test(senderName.trim());
 const sender=anna?'Anna Donaldson':senderName.trim();
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>
 body{margin:0;padding:0;}a:focus-visible{outline:3px solid #9a82b6;outline-offset:4px;}
 @media(max-width:480px){.pc-email-outer{padding:12px 8px!important;}.pc-email-content{padding:24px 20px!important;}.pc-email-title{font-size:26px!important;}.pc-email-button{display:block!important;text-align:center!important;padding:15px 14px!important;}}
 </style></head><body style="margin:0;background:#f5f4f0;color:#36454f;font-family:Arial,Helvetica,sans-serif;">
 <div class="pc-email-outer" style="padding:24px 16px;">
 <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e6e0ed;border-radius:18px;overflow:hidden;">
 <div class="pc-email-content" style="padding:32px;">
 <img src="https://deploy-preview-3--pc-prac-availability.netlify.app/brand/psychologycare-email-logo.png" alt="PsychologyCare" width="180" style="display:block;width:180px;max-width:70%;height:auto;border:0;margin:0 0 28px;">
 <p style="margin:0 0 12px;font-size:15px;line-height:1.7;">Hi ${escape(firstName)},</p>
 <h1 class="pc-email-title" style="margin:0 0 20px;font-size:30px;line-height:1.2;letter-spacing:-.5px;color:#302448;font-weight:700;">Your personalised practitioner recommendations</h1>
 <p style="margin:0 0 14px;font-size:15px;line-height:1.8;">Thank you for taking the time to share a little about yourself with us.</p>
 <p style="margin:0 0 22px;font-size:15px;line-height:1.8;">Taking into consideration what you’ve shared, we’ve thoughtfully selected ${selection} to your individual needs and what you’re hoping to achieve through therapy.</p>
 ${note.trim()?`<div style="background:#EDF3EE;border-left:3px solid #527962;border-radius:0 10px 10px 0;padding:14px 18px;margin:0 0 22px;font-size:15px;line-height:1.8;">${lines(note)}</div>`:''}
 <div style="background:#f5f2f9;border:1px solid #e8e1f0;border-radius:14px;padding:22px;margin:0 0 24px;">
 <h2 style="margin:0 0 10px;color:#302448;font-size:19px;line-height:1.4;">Getting to know your recommended practitioners</h2>
 <p style="margin:0 0 18px;font-size:15px;line-height:1.8;">We’ve created a personalised page especially for you, where you can learn more about each practitioner, their therapeutic approach, session fees and appointment options.</p>
 <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;"><tr><td><a class="pc-email-button" data-client-options-preview="true" href="${CLIENT_OPTIONS_PREVIEW_ANCHOR}" style="display:inline-block;background:#51406C;border:1px solid #51406C;border-radius:28px;padding:15px 22px;color:#fff;font-size:15px;line-height:1.5;font-weight:bold;text-decoration:none;">Explore your personalised recommendations &rarr;</a></td></tr></table>
 </div>
 <p style="margin:0 0 24px;font-size:15px;line-height:1.8;">We understand how important it is to find a practitioner you feel comfortable with. You’re welcome to take your time exploring your options.</p>
 <h2 style="margin:0 0 8px;font-size:19px;line-height:1.5;color:#302448;">Your recommended practitioners</h2>
 <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin:0 0 24px;">${practitioners.map(p=>`<tr><td style="padding:12px 0;border-bottom:1px solid #eee9f3;"><strong style="display:block;font-size:15px;line-height:1.6;color:#302448;">${escape(p.name)}</strong><span style="display:block;font-size:14px;line-height:1.7;color:#69717b;">${escape(p.title)}</span></td></tr>`).join('')}</table>
 <h2 style="margin:0 0 10px;font-size:19px;line-height:1.5;color:#302448;">We’re here to help with your next steps</h2>
 <p style="margin:0 0 14px;font-size:15px;line-height:1.8;">Once you’ve had a chance to explore your options, you can share your practitioner and appointment preferences directly through your personalised page.</p>
 <p style="margin:0 0 14px;font-size:15px;line-height:1.8;">We’ll then review your preferences, check current availability and be in touch to help arrange your appointments.</p>
 <p style="margin:0 0 18px;font-size:14px;line-height:1.8;color:#527962;"><strong>Please note that appointments are subject to availability and are not confirmed until you hear from our intake team.</strong></p>
 <p style="margin:0 0 24px;font-size:15px;line-height:1.8;">If you’re unsure who to choose, have any questions or would prefer to talk through your options with us, please don’t hesitate to reach out. We’re more than happy to help.</p>
 <p style="margin:0 0 24px;font-size:15px;line-height:1.8;">Warmly,<br><strong style="color:#302448;">${escape(sender)}</strong><br>${anna?'Practice Manager<br>':''}PsychologyCare VIC</p>
 <div style="border-top:1px solid #e8e1ee;padding-top:20px;font-size:13px;line-height:1.9;color:#69717b;">
 <strong style="color:#302448;font-size:14px;">${escape(s.practice_name)}</strong><br>Phone: ${escape(s.phone)}${s.fax?` &nbsp; | &nbsp; Fax: ${escape(s.fax)}`:''}<br>
 ${escape(s.email)}<br>${escape(s.website)}<br>${lines(s.addresses)}
 ${s.footnote?`<p style="margin:10px 0 0;">${escape(s.footnote)}</p>`:''}</div>
 ${config.disclaimer?`<p style="margin:18px 0 0;font-size:13px;line-height:1.7;color:#72727b;">${lines(config.disclaimer)}</p>`:''}
 </div></div>
 <div style="max-width:568px;margin:16px auto 0;padding:12px 16px;border:1px dashed #c8bdd7;border-radius:10px;color:#645970;font-size:13px;line-height:1.7;"><strong>STAFF TEST ONLY — DO NOT SEND.</strong> The button opens the selected-practitioner preview inside the test app. Private client links and message delivery are not connected.</div>
 </div></body></html>`;
}
