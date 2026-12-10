import {Evidence,History,Release} from '../models.js';
import {analyze,digest} from '../engines/context.js';
import {importChanges} from '../engines/changes.js';
import {evaluate,trust} from '../engines/policy.js';
import {ingestReport} from '../engines/evidence.js';
import {requireThat} from '../errors.js';
import {registry,found} from './project.js';
export const releaseFor=(p,s,id)=>Release.findOne({_id:id,project:p._id}).session(s).then(found);
export const evidenceFor=(r,s)=>Evidence.find({release:r._id,project:r.project}).sort({serial:-1}).session(s).lean();
export function guardRelease(r,serial){
 requireThat(r.serial===serial,'Candidate changed. Refresh and review the current revision.',409,'CONFLICT');
 requireThat(!['released','cancelled'].includes(r.status),'This historical candidate is read-only.',409);
}
export async function saveEvent(r,s,text){
 r.serial++;r.events=[...r.events.slice(-49),{at:new Date(),text}];await r.save({session:s});return r;
}
export async function refreshContext(p,r,s,input={}){
 const before=r.snapshot;
 if(input.raw!==undefined)r.changedFiles=importChanges(input.raw);
 const oldTarget=r.targetCommit,oldBase=r.baseCommit;
 if(input.title)r.set(Object.fromEntries(Object.entries(input).filter(([k])=>k!=='serial')));
 if(r.changedFiles.length){
   const snapshot=analyze(p,r,await registry(p,s));
   if(before?.fingerprint!==snapshot.fingerprint){
     if(before){await History.create([{project:p._id,release:r._id,revision:r.revision,targetCommit:oldTarget,baseCommit:oldBase,snapshot:before}],{session:s});r.revision++;}
     r.snapshot=snapshot;r.status='analyzed';
   }
 }
 return saveEvent(r,s,input.title?'Candidate updated':'Change analysis completed');
}
export async function addEvidence(p,r,s,owner,input,automated){
 requireThat(r.snapshot&&r.snapshot.configurationVersion===p.configurationVersion,'Reanalyze this candidate before submitting evidence.',409);
 requireThat(input.commitSha===r.targetCommit,'Evidence commit must match the current target commit.',409);
 const req=r.snapshot.requirements.find(v=>v.id===input.requirementId);requireThat(req&&automated===(req.type==='automated_test_report'),'Select a requirement that accepts this evidence type.');
 requireThat(await Evidence.countDocuments({release:r._id}).session(s)<500,'Evidence limit reached.');
 let summary;
 if(automated){summary=ingestReport(input.raw);}else{const note=input.raw.trim();requireThat(note.length>=20&&note.length<=3000,'Provide 20 to 3,000 characters describing the verification.');summary={passed:true,note,selfReported:true};}
 await Evidence.create([{project:p._id,release:r._id,submittedBy:owner,requirementId:req.id,type:req.type,revision:r.revision,serial:r.serial+1,fingerprint:r.snapshot.fingerprint,commitSha:r.targetCommit,filename:input.filename,contentHash:digest(input.raw),summary}],{session:s});
 r.status='verifying';return saveEvent(r,s,'Evidence submitted · '+req.title);
}
export async function transition(p,r,s,status){
 const policy=evaluate(r,p,await evidenceFor(r,s));
 if(status!=='cancelled'){
  requireThat(policy.decision==='Ready for review','Mandatory release policies are unsatisfied.',409);
  requireThat(status==='released'?r.status==='ready':['analyzed','verifying'].includes(r.status),'Invalid lifecycle transition.',409);
 }
 if(status==='released'||status==='cancelled')r.frozenPolicy=policy;
 r.status=status;return saveEvent(r,s,'Candidate marked '+status);
}
export async function details(p,r,s){
 const items=await evidenceFor(r,s);const policy=r.frozenPolicy??evaluate(r,p,items);
 const outdated=policy.decision==='Requires reanalysis';
 return {project:{id:p.id,name:p.name,synthetic:p.synthetic},release:{...r.toObject(),status:outdated&&r.status==='ready'?'analyzed':r.status},evidence:items.map(e=>({...e,stale:outdated||e.revision!==r.revision||e.fingerprint!==r.snapshot?.fingerprint})),policy,rollbackPlan:items.find(e=>e.type==='rollback_documentation'&&e.revision===r.revision&&!outdated)?.summary.note??null,trust,generatedAt:new Date().toISOString()};
}
