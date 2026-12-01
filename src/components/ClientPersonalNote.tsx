import React from 'react';
import {clientPersonalNoteText,intakeContactFirstName} from '../utils/clientPersonalNote';

export function ClientPersonalNote({message='',contactDisplayName=''}:{message?:string;contactDisplayName?:string}) {
  const text=clientPersonalNoteText(message);
  if(!text)return null;
  const firstName=intakeContactFirstName(contactDisplayName);
  return <section className="pc-personal-note" aria-labelledby="pc-personal-note-heading">
    <h3 id="pc-personal-note-heading">A little note from {firstName || 'your intake team'}</h3>
    <p className="pc-small pc-personal-note-contact">Your PsychologyCare intake contact</p>
    <p className="pc-personal-note-message">{text}</p>
  </section>;
}
