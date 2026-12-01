import {AFTER_HOURS_RULE} from '../utils/clientServicePolicy';
import React,{useState} from 'react';
import {ClientWaitlistFields} from './ClientWaitlistFields';
import type {WaitlistPreference} from '../utils/clientPreferenceState';
import {clientAppointmentLabel} from '../utils/clientAppointmentLabel';
import {intakeContactFirstName} from '../utils/clientPersonalNote';
import {availableFromLabel,biographyPreview,compactConsultingDays} from '../utils/clientCardDisplay';
import {MapPin,Video,CalendarDays,Check,MessageCircle,Users,HeartHandshake} from 'lucide-react';
import type {ClientPreviewProfile} from '../utils/clientPagePreview';
export const money=(n:number)=>new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD'}).format(n);
export const firstName=(name:string)=>intakeContactFirstName(name)||'this practitioner';
export type AppointmentLine=ClientPreviewProfile['locations'][number]['lines'][number];
export function AppointmentDescription({line,compact=false}:{line:AppointmentLine;compact?:boolean}){
 const from=availableFromLabel(line.commencement,line.commencementLabel);
 return <span className="pc-slot-description"><strong>{clientAppointmentLabel(line)}</strong><span className="pc-slot-location">{line.location}</span>{line.modality&&<span className="pc-slot-modality">{line.modality}</span>}{!compact&&from&&<span>Available from {from}</span>}{!compact&&line.fee&&<span className="pc-small">{money(line.fee.amount)} per session</span>}{!compact&&!from&&<span className="pc-small">Commencement date to be confirmed by intake</span>}</span>;
}
interface Props {profile:ClientPreviewProfile;selected:boolean;selectedSlots:string[];differentTime:boolean;waitlist?:WaitlistPreference;onWaitlist:(key:string,field:'days'|'times',value:string)=>void;question?:string;questionOpen:boolean;reason?:string;onSelect:(key:string)=>void;onRemove:(key:string)=>void;onSlot:(key:string,slot:string)=>void;onDifferent:(key:string,value:boolean)=>void;onAsk:(key:string)=>void;onQuestion:(key:string,value:string)=>void;}
export const ClientPagePractitionerCard:React.FC<Props>=({profile:p,selected,selectedSlots,differentTime,waitlist,onWaitlist,question='',questionOpen,reason='',onSelect,onRemove,onSlot,onDifferent,onAsk,onQuestion})=>{
 const first=firstName(p.name),preview=biographyPreview(p.bio);
 const [bioExpanded,setBioExpanded]=useState(false);
 const noOptions="No appointments are currently listed at this location, but we're happy to explore future availability for you.";
 return <article id={`practitioner-${p.key}`} className={`pc-option-card${selected?' pc-option-selected':''}`} aria-label={p.name}>
  <header className="pc-card-header">{p.photo?<img src={p.photo} alt={p.name} className="pc-portrait" referrerPolicy="no-referrer"/>:<span className="pc-portrait pc-initial" aria-hidden="true">{first.charAt(0)}</span>}<div><h3>{p.name}</h3><p className="pc-profession">{p.title}</p>
   {!!p.displayAttributes?.length&&<ul className="pc-attributes" aria-label="Practitioner information">{p.displayAttributes.map((a:string)=><li key={a}>{/telehealth/i.test(a)?<Video size={14} aria-hidden="true"/>:/saturday/i.test(a)?<CalendarDays size={14} aria-hidden="true"/>:/client|adult|age/i.test(a)?<Users size={14} aria-hidden="true"/>:<MapPin size={14} aria-hidden="true"/>}<span>{a}</span></li>)}</ul>}
   {selected&&<span className="pc-selected-status"><Check size={14}/> In your preferences</span>}
  </div></header>
  <div className="pc-card-introduction">
   <section className="pc-bio"><h4>Get to know {first}</h4>{p.bio&&<p id={`bio-${p.key}`} className="pc-preserve">{bioExpanded?p.bio:preview.text}{!bioExpanded&&preview.truncated?'…':''}</p>}{preview.truncated&&<button type="button" className="pc-text-button pc-bio-toggle" aria-expanded={bioExpanded} aria-controls={`bio-${p.key}`} onClick={()=>setBioExpanded(value=>!value)}>{bioExpanded?'Read less':'Read more'}<span className="sr-only"> about {first}</span></button>}{p.profile&&<a href={p.profile} target="_blank" rel="noopener noreferrer" className="pc-profile-link">Get to know more about {first} ↗</a>}</section>
   {reason.trim()&&<section className="pc-recommendation"><h4><HeartHandshake size={16} aria-hidden="true"/>Why we've recommended {first}</h4><p className="pc-preserve">{reason}</p></section>}
   {p.note&&<aside className="pc-practitioner-note"><strong>Please note</strong><p>{p.note}</p></aside>}
  </div>
  <section className="pc-fees"><h4>Session fees</h4>
   {p.feeSummary.rates.length?<div className="pc-fee-tiles">{p.feeSummary.rates.map(r=><div className="pc-fee-tile" key={r.label}><h5>{r.label}</h5><p className="pc-full-fee" aria-label={`Full session fee: ${money(r.fee)}`}>{money(r.fee).replace(/\.00$/,'')}</p>{r.outOfPocket!==null&&<div className="pc-after-medicare"><p className="pc-out-of-pocket" aria-label={`Estimated out-of-pocket cost after Medicare: ${money(r.outOfPocket)}`}>{money(r.outOfPocket)}*</p><p className="pc-estimate-label">Estimated out-of-pocket cost</p></div>}</div>)}</div>:<p className="pc-preserve">{p.fees||'Our intake team will confirm the applicable session fee.'}</p>}
   <p className="pc-small pc-fee-policy">{AFTER_HOURS_RULE}</p>
   {p.feeSummary.rebate!==null&&p.feeSummary.rebate>0?<p className="pc-small pc-rebate-footnote">*With an eligible Medicare rebate of {money(p.feeSummary.rebate)}. The full session fee is payable, with eligible Medicare rebates processed separately.</p>:<p className="pc-small pc-rebate-footnote">{p.feeSummary.rebateStatus==='not-eligible'?'A Medicare rebate is not available for this service. No out-of-pocket estimate is shown.':p.rebate&&!/^\$?0(?:\.00)?$/.test(p.rebate.trim())?p.rebate:'Please ask intake to confirm whether a Medicare rebate applies. No out-of-pocket estimate is shown.'} The full session fee is payable.</p>}
   {p.feeSummary.rates.length>0&&p.feeSummary.notes.some(n=>/additional|original fee/i.test(n))&&<div className="pc-fee-conditions"><strong>Additional fee information</strong><p className="pc-small pc-preserve">{p.fees}</p></div>}
   {p.feeSummary.notes.filter(n=>/approved individual fee arrangement|confirm the applicable rebate and fee/i.test(n)).map(note=><p key={note} className="pc-small">{note}</p>)}
  </section>
  <div className="pc-card-details">
   {p.hours.trim()&&<section className="pc-consulting"><h4>Usual consulting days</h4><p className="pc-preserve">{compactConsultingDays(p.hours)}</p><p className="pc-small">Usual consulting days do not indicate current appointment availability.</p></section>}
   <section className="pc-appointments"><h4>Appointment options</h4>{p.locations.map((loc,li)=><div key={`${loc.name}-${li}`} className="pc-location-group"><h5><MapPin size={15}/>{loc.name}</h5>{loc.note&&<p className="pc-small pc-preserve">{loc.note}</p>}{loc.lines.some(l=>l.selectable)?<div className="pc-slot-list">{loc.lines.map(line=>line.selectable?<label key={line.id} className={`pc-slot${selectedSlots.includes(line.id)?' is-selected':''}`}><input type="checkbox" checked={selectedSlots.includes(line.id)} onChange={()=>onSlot(p.key,line.id)} aria-label={`${p.name}: ${line.text}, ${loc.name}, ${line.frequency}`}/><AppointmentDescription line={line}/>{selectedSlots.includes(line.id)&&<Check className="pc-slot-tick" size={18} aria-hidden="true"/>}</label>:<p className="pc-small pc-preserve" key={line.id}>{line.text}</p>)}</div>:<p className="pc-small">{noOptions}</p>}</div>)}{!p.locations.length&&<p className="pc-small">{noOptions}</p>}<label className={`pc-different-time${differentTime?' is-selected':''}`}><input type="checkbox" checked={differentTime} onChange={e=>onDifferent(p.key,e.target.checked)}/><span>I'd like to explore other appointment days or times.</span></label>{differentTime&&<ClientWaitlistFields name={p.name} value={waitlist} onChange={(field,value)=>onWaitlist(p.key,field,value)}/>}<p className="pc-small">All appointment options are subject to confirmation by our intake team. All times are displayed in Melbourne local time.</p></section>
   {p.leave&&<aside className="pc-leave"><CalendarDays size={18}/><div><h4>Upcoming leave</h4><p className="pc-preserve">{p.leave}</p></div></aside>}
   <footer><div className="pc-card-actions"><button type="button" className="btn btn-primary" aria-pressed={selected} onClick={()=>onSelect(p.key)}>{selected?<><Check size={16}/> Interested in seeing {first}</>:<>I'm interested in seeing {first}</>}</button><button type="button" className="btn btn-outline" onClick={()=>onAsk(p.key)}><MessageCircle size={16}/>Ask us a question</button></div>{selected&&<button type="button" className="pc-text-button" onClick={()=>onRemove(p.key)}>Remove from preferences</button>}{questionOpen&&<label className="pc-field">Question about {p.name}<textarea id={`question-${p.key}`} rows={3} maxLength={1500} value={question} onChange={e=>onQuestion(p.key,e.target.value)} placeholder={`What would you like to ask about ${first}?`}/><span className="pc-small">You don't need to select this practitioner to ask a question. Please avoid repeating sensitive intake information.</span></label>}</footer>
  </div>
 </article>;
};
