(()=>{
"use strict";

const BASE="/api/v1/bad-cases";
const KEY="AI_PROJECT_REVIEW_DEMO_GOVERNANCE_V1";
const previous=window.fetch;
const snapshot=window.DEMO_SNAPSHOT;
const now=()=>new Date().toISOString();
const clone=x=>JSON.parse(JSON.stringify(x));
const read=()=>JSON.parse(localStorage.getItem(KEY)||"{}");
const save=x=>localStorage.setItem(KEY,JSON.stringify(x));

const response=(data,status=200,message="")=>
new Response(JSON.stringify({
code:status<400?"SUCCESS":"DEMO_ERROR",
data,message
}),{status,headers:{"Content-Type":"application/json"}});

function sourceCases(){
return Object.entries(snapshot)
.filter(([k])=>k.endsWith("_bad_cases.json"))
.flatMap(([path,rows])=>
(Array.isArray(rows)?rows:[]).map((row,i)=>({
...clone(row),
bad_case_id:row.bad_case_id||
"DEMO_BC_"+path.split("/").pop()+"_"+i,
expected_status:row.expected_execution_status,
actual_status:row.actual_execution_status,
historical_snapshot:true
})));
}

function importCases(db,evaluationId){
let imported=0,skipped=0;

for(const source of sourceCases()){
if(source.evaluation_id!==evaluationId)continue;
const id=source.bad_case_id;

if(db[id]){
skipped++;
continue;
}

db[id]={
...source,
status:"OPEN",
root_cause_type:"UNKNOWN",
root_cause_status:"PENDING_REVIEW",
fix_plan:"",
review_comment:"",
updated_at:now(),
created_at:now(),
reviews:[],
history:[{
action:"IMPORT",
old_status:null,
new_status:"OPEN",
operator_id:"DEMO_USER",
change_reason:"导入冻结评测问题，开始模拟治理",
changed_at:now()
}],
simulated:true
};

imported++;
}

save(db);
return {imported,skipped};
}

function change(item,action,payload){
const old=item.status;

const transitions={
start_review:["OPEN","IN_REVIEW"],
start_fix:["CONFIRMED","FIXING"],
return_review:["CONFIRMED|FIXING","IN_REVIEW"],
submit_regression:["FIXING","PENDING_REGRESSION"],
return_fix:["PENDING_REGRESSION","FIXING"]
};

let target;
let reason=payload.change_reason||payload.reason||"DEMO模拟治理";

if(action==="review"){
if(old!=="IN_REVIEW")throw Error("当前状态不可复核");

const conclusion=payload.review_conclusion;

const allowed=[
"CONFIRMED","GOLDEN_LABEL_ERROR",
"INVALID_EVALUATION","NEED_MORE_INFO"
];

if(!allowed.includes(conclusion)){
throw Error("请选择有效复核结论");
}

target=conclusion==="CONFIRMED"?"CONFIRMED":
conclusion==="NEED_MORE_INFO"?"IN_REVIEW":"DISMISSED";

reason=payload.review_comment||"模拟人工复核";

const review={
reviewer_id:"DEMO_USER",
reviewed_at:now(),
review_conclusion:conclusion,
review_comment:reason,
root_cause_type:payload.root_cause_type||"UNKNOWN",
root_cause_status:payload.root_cause_status||"PENDING_REVIEW",
fix_plan:payload.fix_plan||""
};

item.reviews.push(review);

for(const key of [
"review_conclusion","review_comment",
"root_cause_type","root_cause_status","fix_plan"
]){
item[key]=review[key];
}

}else{
const rule=transitions[action];

if(!rule||!rule[0].split("|").includes(old)){
throw Error("不允许的治理状态流转");
}

target=rule[1];
}

item.status=target;
item.updated_at=now();

item.history.push({
action:action==="review"?"HUMAN_REVIEW":"STATUS_CHANGE",
old_status:old,
new_status:target,
operator_id:"DEMO_USER",
change_reason:reason,
changed_at:item.updated_at
});

return item;
}

window.fetch=async(input,options={})=>{
try{
const url=new URL(
typeof input==="string"?input:input.url,
location.href
);

const method=String(
options.method||input.method||"GET"
).toUpperCase();

if(url.origin!==location.origin){
return response(null,403,"禁止外部网络请求");
}

if(url.pathname!==BASE&&
!url.pathname.startsWith(BASE+"/")){
return previous(input,options);
}

const db=read();
const payload=options.body?JSON.parse(options.body):{};

if(url.pathname===BASE&&method==="GET"){
const all=Object.values(db);
const counts={};

for(const item of all){
counts[item.status]=(counts[item.status]||0)+1;
}

const keys=[
"rule_id","priority","status",
"difference_type","evaluation_id"
];

const items=all.filter(item=>keys.every(k=>
!url.searchParams.get(k)||
item[k]===url.searchParams.get(k)
));

return response({
items,total:items.length,
all_count:all.length,status_counts:counts
});
}

if(url.pathname===BASE+"/import"&&method==="POST"){
if(!payload.evaluation_id){
return response(null,400,"请选择评测任务");
}

return response(importCases(db,payload.evaluation_id));
}

const parts=url.pathname.slice(BASE.length+1).split("/");
const id=decodeURIComponent(parts[0]);
const item=db[id];

if(!item)return response(null,404,"治理问题不存在");

if(method==="GET"&&parts.length===1){
return response(item);
}

if(method==="POST"&&parts.length===2){
const updated=change(item,parts[1],payload);
db[id]=updated;
save(db);
return response(updated);
}

return response(null,403,"不支持该治理操作");

}catch(e){
return response(null,400,e.message);
}
};

console.info("[DEMO] 独立模拟治理接口已加载");
})();
