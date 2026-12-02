import {describe,it,expect} from 'bun:test';
import approved from './internal_practitioners.json';
import {isInternalPractitioner,assertInternalAppMembership,INTERNAL_ACCOUNT_ID,MATERNITY_EXCLUDED_ID} from './internal_practitioner_guard';

describe('Reviewed maternity exclusion; no CRM mutation or automatic readmission',()=>{
 it('keeps Meg excluded with blank, linked or wrong Account',()=>{
  expect(approved.some(p=>p.id===MATERNITY_EXCLUDED_ID||p.name==='Meg Edelman')).toBe(false);
  for(const Account_Name of [null,{id:INTERNAL_ACCOUNT_ID},{id:'other'}])
   expect(isInternalPractitioner({id:MATERNITY_EXCLUDED_ID,Full_Name:'Meg Edelman',Directory_category:null,Account_Name})).toBe(false);
 });
 it('retains the 25-member reviewed set, onboarding and departure protections',()=>{
  expect(approved.length).toBe(25);
  for(const name of ['Ash Agahi','Ziggy Razuki'])expect(approved.some(p=>p.name===name)).toBe(true);
  expect(isInternalPractitioner({id:'50438000000215045',Directory_category:null,Account_Name:{id:INTERNAL_ACCOUNT_ID}})).toBe(false);
  expect(isInternalPractitioner({id:'unreviewed',Directory_category:null,Account_Name:{id:INTERNAL_ACCOUNT_ID}})).toBe(false);
 });
 it('preserves all other account/category checks and only existing Josh exception',()=>{
  for(const p of approved){
   const c={id:p.id,Directory_category:null,Account_Name:{id:INTERNAL_ACCOUNT_ID}};
   expect(isInternalPractitioner(c)).toBe(true);
   expect(isInternalPractitioner({...c,Directory_category:'External provider'})).toBe(false);
   expect(isInternalPractitioner({id:p.id,Account_Name:c.Account_Name})).toBe(false);
   if(p.id!=='50438000007973001'){
    expect(isInternalPractitioner({...c,Account_Name:null})).toBe(false);
    expect(isInternalPractitioner({...c,Account_Name:{id:'other'}})).toBe(false);
   }
  }
 });
 it('rejects Meg restoration, missing members, duplicates and unreviewed additions',()=>{
  const fixture=approved.map(p=>({name:p.name}));
  expect(()=>assertInternalAppMembership(fixture)).not.toThrow();
  expect(()=>assertInternalAppMembership([...fixture,{name:'Meg Edelman'}])).toThrow();
  expect(()=>assertInternalAppMembership(fixture.slice(1))).toThrow();
  expect(()=>assertInternalAppMembership([...fixture.slice(1),fixture[1]])).toThrow();
  expect(()=>assertInternalAppMembership([...fixture.slice(1),{name:'Unreviewed'}])).toThrow();
 });
});
