const path = require('path');
const fs = require('fs');
const https = require('https');

// Presentation keyword map — presentation name -> keywords to detect in intake notes
const PRESENTATION_KEYWORDS = {
  'Anxiety': ['anxiety', 'anxious', 'panic attacks', 'panic', 'worry', 'worrying', 'nervousness', 'gad', 'social anxiety', 'generalised anxiety'],
  'Depression': ['depression', 'depressed', 'low mood', 'feeling down', 'hopeless', 'sadness', 'persistent sadness', 'major depressive'],
  'Trauma & PTSD': ['trauma', 'traumatic', 'ptsd', 'post-traumatic', 'flashback', 'complex trauma', 'childhood trauma', 'abuse', 'assault'],
  'ADHD': ['adhd', 'attention deficit', 'hyperactivity', 'inattentive', 'attention difficulties', 'add '],
  'Autism Spectrum': ['autism', 'autistic', 'asd', 'asperger', 'neurodivergent', 'neurodiversity'],
  'OCD': ['ocd', 'obsessive', 'compulsive', 'obsessions', 'compulsions'],
  'Eating Disorders': ['eating disorder', 'anorexia', 'bulimia', 'binge eating', 'restrictive eating', 'disordered eating'],
  'Relationship Issues': ['relationship issues', 'relationship difficulties', 'couple', 'marriage difficulties', 'partner issues', 'divorce', 'separation', 'infidelity'],
  'Grief & Loss': ['grief', 'bereavement', 'loss', 'died', 'death', 'mourning', 'bereaved'],
  'Stress': ['stress', 'stressed', 'overwhelmed', 'overwhelm'],
  'Burnout': ['burnout', 'burn out', 'burnt out', 'burned out', 'overworked'],
  'Sleep Issues': ['insomnia', 'sleep difficulties', 'sleep issues', 'sleep problems', 'not sleeping', 'poor sleep'],
  'LGBTQI+': ['lgbtq', 'lgbtqi', 'gay', 'lesbian', 'bisexual', 'transgender', 'trans ', 'queer', 'gender dysphoria', 'gender identity'],
  'Addiction': ['addiction', 'addicted', 'alcohol use', 'drug use', 'substance use', 'gambling', 'substance abuse'],
  'Anger Management': ['anger', 'angry', 'rage', 'aggression', 'aggressive', 'anger issues'],
  'Work-Related Issues': ['work stress', 'workplace', 'work difficulties', 'occupational', 'job stress', 'work-related'],
  'Chronic Pain': ['chronic pain', 'ongoing pain', 'fibromyalgia', 'persistent pain'],
  'Chronic Illness': ['chronic illness', 'health anxiety', 'long-term illness', 'physical health'],
  'Personality Disorders': ['personality disorder', 'bpd', 'borderline', 'borderline personality'],
  'Phobias': ['phobia', 'phobic', 'specific fear', 'fear of ', 'agoraphobia', 'agoraphobic'],
  'Self-Esteem': ['self-esteem', 'self esteem', 'self-worth', 'self worth', 'low confidence', 'self-confidence'],
  'Life Transitions': ['life transition', 'life change', 'adjustment', 'major change', 'transition'],
  'Family Issues': ['family issues', 'family conflict', 'family difficulties', 'parenting difficulties', 'parent-child'],
  'Perfectionism': ['perfectionism', 'perfectionist'],
  'Bipolar Disorder': ['bipolar', 'manic', 'mania', 'mood swings', 'mood episodes'],
  'Psychosis': ['psychosis', 'psychotic', 'schizophrenia', 'hallucinations', 'delusions'],
  'Perinatal': ['perinatal', 'postnatal', 'postpartum', 'pregnancy', 'new parent', 'maternal'],
  'Academic Issues': ['academic', 'school difficulties', 'study stress', 'university stress', 'exam stress'],
  'Social Difficulties': ['social difficulties', 'social skills', 'social isolation', 'making friends'],
  'Cultural Issues': ['cultural issues', 'multicultural', 'cultural background', 'cultural identity'],
};

const MODALITY_KEYWORDS = {
  'CBT': ['cbt', 'cognitive behavioural', 'cognitive behavioral', 'cognitive behaviour therapy'],
  'DBT': ['dbt', 'dialectical behaviour', 'dialectical behavior'],
  'EMDR': ['emdr', 'eye movement'],
  'ACT': [' act ', 'acceptance and commitment', 'acceptance & commitment'],
  'ISTDP': ['istdp', 'intensive short-term dynamic', 'short-term dynamic psychotherapy'],
  'Schema Therapy': ['schema therapy', 'schema focused', 'schema-focused'],
  'Psychodynamic': ['psychodynamic', 'psychoanalytic'],
  'Mindfulness': ['mindfulness', 'mindfulness-based', 'mbsr', 'mbct'],
  'Somatic': ['somatic', 'body-based', 'somatic experiencing', 'somatic therapist'],
  'Narrative Therapy': ['narrative therapy', 'narrative approach'],
  'IFS': ['ifs', 'internal family systems', 'parts work'],
  'Exposure Therapy': ['exposure therapy', 'exposure-based', 'exposure walks', 'graded exposure'],
};

function detectPresentations(textLower) {
  const found = [];
  for (const [presentation, keywords] of Object.entries(PRESENTATION_KEYWORDS)) {
    if (keywords.some(kw => textLower.includes(kw))) {
      found.push(presentation);
    }
  }
  return found;
}

function detectModality(textLower) {
  for (const [modality, keywords] of Object.entries(MODALITY_KEYWORDS)) {
    if (keywords.some(kw => textLower.includes(kw))) {
      return modality;
    }
  }
  return null;
}

function checkAgeRange(clientAge, ageRange) {
  if (!ageRange || !clientAge) return true;
  // CRM multi-select values are arrays, e.g. ["18 Yrs +", "25 Yrs +"].
  // Each entry is an accepted alternative, not an additional minimum age.
  const entries = Array.isArray(ageRange) ? ageRange : [ageRange];
  const ranges = entries.flatMap(entry => {
    const label = String(entry || '').trim();
    const range = label.match(/(\d+)\s*[-–]\s*(\d+)/);
    if (range) return [[Number(range[1]), Number(range[2])]];
    const minimum = label.match(/(\d+)\s*(?:years?|yrs?)?\s*\+/i);
    if (minimum) return [[Number(minimum[1]), Infinity]];
    const under = label.match(/under\s*(\d+)/i);
    if (under) return [[0, Number(under[1]) - 1]];
    return [];
  });
  return !ranges.length || ranges.some(([min, max]) => clientAge >= min && clientAge <= max);
}

function extractSummary(text, textLower) {
  // Age
  let age = null;
  const agePatterns = [
    /\b(\d{1,2})\s*(?:year[s]?\s*old|yo|y\.o\.?|yrs?\s*old)\b/i,
    /\bage[d]?\s*:?\s*(\d{1,2})\b/i,
    /\b(\d{1,2})\s*year[s]?\s*of\s*age\b/i,
    /\bdob[:\s]+\S+\s+\((\d{1,2})\s*years?\)/i,
  ];
  for (const pat of agePatterns) {
    const m = text.match(pat);
    if (m) { age = m[1]; break; }
  }

  // Try to calculate from DOB
  if (!age) {
    const dobMatch = text.match(/(?:dob|date of birth|born)[:\s]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i);
    if (dobMatch) {
      const parts = dobMatch[1].split(/[\/\-]/);
      if (parts.length === 3) {
        const year = parseInt(parts[2].length === 2 ? '19' + parts[2] : parts[2]);
        const month = parseInt(parts[1]) - 1;
        const day = parseInt(parts[0]);
        const dob = new Date(year, month, day);
        const today = new Date();
        let calcAge = today.getFullYear() - dob.getFullYear();
        const m = today.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) calcAge--;
        if (calcAge > 0 && calcAge < 120) age = String(calcAge);
      }
    }
  }

  // Client sex (from explicit mention or pronouns)
  let sex = null;
  if (textLower.match(/\b(sex|gender)\s*:?\s*(male|man|gentleman)\b/)) sex = 'Male';
  else if (textLower.match(/\b(sex|gender)\s*:?\s*(female|woman)\b/)) sex = 'Female';
  else {
    const sheCount = (textLower.match(/\bshe\b|\bher\b/g) || []).length;
    const heCount = (textLower.match(/\bhe\b|\bhim\b|\bhis\b/g) || []).length;
    if (sheCount > heCount + 1) sex = 'Female';
    else if (heCount > sheCount + 1) sex = 'Male';
  }

  // Clinician gender preference
  let gender = null;
  if (textLower.match(/prefer[s]?\s+(?:a\s+)?(?:female|woman)|female\s+(?:therapist|psychologist|clinician|practitioner)/)) {
    gender = 'Prefers female clinician';
  } else if (textLower.match(/prefer[s]?\s+(?:a\s+)?(?:male|man)|male\s+(?:therapist|psychologist|clinician|practitioner)/)) {
    gender = 'Prefers male clinician';
  }

  // Location
  let location_preference = null;
  if (textLower.match(/\bprahran\b|greville/)) location_preference = 'Greville St, Prahran';
  else if (textLower.match(/\bcamberwell\b|burke\s*rd/)) location_preference = 'Burke Rd, Camberwell';
  else if (textLower.match(/\bst[\s-]*kilda\b|victoria\s*st/)) location_preference = 'Victoria St, St Kilda';
  else if (textLower.match(/\b(telehealth|online|remote|zoom|video\s+call)\b/)) location_preference = 'Telehealth';
  else if (textLower.match(/\bflexible\b|\bno preference\b|\bany location\b/)) location_preference = 'Flexible';

  // Funding
  let funding = null;
  const fundingParts = [];
  if (textLower.match(/\bndis\b/)) {
    if (textLower.match(/plan.managed/)) fundingParts.push('NDIS (Plan Managed)');
    else if (textLower.match(/self.managed/)) fundingParts.push('NDIS (Self Managed)');
    else fundingParts.push('NDIS');
  }
  if (textLower.match(/\bmedicare\b/)) {
    if (textLower.match(/mhcp|mhtp|mental health (care|treatment) plan/)) fundingParts.push('Medicare (has MHCP)');
    else if (textLower.match(/gp|needs (a )?(referral|plan)/)) fundingParts.push('Medicare (needs MHCP)');
    else fundingParts.push('Medicare');
  }
  if (textLower.match(/\bworksafe\b|\bworkcover\b/)) fundingParts.push('WorkCover ⚠️ Not accepted');
  if (textLower.match(/\btac\b/)) fundingParts.push('TAC ⚠️ Not accepted');
  if (textLower.match(/\bdva\b/)) fundingParts.push('DVA');
  if (textLower.match(/\behe\b|enhanced\s+mental\s+health/)) fundingParts.push('EHE');
  if (textLower.match(/\bprivate\b|\bself.pay\b|\bout of pocket\b/)) fundingParts.push('Private / Self-pay');
  funding = fundingParts.length ? fundingParts.join('; ') : null;

  // Client name
  let client_name = null;
  const namePatterns = [
    /^(?:client|patient|name)[ \t]*:[ \t]*([A-Z][a-zA-Z'-]+(?:[ \t]+[A-Z][a-zA-Z'-]+)?)[ \t]*\r?$/im,
    // Structured notes: "Client: Daniel Smith" / "Name: Daniel"
    /(?:client|patient|name)[:\s]+([A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+)?)/,
    /(?:referral\s+for)[:\s]+([A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+)?)/,
    // Voice transcript: client says "Hello, Daniel speaking" / "Daniel speaking" / "Daniel here"
    /\bHello[,.]?\s+([A-Z][a-z]+)\s+speaking\b/,
    /^[\d\s]+Hello[,.]?\s+([A-Z][a-z]+)\s+speaking\b/m,
    /\b([A-Z][a-z]+)\s+speaking\b/,
    // Intake coordinator greets client by name: "Hi, Daniel" / "Hi Daniel,"
    /\bHi[,.]?\s+([A-Z][a-z]+)[,.]?\s+(?:sorry|how|I|thank|just)/,
    // Fallback: "Name Name" at start of line
    /^([A-Z][a-zA-Z'-]+\s+[A-Z][a-zA-Z'-]+)\s*[\n\r]/m,
  ];
  for (const pat of namePatterns) {
    const m = text.match(pat);
    if (m) { client_name = m[1]; break; }
  }

  // Presenting issues
  const presenting_issues = detectPresentations(textLower);

  // Risk — more detailed
  let risk_suicidality = null;
  let risk_selfharm = null;
  let risk_eating = null;
  let risk_substances = null;
  let risk_other = null;

  if (textLower.match(/\b(suicid|ending (their|his|her|my) life|thoughts of (death|dying)|ideation|self-destruct)\b/)) {
    risk_suicidality = '⚠️ Mentioned — review notes';
  }
  if (textLower.match(/\bself.harm\b|\bcutting\b|\bself.injur/)) {
    risk_selfharm = '⚠️ Mentioned — review notes';
  }
  if (textLower.match(/\beating disorder\b|\banorexia\b|\bbulimia\b|\bbinge eating\b|\bdisordered eating\b|\bbody image\b/)) {
    risk_eating = '⚠️ Mentioned — review notes';
  }
  if (textLower.match(/\b(alcohol|substance|drug use|addiction|addicted|gambling)\b/)) {
    risk_substances = '⚠️ Mentioned — review notes';
  }
  if (textLower.match(/\b(domestic violence|dv|aggression|psychosis|hospitalised|hospital|crisis team|acute)\b/)) {
    risk_other = '⚠️ Mentioned — review notes';
  }

  // Collapse into single risk_indicators field for scoring (preserve backward compat)
  let risk_indicators = null;
  const risks = [risk_suicidality, risk_selfharm, risk_eating, risk_substances, risk_other].filter(Boolean);
  if (risks.length) risk_indicators = 'Risk indicators mentioned — review notes carefully';

  // Modality preference — collect all
  const allModalities = [];
  for (const [modality, keywords] of Object.entries(MODALITY_KEYWORDS)) {
    if (keywords.some(kw => textLower.includes(kw))) allModalities.push(modality);
  }
  // Retain explicit IFS qualifications instead of reducing them to bare IFS.
  const ifsIndex = allModalities.indexOf('IFS');
  if (ifsIndex >= 0) {
    const family = '(?:ifs|internal family systems|parts work)';
    const qualifier = '(?:level[\\s-]*[123](?:\\s+certified)?|certified(?:\\s+level[\\s-]*[123])?|informed)';
    const qualified = textLower.match(new RegExp(`${family}[\\s():/–—-]{0,12}(${qualifier})|(${qualifier})[\\s():/–—-]{0,12}${family}`, 'i'));
    if (qualified) allModalities[ifsIndex] = `IFS ${qualified[1] || qualified[2]}`;
  }
  const modality_preference = allModalities.length ? allModalities.join(', ') : null;

  // Therapy style preference
  let therapy_style = null;
  if (textLower.match(/structured|practical|tools|strategies|skills.based|coping strategies/)) therapy_style = 'Structured / practical / skills-based';
  else if (textLower.match(/exploratory|open.ended|talk.based|conversational|depth|deeper/)) therapy_style = 'Exploratory / conversational';
  else if (textLower.match(/trauma.focused|past experiences|childhood/)) therapy_style = 'Trauma-focused / depth work';

  // Frequency
  let frequency = null;
  if (textLower.match(/\bweekly\b/)) frequency = 'Weekly';
  else if (textLower.match(/\bfortnightly\b|\bevery (two|2) weeks\b/)) frequency = 'Fortnightly';
  else if (textLower.match(/\bflexible\b|\bunsure\b/)) frequency = 'Flexible';

  // Timing
  let timing = null;
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const times = ['morning', 'afternoon', 'evening', 'weekday', 'weekend', 'before school', 'after school', 'after hours'];
  const foundDays = days.filter(d => textLower.includes(d));
  const foundTimes = times.filter(t => textLower.includes(t));
  const timingParts = [...foundDays.map(d => d.charAt(0).toUpperCase() + d.slice(1) + 's'), ...foundTimes];
  if (timingParts.length) timing = timingParts.join(', ');

  // Previous therapy
  let previous_therapy = null;
  if (textLower.match(/\b(previously|previous|prior|has seen|has had|tried|used to see|been in)\b.*\b(therap|psycholog|counsel)\b/)) {
    previous_therapy = 'Yes (see notes for details)';
  } else if (textLower.match(/\bno previous\b|\bno prior\b|\bfirst time\b|\bnever seen\b/)) {
    previous_therapy = 'No';
  }

  // Diagnosis / background
  let diagnosis = null;
  const diagKeywords = ['adhd', 'autism', 'asd', 'anxiety disorder', 'depression', 'bipolar', 'bpd', 'borderline', 'ptsd', 'ocd', 'schizophrenia', 'eating disorder', 'anorexia', 'bulimia', 'personality disorder'];
  const foundDiag = diagKeywords.filter(d => textLower.includes(d));
  if (foundDiag.length) diagnosis = foundDiag.map(d => d.toUpperCase()).join(', ');

  // Medication
  let medication = null;
  if (textLower.match(/\b(medicated|medication|antidepressant|ssri|snri|antipsychotic|mood stabiliser|ritalin|concerta|vyvanse|lexapro|zoloft|prozac|effexor|abilify|seroquel|lithium)\b/)) {
    medication = 'Yes (mentioned in notes)';
  } else if (textLower.match(/\bno medication\b|\bnot medicated\b/)) {
    medication = 'No';
  }

  // Referral source
  let referral_source = null;
  const refMatch = text.match(/(?:referred?\s+(?:by|from)|referral\s+(?:from|source|via)|found\s+(?:us|pc)\s+(?:via|through|on))[:\s]+([^\n.]{3,60})/i);
  if (refMatch) referral_source = refMatch[1].trim();

  // Urgency note
  let additional_notes = null;
  const urgencyMatch = textLower.match(/\b(urgent|asap|as soon as possible|emergency)\b/);
  if (urgencyMatch) additional_notes = '⚡ Urgent referral requested';

  // Specific practitioner requested
  let specific_practitioner = null;
  const specMatch = text.match(/(?:specific(?:ally)?|requested|wants to see|referred to see|asked for)[:\s]+(?:(?:Dr\.?|Mr\.?|Ms\.?|Mrs\.?)\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
  if (specMatch) specific_practitioner = specMatch[1];

  return {
    client_name: client_name || null,
    age: age ? `${age} years old` : null,
    sex,
    gender,
    presenting_issues,
    risk_indicators,
    risk_suicidality,
    risk_selfharm,
    risk_eating,
    risk_substances,
    risk_other,
    location_preference,
    timing,
    frequency,
    modality_preference,
    therapy_style,
    funding,
    previous_therapy,
    diagnosis,
    medication,
    referral_source,
    specific_practitioner,
    additional_notes,
  };
}

function generateEmailIntro(summary, istdp_note = null) {
  const firstName = summary.client_name ? summary.client_name.split(' ')[0] : null;
  const greeting = firstName ? `Hi ${firstName},` : 'Hi,';

  const issues = summary.presenting_issues || [];
  let issueRef = '';
  if (issues.length === 1) {
    issueRef = ` with ${issues[0].toLowerCase()}`;
  } else if (issues.length === 2) {
    issueRef = ` with ${issues[0].toLowerCase()} and ${issues[1].toLowerCase()}`;
  } else if (issues.length > 2) {
    issueRef = ` with ${issues.slice(0, 2).map(i => i.toLowerCase()).join(', ')} and related concerns`;
  }

  // If ISTDP was requested but none of our ISTDP practitioners were matched, explain why
  let istdpLine = '';
  if (istdp_note) {
    istdpLine = ` ${istdp_note}`;
  }

  const modalityRef = (summary.modality_preference && !istdp_note)
    ? ` We have also kept in mind your interest in ${summary.modality_preference}.`
    : '';

  const locationRef = summary.location_preference && !['Flexible', 'No preference'].includes(summary.location_preference)
    ? ` All options below are available at ${summary.location_preference} as per your preference.`
    : '';

  return `${greeting} Thank you so much for taking the time to speak with us — we really appreciate you sharing what you've been going through${issueRef}, and we're so glad you've reached out to PsychologyCare. We've carefully reviewed everything you shared and have put together some practitioners we think would be a wonderful fit for you and your needs.${istdpLine}${modalityRef}${locationRef} Each option has been selected with your goals and preferences in mind. Please feel free to reach out if you have any questions — we're here to help and look forward to supporting you on this journey.`;
}

// ─── AI-powered rich summary (used when OPENAI_API_KEY is set) ───────────────

async function generateAISummary(text, matchedPractitioners = [], istdp_note = null) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const systemPrompt = `You are an intake coordinator at PsychologyCare, a psychology practice in Melbourne, Australia. You process intake call transcripts or notes and produce a formal clinical intake note (for the practitioner's client file) plus a warm client email intro.

IFS qualifications: only Dr Krista De Castella, Niloo Danaei, Brigid Blanckenberg and Ruby Bouhadana are approved IFS-certified practitioners. IFS-informed or general IFS practice is NOT certification or Level 1 training. Never imply other matched practitioners are certified. Do not infer any other modality certification from a general modality listing.

Return a JSON object with exactly two fields: "display_summary" and "email_intro".

DISPLAY_SUMMARY FORMAT — this is a clinical intake note. Use the exact section headers below in ALL CAPS, with bullet points under each. The Risk Assessment section must be written in narrative prose sentences (not just category labels). Be thorough — this document is pasted into the client's file for the practitioner to prepare for the first session.

INTAKE SUMMARY – PSYCHOLOGYCARE

Client: [Full name, or first name only if that's all that's available, or "Not provided". IMPORTANT: if this is a voice/phone call transcript, look carefully for the client saying their name — e.g. "Hello, Daniel speaking", "Hi, it's Daniel", "Daniel here" — the client is usually the non-PC-staff speaker. Also check if the intake coordinator greets the client by name early in the call, e.g. "Hi Daniel,". Extract the name even if only a first name is given.]
Age: [Exact age from DOB, or estimate from context — e.g. "Approximately 50s (long therapy history since childhood)". Never just "aged male/female".]
Sex: [Male / Female / Not specified — infer from name/pronouns]
Funding: [Specific — e.g. "Self-managed NDIS" / "Medicare (MHTP)" / "Private/self-funded". Flag ⚠️ if WorkCover or TAC — we do not accept these.]
Location Preference: [Their suburb + travel capacity + preference — e.g. "Telehealth preferred (located in Fitzroy) unless practitioner is very close by"]
Requested Therapy Type: [Named modalities they specifically asked for, e.g. "ISTDP (Intensive Short-Term Dynamic Psychotherapy)" — or "No specific request"]
Referred Practitioner Requested: [If they asked about a specific practitioner, include outcome — e.g. "Initially enquired about Dr David Spektor due to interest in ISTDP, however advised David is not accepting new clients." — omit this line entirely if no specific practitioner was mentioned]

PRESENTING CONCERNS
[Detailed bullet points, most important first. Be specific — name the actual condition/issue (e.g. "Agoraphobia" not "phobias"), describe severity and duration, describe functional impact. Include all presenting concerns even secondary ones. Example: "Long-standing history of mental health difficulties." / "Primary concern is agoraphobia, present for approximately 30 years." / "Reports being unable to travel far from home unless accompanied by a 'safe person' and/or medicated."]

CURRENT SUPPORTS
[Who they are currently seeing — psychologist, psychiatrist, GP, somatic therapist, support worker, etc. Note what type of work/what is working or not. If none, write "• Not currently engaged with any supports." / "• Currently seeing: ..."]

PREVIOUS THERAPY EXPERIENCE
[What they have tried historically, what worked, what didn't, what they are explicitly NOT looking for. Be specific — name modalities used. E.g. "Reports being in therapy since childhood." / "Has trialled numerous modalities over many years." / "States that 'just talking about it' is not what he is looking for."]

DIAGNOSES / MENTAL HEALTH HISTORY
[All formal diagnoses mentioned. If none disclosed, write "• None disclosed."]

MEDICATION
[Specific medications with purpose — e.g. "Atomoxetine for ADHD." / "Valium PRN for anxiety." / "Additional medication related to [condition]." If not discussed, write "• Not discussed."]

EATING, WEIGHT & HEALTH
[Any information about eating, weight, body image, physical health conditions. If not raised, write "• Not discussed."]

SUBSTANCE USE
[Alcohol, tobacco, recreational drugs, caffeine — note what they use and any concerns. If no concerns, say so explicitly — e.g. "No concerns identified regarding substance abuse or dependence." If not raised, write "• Not discussed."]

RISK ASSESSMENT
[IMPORTANT: Write this section as detailed narrative prose sentences — NOT just category labels. Describe exactly what was said: what the client reported, what they denied, their level of insight, any history of hospitalisations, protective factors. Example: "Reports chronic suicidal ideation is part of his experience and has been present for a long time. Denies intent or plans to act on these thoughts. Appears insightful regarding these experiences. Reports having a good support network." Cover: suicidal ideation/self-harm, eating/body image risk, substances (if risk level), acute distress or crisis history, any other risk factors. End with: "Private practice suitability: Suitable ✓" or "Discuss with Anna ⚠️ — [reason]" or "Not suitable ✗ — [reason]".]

PRACTITIONER PREFERENCES
[Bullet points — what they are looking for in a practitioner. Include: practitioner type required (psychologist/clinical psych — especially if NDIS), modality preferences, gender preference, experience type, approach qualities, anything specific mentioned. E.g. "Seeking a psychologist (required for NDIS funding)." / "Strong preference for an ISTDP practitioner." / "Open to telehealth." / "Looking for a practitioner experienced in: Agoraphobia, Trauma/CPTSD, long-standing entrenched presentations."]

EMAIL_INTRO FORMAT:
Write a warm, professional intro email in EXACTLY this 4-paragraph structure. Do not name the matched practitioners — they are shown separately as cards below.

Paragraph 1 (greeting + thanks): "Hi [FirstName],\n\nThank you for taking the time to speak with us."

Paragraph 2 (presenting concerns): "Based on what you shared about [summarise their key presenting concerns, diagnoses, specific therapy interests/modalities they mentioned], we have had a careful look at the practitioners within our clinic who may be the best fit for your needs."

Paragraph 3 (understanding their situation): "We understand that [reflect a key aspect of their therapy history, goals, or specific needs — e.g. therapy experience, wanting a particular approach, what they're looking for in a therapist]. We also appreciate [any practical/logistical consideration — e.g. funding type, location preference, Medicare/NDIS requirements, schedule needs]." — Omit the second sentence if no practical consideration was mentioned.

Paragraph 4 (closing): "Below are the practitioners we feel may be a good fit for you:"

IMPORTANT — IF ISTDP WAS REQUESTED BUT NOT MATCHED: If the client specifically requested ISTDP and an ISTDP note is provided in the user message, paragraph 3 MUST acknowledge this. For example: "We understand you expressed a strong preference for ISTDP. Unfortunately, [explain the specific reason from the ISTDP note]. We've matched you with practitioners who offer [name relevant modalities] which are well-suited to your needs." Do NOT silently ignore an ISTDP preference — always acknowledge it and explain the substitution.

Keep it human and warm but professional. Mirror the language from the intake — use their words where possible. 3–4 sentences total across paragraphs 2–3. Do NOT mention practitioner names.

FACTUAL AND SAFETY OVERRIDES: These override any conflicting example above. Do not estimate age, infer sex/gender from names or pronouns, invent diagnoses, or infer an absence of supports from missing information. Use "Not provided" or "Not discussed" where appropriate. Distinguish historical self-harm, suicide attempts, and current suicidal thoughts/intent; denial of past attempts does not establish current safety. If current screening is missing, explicitly state "Current safety screening not completed/not documented — staff clarification required." Do not automatically declare private practice suitability or safety cleared; suitability remains for clinician/staff review. Keep risk history and clinical safety details out of the client email intro. Practitioner recommendations are tentative staff-review suggestions, not confirmed suitability or bookings.`;

  try {
    const requestBody = JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Please process this intake:\n\n${text}${matchedPractitioners.length ? `\n\n---\nMatched practitioners: ${matchedPractitioners.join(', ')}\n(Do NOT include practitioner names in the email_intro — they appear as cards below the email. Just write a warm personalised intro that ends with "Below are the practitioners we feel may be a good fit for you:")` : ''}` },
      ],
      temperature: 0.2,
      response_format: { type: 'json_object' },
      max_tokens: 4000,
    });

    const data = await new Promise((resolve, reject) => {
      const options = {
        hostname: 'api.openai.com',
        path: '/v1/chat/completions',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'Content-Length': Buffer.byteLength(requestBody),
        },
      };
      const req = https.request(options, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          console.log('OpenAI HTTP status:', res.statusCode);
          if (res.statusCode !== 200) {
            reject(new Error(`OpenAI HTTP ${res.statusCode}: ${body.slice(0, 200)}`));
          } else {
            try { resolve(JSON.parse(body)); } catch { reject(new Error('Invalid summary response')); }
          }
        });
      });
      req.on('error', reject);
      req.setTimeout(20000, () => req.destroy(new Error('Summary service timed out')));
      req.write(requestBody);
      req.end();
    });

    const rawContent = data.choices[0].message.content;
    console.log('OpenAI raw response length:', rawContent?.length);
    console.log('Finish reason:', data.choices[0].finish_reason);

    if (data.choices[0].finish_reason === 'length') {
      console.error('OpenAI response was cut off — increase max_tokens');
    }

    const content = JSON.parse(rawContent);

    // GPT sometimes returns display_summary as a structured object instead of a string.
    // Convert to a formatted text string that AISummaryDisplay expects.
    let displaySummary = content.display_summary || null;
    if (displaySummary && typeof displaySummary === 'object') {
      const lines = [];
      for (const [section, value] of Object.entries(displaySummary)) {
        lines.push(section); // Section header (ALL CAPS)
        if (Array.isArray(value)) {
          for (const item of value) {
            lines.push(item.startsWith('•') ? item : `• ${item}`);
          }
        } else if (typeof value === 'object' && value !== null) {
          // Key-value block (e.g. the header block)
          for (const [k, v] of Object.entries(value)) {
            if (v) lines.push(`${k}: ${v}`);
          }
        } else if (value) {
          lines.push(typeof value === 'string' && value.startsWith('•') ? value : `• ${value}`);
        }
        lines.push(''); // blank line between sections
      }
      displaySummary = lines.join('\n');
    }

    return {
      display_summary: displaySummary,
      email_intro: content.email_intro || null,
    };
  } catch (err) {
    console.error('AI summary generation failed:', err.message);
    return null;
  }
}

function getAvailabilityNote(p) {
  const availLocs = (p.locations || []).filter(l => l.availability && typeof l.availability === 'string' && l.availability.trim());
  if (availLocs.length === 0) return 'Waitlist only';
  const slots = availLocs.map(l => {
    const firstSlot = l.availability.split('\n').find(s => s.trim()) || '';
    return `${l.location}: ${firstSlot}`;
  });
  return slots.join('; ');
}

const IFS_CERTIFIED_PRACTITIONERS = ['Dr Krista De Castella', 'Niloo Danaei', 'Brigid Blanckenberg', 'Ruby Bouhadana'];
function matchesIFSRequest(p, requested) {
  const tier = s => {
    const text = s.toLowerCase();
    if (/\binformed\b/.test(text)) return 'informed';
    const level = text.match(/\blevel[\s-]*(\d+)\b/)?.[1];
    return [level ? `level-${level}` : '', /\bcertified\b|\bcertification\b/.test(text) ? 'certified' : ''].filter(Boolean).join('-');
  };
  if (/\bcertified\b|\bcertification\b/i.test(requested) && !IFS_CERTIFIED_PRACTITIONERS.includes(p.name)) return false;
  const required = tier(requested);
  return (Array.isArray(p.modalities) ? p.modalities : []).some(m => /\binternal family systems\b|\bifs\b/i.test(m) && (!required || tier(m) === required || (required === 'certified' && /certified$/.test(tier(m)))));
}

function scorePractitioner(p, summary, textLower) {
  let score = 0;
  const reasons = [];

  // 1. Clinician gender preference — strong signal
  if (summary.gender) {
    const prefFemale = /\bfemale\b/i.test(summary.gender);
    const prefMale = /\bmale\b/i.test(summary.gender);
    const pracGender = (p.gender || '').toLowerCase();
    if (prefFemale && pracGender === 'female') {
      score += 3;
      reasons.push('Female clinician as requested');
    } else if (prefMale && pracGender === 'male') {
      score += 3;
      reasons.push('Male clinician as requested');
    } else if (prefFemale && pracGender !== 'female') {
      score -= 8;
    } else if (prefMale && pracGender !== 'male') {
      score -= 8;
    }
  }

  // 2. Age range — disqualify if out of range
  if (summary.age) {
    const ageNum = parseInt(summary.age);
    if (!isNaN(ageNum) && !checkAgeRange(ageNum, p.age_range || '')) {
      score -= 15;
    }
  }

  // 3. Current availability
  const availLocs = (p.locations || []).filter(l => l.availability && typeof l.availability === 'string' && l.availability.trim());
  const hasAvail = availLocs.length > 0;
  if (hasAvail) {
    score += 3;
    reasons.push('Has current availability');
  }

  // 4. Location match
  if (summary.location_preference) {
    const locPref = summary.location_preference.toLowerCase();
    const pracLocs = p.locations || [];
    
    const matchedLoc = pracLocs.find(l => {
      const loc = (l.location || '').toLowerCase();
      if (locPref.includes('prahran') || locPref.includes('greville')) return loc.includes('prahran') || loc.includes('greville');
      if (locPref.includes('camberwell') || locPref.includes('burke')) return loc.includes('camberwell') || loc.includes('burke');
      if (locPref.includes('st kilda') || locPref.includes('victoria')) return loc.includes('st kilda') || loc.includes('victoria');
      if (locPref.includes('telehealth')) return loc.includes('telehealth') || loc.includes('online');
      return false;
    });

    if (matchedLoc) {
      const locHasAvail = matchedLoc.availability && matchedLoc.availability.trim();
      score += locHasAvail ? 4 : 2;
      reasons.push(`Sees clients at ${summary.location_preference}${locHasAvail ? ' (available)' : ''}`);
    }
  }

  // 5. Presentations match
  const pracPresentations = (Array.isArray(p.presentations) ? p.presentations : []).map(s => s.toLowerCase());
  const matchedPresentations = [];
  for (const issue of (summary.presenting_issues || [])) {
    const issueLower = issue.toLowerCase();
    const issueWords = issueLower.split(/\s+&?\s*/);
    const matched = pracPresentations.some(pp =>
      issueWords.some(word => word.length > 3 && (pp.includes(word) || issueLower.includes(pp.split(' ')[0])))
    );
    if (matched) {
      matchedPresentations.push(issue);
      score += 1.5;
    }
  }
  if (matchedPresentations.length > 0) {
    reasons.push(`Works with ${matchedPresentations.slice(0, 3).join(', ')}`);
  }

  // 6. Funding match
  if (summary.funding) {
    const pracBilling = (Array.isArray(p.billing_types) ? p.billing_types : []).join(' ').toLowerCase();
    const fundKey = summary.funding.toLowerCase().split(' ')[0];
    const fundMatch =
      pracBilling.includes(fundKey) ||
      (fundKey === 'private' && (pracBilling.includes('private') || pracBilling.includes('standard fee')));
    if (fundMatch) {
      score += 2;
      reasons.push(`Accepts ${summary.funding}`);
    } else if (!['private', 'self-pay'].includes(fundKey)) {
      score -= 2; // penalise if funded scheme not supported
    }
  }

  // 7. Modality preference — treat as a strong filter when explicitly requested
  if (summary.modality_preference) {
    const pracModalities = (Array.isArray(p.modalities) ? p.modalities : []).join(' ').toLowerCase();
    // Handle comma-separated list of requested modalities
    const requestedModalities = summary.modality_preference.split(',').map(m => m.trim().toLowerCase());
    const isIFS = m => /\binternal family systems\b|\bifs\b|\bparts work\b/i.test(m);
    const qualifiedIFS = requestedModalities.filter(m => isIFS(m) && /\binformed\b|\blevel[\s-]*\d|\bcertified\b|\bcertification\b/i.test(m));
    // An explicitly qualified request cannot be compensated by unrelated scores.
    if (qualifiedIFS.some(m => !matchesIFSRequest(p, m))) return { practitioner: p, score: -1000, reasons: ['Requested IFS qualification not listed/approved'] };
    const matchedModalities = requestedModalities.filter(m => isIFS(m) ? matchesIFSRequest(p, m) : pracModalities.includes(m));
    if (matchedModalities.length > 0) {
      score += 8; // Strong bonus — client explicitly asked for this modality
      reasons.push(`Uses ${matchedModalities.map(m => m.toUpperCase()).join(', ')}`);
    } else {
      score -= 5; // Client explicitly requested a modality this practitioner doesn't offer
    }
  }

  // 8. Psychologist preference
  if (textLower.match(/\b(psychologist|clinical psychologist|clinical psych)\b/)) {
    const type = (p.therapist_type || '').toLowerCase();
    if (type.includes('clinical')) score += 1;
    else if (type.includes('psychologist')) score += 0.5;
  }

  // Ensure meaningful reasons
  if (reasons.filter(r => !r.includes('Note:')).length === 0) {
    if (hasAvail) reasons.push('Currently accepting new clients');
    if (pracPresentations.length > 5) reasons.push(`Broad experience across ${pracPresentations.length} presentation areas`);
    reasons.push(`${p.therapist_type || 'Experienced practitioner'}`);
  }

  return { practitioner: p, score, reasons: reasons.slice(0, 4) };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { text } = JSON.parse(event.body || '{}');
    if (typeof text !== 'string' || !text.trim()) return { statusCode: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ error: 'Please paste intake notes before matching.' }) };

    const dataPath = path.join(__dirname, 'practitioners-data.json');
    const practitioners = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

    // Active practitioners only — no referral-only, no closed books
    const active = practitioners.filter(p => {
      if (p.referral_only) return false;
      // Certification does not override Anna's existing intake pause.
      if (p.intake_availability_notes_paused) return false;
      const alert = (p.alert || '').toLowerCase();
      return !alert.includes('not taking') && !alert.includes('closed') && !alert.includes('books closed');
    });

    const textLower = text.toLowerCase();
    const summary = extractSummary(text, textLower);
    // Do not turn an explicit clinician-gender preference into its opposite.
    const preferred = active.filter(p => !summary.gender ||
      (/\bfemale\b/i.test(summary.gender) ? (p.gender || '').toLowerCase() === 'female' :
      /\bmale\b/i.test(summary.gender) ? (p.gender || '').toLowerCase() === 'male' : true));
    const scored = preferred.map(p => scorePractitioner(p, summary, textLower));
    scored.sort((a, b) => b.score - a.score);

    // Top 4, excluding extreme negatives (age/gender disqualified)
    const top = scored.filter(s => s.score > -5).slice(0, 4);

    const matches = top.map(m => ({
      name: m.practitioner.name,
      title: m.practitioner.title || '',
      gender: m.practitioner.gender || '',
      photo_url: m.practitioner.photo_url || '',
      locations: m.practitioner.locations || [],
      billing_types: m.practitioner.billing_types || [],
      match_score: m.score >= 9 ? 'Strong' : m.score >= 5 ? 'Good' : 'Possible',
      reasons: m.reasons,
      availability_note: getAvailabilityNote(m.practitioner),
    }));

    // Try AI-powered rich summary (requires OPENAI_API_KEY env var in Netlify)
    const matchedNames = matches.map(m => `${m.title ? m.title + ' ' : ''}${m.name}`);
    const aiResult = await generateAISummary(text, matchedNames);
    const email_intro = aiResult?.email_intro || generateEmailIntro(summary);

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        summary,
        matches,
        email_intro,
        ai_display_summary: aiResult?.display_summary || null,
        ai_powered: !!aiResult,
      }),
    };

  } catch (err) {
    console.error('match-intake error:', err);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
