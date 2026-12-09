import {availabilityPath, choicesFromPages, projectIntervals, readPages, validateSearch} from '../../src/utils/adhocAvailability';
export async function serveAvailability(params: URLSearchParams, get:(path:string)=>Promise<any>, reviewed:string[]) {
 const allowed=new Set(['action','practitionerId','locationId','from','to']);
 for(const key of params.keys())if(!allowed.has(key)||params.getAll(key).length!==1)throw Error('Invalid request.');
 const catalogOnly=params.get('action')==='catalog';
 if(catalogOnly&&Array.from(params.keys()).length!==1)throw Error('Invalid request.');
 if(params.has('action')&&!catalogOnly)throw Error('Invalid request.');
 const q=catalogOnly?null:validateSearch({practitionerId:Number(params.get('practitionerId')),locationId:Number(params.get('locationId')),from:params.get('from')??'',to:params.get('to')??''});
 const [practitioners,locations]=await Promise.all([readPages(get,'practitioners'),readPages(get,'locations')]);
 const catalog=choicesFromPages(practitioners,locations,reviewed);
 if(!q)return catalog;
 if(!catalog.practitioners.some(x=>x.id===q.practitionerId)||!catalog.locations.some(x=>x.id===q.locationId))throw Error('Practitioner or location not eligible for this staff search.');
 return projectIntervals(await get(availabilityPath(q)),q);
}
