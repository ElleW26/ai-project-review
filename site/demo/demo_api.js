(()=>{
"use strict";
const K="AI_PROJECT_REVIEW_PUBLIC_DEMO_V1";
const ids=["R001","R002-A","R002-B","R003","R004","R005","R006","R007","R008","R009","R010","R011","R012"];
const implemented=["R001","R006","R008","R012"];
const now=()=>new Date().toISOString();
const copy=x=>JSON.parse(JSON.stringify(x));
const read=()=>JSON.parse(localStorage.getItem(K)||'{"projects":{},"reviews":{},"requests":{},"counter":0}');
const save=d=>localStorage.setItem(K,JSON.stringify(d));
function res(data,status=200,message=""){
return new Response(JSON.stringify({code:status<400?"SUCCESS":"DEMO_ERROR",data,message}),{status,headers:{"Content-Type":"application/json"}});
}
const err=(m,s=400)=>res(null,s,m);
function canonical(p){
const x=copy(p);delete x.submitted_at;
const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;
return JSON.stringify(sort(x));
}
function review(p,rid){
const rows=[];
function add(rule_id,execution_status,result,reason,suggestion=""){
rows.push({run_id:rid,project_id:p.project_id,rule_id,execution_status,result,reason,suggestion,evidence:[],field_results:[],error_code:null,error_message:null,attempt_count:execution_status==="SUCCESS"?1:0,retry_count:0,duration_ms:0,executed_at:now(),schema_version:"1.0",rule_version:"DEMO",rule_set_version:"1.3",workflow_version:"DEMO",prompt_version:"DEMO",model_version:"NO_MODEL",execution_type:"DEMO",detail:{simulated:true,model_invoked:false}});
}
const goal=typeof p.project_goal==="string"&&p.project_goal.trim();
add("R001","SUCCESS",goal?"PASS":"FAIL","DEMO: Goal check",goal?"":"请补充项目目标");
const b=Number(p.project_budget);
const ok=p.project_budget!=null&&p.project_budget!==""&&Number.isFinite(b)&&b>=0&&(p.application_type==="resource_only"||b>0)&&Math.abs(b*100-Math.round(b*100))<1e-6;
add("R006","SUCCESS",ok?"PASS":"FAIL","DEMO: Budget check",ok?"":"请检查预算");
if(p.benefit_type!=="monetary"||ok&&b===0)add("R008","NOT_APPLICABLE","NA","不适用ROI");
else if(!ok)add("R008","SKIPPED",null,"预算校验未通过");
else{
const a=Number(p.expected_benefit?.amount);
const valid=p.expected_benefit?.amount!=null&&p.expected_benefit?.currency==="CNY"&&p.roi!=null&&a>=0&&Math.abs(Number(p.roi)-(a-b)/b*100)<.011;
add("R008","SUCCESS",valid?"PASS":"FAIL","DEMO: ROI check",valid?"":"请检查ROI");
}
if(p.project_type==="creator_operation")add("R012","NOT_APPLICABLE","NA","不适用");
else add("R012","SUCCESS","UNKNOWN","DEMO不执行语义识别","请人工确认风险");
const missing=ids.filter(x=>!implemented.includes(x)).map(rule_id=>({rule_id,rule_name:rule_id,reason:"未实现"}));
const c=x=>rows.filter(r=>r.result===x).length;
const s=x=>rows.filter(r=>r.execution_status===x).length;
return {run_id:rid,project_id:p.project_id,project_name:p.project_name,project_type:p.project_type,project:copy(p),execution_mode:"DEMO",simulated:true,model_invoked:false,run_status:"COMPLETED",project_result:c("FAIL")?"FAIL":"UNKNOWN",review_complete:false,has_incomplete_review:true,allow_submit:true,created_at:now(),finished_at:now(),service_version:"Dev_V0.9.0-DEMO",rule_results:rows,missing_rules:missing,rule_summary:{total_count:13,expected_count:13,executed_count:4,pass_count:c("PASS"),fail_count:c("FAIL"),unknown_count:c("UNKNOWN"),na_count:c("NA"),skipped_count:s("SKIPPED"),success_count:s("SUCCESS"),error_count:0,timeout_count:0,missing_count:9},business_output:{title:"DEMO模拟审核",message:"非真实AI判断",suggestions:rows.filter(r=>r.suggestion).map(r=>r.suggestion),has_incomplete_review:true},run_error:null};
}
function write(d,payload,submit,pid){
const p=payload.project_data;
if(!p||!p.project_id||!p.project_name||pid&&pid!==p.project_id)return err("项目基本信息无效");
const old=d.projects[p.project_id];
let rid=payload.latest_review_run_id||old?.latest_review_run_id||null;
if(rid){
const r=d.reviews[rid];
if(!r||r.project_id!==p.project_id||canonical(r.project)!==canonical(p)){
if(submit)return err("审核快照不一致");
rid=null;
}}
if(old?.project_status==="SUBMITTED")return submit&&canonical(old.project_data)===canonical(p)&&old.latest_review_run_id===rid?res(old):err("已提交项目不可修改",409);
const item={project_id:p.project_id,project_name:p.project_name,project_type:p.project_type,applicant_id:p.applicant_id,applicant_department_id:p.applicant_department_id,cost_department_id:p.cost_department_id,project_status:submit?"SUBMITTED":"DRAFT",project_data:copy(p),latest_review_run_id:rid,execution_mode:"DEMO",simulated:true,created_at:old?.created_at||now(),updated_at:now(),submitted_at:submit?now():null,version:(old?.version||0)+1};
d.projects[p.project_id]=item;
save(d);return res(item);
}
async function handle(path,method,payload={}){
const d=read();
if(path==="/health"&&method==="GET")return res({status:"UP",version:"Dev_V0.9.0-DEMO",token_configured:false,frontend_available:true,persistence:"LOCAL_STORAGE",implemented_rules:implemented,simulated:true});
if(path==="/api/v1/project-ids"&&method==="POST"){
d.counter++;
const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Shanghai",year:"2-digit",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
const get=k=>parts.find(p=>p.type===k).value;
const project_id=get("year")+get("month")+get("day")+String(d.counter).padStart(6,"0");
save(d);return res({project_id});
}
if(path==="/api/v1/projects"){
if(method==="POST")return write(d,payload,false);
if(method==="GET"){
const items=Object.values(d.projects).sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
return res({items,total:items.length,draft:items.filter(p=>p.project_status==="DRAFT").length,submitted:items.filter(p=>p.project_status==="SUBMITTED").length,execution_mode:"DEMO"});
}}
const pm=path.match(/^\/api\/v1\/projects\/([^/]+)(\/submit)?$/);
if(pm){
const pid=decodeURIComponent(pm[1]);
if(pm[2]&&method==="POST")return write(d,payload,true,pid);
if(!pm[2]&&method==="GET")return d.projects[pid]?res(d.projects[pid]):err("项目不存在",404);
}
if(path==="/api/v1/project-reviews"&&method==="POST"){
if(!payload.project_data?.project_id||!payload.request_id)return err("缺少请求或项目ID");
const key=String(payload.source_system||"")+":"+payload.request_id;
const fingerprint=canonical(payload.project_data);
const old=d.requests[key];
if(old)return old.fingerprint===fingerprint?res(d.reviews[old.run_id]):err("请求冲突",409);
const rid="DEMO_RUN_"+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
const r=review(payload.project_data,rid);
r.request_id=payload.request_id;
d.reviews[rid]=r;
d.requests[key]={fingerprint,run_id:rid};
save(d);return res(r);
}
if(path==="/api/v1/platform/project-reviews"&&method==="GET")return res({execution_mode:"DEMO",items:Object.values(d.reviews).sort((a,b)=>b.created_at.localeCompare(a.created_at))});
const rm=path.match(/^\/api\/v1\/(?:platform\/)?project-reviews\/([^/]+)$/);
if(rm&&method==="GET"){
const r=d.reviews[decodeURIComponent(rm[1])];
return r?res(r):err("审核记录不存在",404);
}
return err("DEMO禁止访问该接口",403);
}
window.fetch=async(input,options={})=>{
try{
const u=new URL(typeof input==="string"?input:input.url,location.href);
if(u.origin!==location.origin)return err("禁止外部请求",403);
return await handle(u.pathname,String(options.method||input.method||"GET").toUpperCase(),options.body?JSON.parse(options.body):{});
}catch(e){return err("DEMO异常："+e.message,500);}
};
window.DemoAPI={version:"Dev_V0.9.0-DEMO",handle,storageKey:K};
})();
