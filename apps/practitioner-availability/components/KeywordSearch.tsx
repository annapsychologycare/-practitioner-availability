import React, {useId, useState} from 'react';
import {parseKeywords, suggestKeywords} from '../utils/keywordSearch';

interface Props { value: string; onChange: (value: string) => void; options: string[]; matchAll: boolean; onMatchAll: (value: boolean) => void; }
export const KeywordSearch: React.FC<Props> = ({value,onChange,options,matchAll,onMatchAll}) => {
  const [draft,setDraft] = useState('');
  const [active,setActive] = useState(-1);
  const [open,setOpen] = useState(false);
  const id = useId();
  const terms = parseKeywords(value);
  const suggestions = suggestKeywords(options,draft,terms);
  const commit = (text: string) => {onChange(parseKeywords([...terms,text].join(',')).join(', '));setDraft('');setActive(-1);setOpen(false);};
  return <div className="mb-3 relative" data-keyword-search>
    <div className="flex items-center justify-between gap-2 mb-1">
      <label htmlFor={`${id}-input`} className="label-text font-semibold">Keywords</label>
      <div className="flex rounded overflow-hidden border border-purple-200 text-xs" role="group" aria-label="Keyword matching">
        <button type="button" aria-pressed={!matchAll} onClick={()=>onMatchAll(false)} className={`px-2 py-0.5 ${!matchAll?'bg-purple-600 text-white':'bg-white text-purple-600'}`}>Match any keyword</button>
        <button type="button" aria-pressed={matchAll} onClick={()=>onMatchAll(true)} className={`px-2 py-0.5 ${matchAll?'bg-purple-600 text-white':'bg-white text-purple-600'}`}>Match all keywords</button>
      </div>
    </div>
    {!!terms.length && <div className="flex flex-wrap gap-2 mb-2" aria-label="Selected keywords">
      {terms.map(term=><span key={term} className="badge badge-lg h-auto py-1 gap-1" style={{backgroundColor:'#F3E8EF',color:'#2C244C'}}>{term}<button type="button" className="px-1" aria-label={`Remove keyword ${term}`} onClick={()=>onChange(terms.filter(t=>t!==term).join(', '))}>×</button></span>)}
      <button type="button" className="btn btn-ghost btn-xs" onClick={()=>{onChange('');setDraft('');}}>Clear keywords</button>
    </div>}
    <input id={`${id}-input`} type="text" role="combobox" aria-label="Keywords" aria-autocomplete="list" aria-expanded={open&&suggestions.length>0} aria-controls={`${id}-options`} aria-activedescendant={open&&active>=0?`${id}-option-${active}`:undefined}
      placeholder="Add a phrase, e.g. IFS Certified, ADHD, childhood trauma"
      className="input input-bordered w-full" value={draft}
      onFocus={()=>setOpen(true)} onBlur={()=>setOpen(false)}
      onChange={e=>{const text=e.target.value;if(text.includes(',')){const parts=text.split(',');const tail=parts.pop()||'';onChange(parseKeywords([...terms,...parts].join(',')).join(', '));setDraft(tail.trimStart());}else setDraft(text);setActive(-1);setOpen(true);}}
      onKeyDown={e=>{
        if(e.nativeEvent.isComposing)return;
        if(e.key==='ArrowDown'){e.preventDefault();setOpen(true);setActive(a=>suggestions.length?(a+1)%suggestions.length:-1);}
        else if(e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(a=>suggestions.length?(a-1+suggestions.length)%suggestions.length:-1);}
        else if(e.key==='Enter'||e.key===','){e.preventDefault();if(open&&active>=0&&suggestions[active])commit(suggestions[active]);else if(draft.trim())commit(draft);}
        else if(e.key==='Escape'){setOpen(false);setActive(-1);}
        else if(e.key==='Backspace'&&!draft&&terms.length)onChange(terms.slice(0,-1).join(', '));
      }}/>
    {open&&suggestions.length>0&&<ul id={`${id}-options`} role="listbox" aria-label="Keyword suggestions" className="absolute z-30 mt-1 w-full bg-white border rounded-lg shadow-lg max-h-64 overflow-auto">
      {suggestions.map((option,i)=><li key={option} id={`${id}-option-${i}`} role="option" aria-selected={active===i} className={`px-3 py-2 cursor-pointer text-sm ${active===i?'bg-purple-100':''}`} onMouseDown={e=>e.preventDefault()} onMouseEnter={()=>setActive(i)} onClick={()=>commit(option)}>{option}</li>)}
    </ul>}
    <div className="text-xs text-base-content/60 mt-1">Choose a suggestion, or press Enter / comma to add a custom phrase. All words in each phrase must be listed together; qualified IFS terms keep their level. Searches profile listings, not clinical credential verification.</div>
  </div>;
};
