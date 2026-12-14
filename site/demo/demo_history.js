(()=>{
"use strict";
const snapshot=window.DEMO_SNAPSHOT;
const core=window.fetch;
const reports=Object.entries(snapshot)
.filter(([k])=>k.endsWith("_quality.json"))
.map(([path,report])=>({path,report}));
const manifest=snapshot["release_manifest.json"];
const response=(data,status=200,message="")=>
new Response(JSON.stringify({
code:status<400?"SUCCESS":"DEMO_ERROR",
data,message
}),{status,headers:{"Content-Type":"application/json"}});
const blocked=()=>response(null,403,"DEMO历史数据只读");
const tasks=reports.map(({report:r})=>({
evaluation_id:r.evaluation_id,
dataset_split:r.dataset_split,
dataset_version:r.dataset_version,
execution_mode:"HISTORICAL",
status:"COMPLETED",
execution_status:"COMPLETED",
sample_count:r.metrics.planned_records/4,
total_samples:r.metrics.planned_records/4,
completed_samples:r.metrics.planned_records/4,
planned_rule_records:r.metrics.planned_records,
progress:100,
progress_percent:100,
created_at:r.generated_at,
finished_at:r.generated_at,
historical:true
}));
function monitoring(){
const labels=["DEV基线","DEV修复后","HOLDOUT独立评测"];
const keys=["dev_baseline","dev_candidate","holdout"];
const order=[
"EVAL_20261210_6939AFF4E348",
"EVAL_20261210_821E729F0D26",
"HOLDOUT_20261210_32ED9208E82A"
];
const quality_reports=order.map((id,i)=>{
const {path,report:r}=reports.find(x=>x.report.evaluation_id===id);
return {key:keys[i],label:labels[i],dataset_split:r.dataset_split,
sample_count:r.metrics.planned_records/4,evaluation_id:id,
metrics:r.metrics,source_release:"Dev_V0.8.0",
source_file:path,integrity_verified:true};
});
const a=quality_reports[0].metrics;
const b=quality_reports[1].metrics;
return {
generated_at:new Date().toISOString(),
version:{
product_version:"Dev_V0.9.0-DEMO",
latest_accepted_release:"Dev_V0.8.0",
evaluated_engine_version:"Dev_V0.8.0_RC1",
environment:"PUBLIC_DEMO",
execution_mode:"DEMO",
implemented_rule_count:4,
designed_rule_count:13,
implemented_rules:manifest.implemented_rules
},
quality_reports,
dev_regression:{
accuracy_change_pp:Number((b.accuracy-a.accuracy).toFixed(2)),
violation_miss_change_pp:Number((b.violation_miss_rate-a.violation_miss_rate).toFixed(2))
},
limitations:[
"当前审核为本地模拟，不调用真实模型",
"历史评测使用人工构造数据",
"历史评测仅覆盖4条规则",
"未验证真实业务收益"
],
business_value:{
approval_rejection_reduction:null,
manual_review_time_reduction:null,
suggestion_adoption_rate:null,
labor_cost_saving:null
}
};
}
window.fetch=async(input,options={})=>{
const url=new URL(typeof input==="string"?input:input.url,location.href);
const method=String(options.method||input.method||"GET").toUpperCase();
if(url.origin!==location.origin)return blocked();
const path=url.pathname;
if(path==="/api/v1/monitoring/summary"){
return method==="GET"?response(monitoring()):blocked();
}
if(path.startsWith("/api/v1/evaluations")){
if(method!=="GET")return blocked();
if(path==="/api/v1/evaluations")return response({items:tasks,total:tasks.length});
const match=path.match(/^\/api\/v1\/evaluations\/([^/]+)(?:\/([^/]+))?$/);
if(!match)return blocked();
const entry=reports.find(x=>x.report.evaluation_id===match[1]);
if(!entry)return response(null,404,"报告不存在");
if(match[2]==="quality")return response(entry.report);
if(match[2]==="bad-cases"){
const items=snapshot[entry.path.replace("_quality.json","_bad_cases.json")]||[];
return response({items,total:items.length});
}
if(!match[2])return response(tasks.find(t=>t.evaluation_id===match[1]));
return blocked();
}
if(path.startsWith("/api/v1/bad-cases")){
if(method!=="GET")return blocked();
const items=Object.entries(snapshot)
.filter(([k])=>k.endsWith("_bad_cases.json"))
.flatMap(([,v])=>v);
if(path==="/api/v1/bad-cases"){
return response({items,total:items.length,all_count:items.length,status_counts:{}});
}
const id=decodeURIComponent(path.split("/").pop());
const item=items.find(x=>x.bad_case_id===id);
return item?response(item):response(null,404,"历史案例不存在");
}
return core(input,options);
};
console.info("[DEMO] 历史报告只读接口已加载");
})();
