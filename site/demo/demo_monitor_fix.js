(()=>{
"use strict";

const previousFetch = window.fetch;
const snapshot = window.DEMO_SNAPSHOT;

const response = (data,status=200,message="") =>
    new Response(JSON.stringify({
        code:status<400?"SUCCESS":"DEMO_ERROR",
        data,message
    }),{
        status,
        headers:{"Content-Type":"application/json"}
    });

const regression = Object.entries(snapshot)
    .find(([k])=>k.endsWith("_regression.json"))?.[1];

const cases = Object.entries(snapshot)
    .filter(([k])=>k.endsWith("_bad_cases.json"))
    .flatMap(([,v])=>Array.isArray(v)?v:[])
    .map(item=>({
        ...item,
        expected_status:item.expected_execution_status,
        actual_status:item.actual_execution_status,
        status:"PENDING_REGRESSION",
        updated_at:null,
        evaluated_at:item.evaluated_at,
        version:"历史快照",
        root_cause_type:"SCHEDULER",
        root_cause_status:"CONFIRMED",
        root_cause_description:
            "调度器将空白项目目标错误识别为不可执行，导致R001异常跳过。",
        fix_plan:
            "空白目标通过本地前置检查判定为FAIL。专项回归15/15通过；DEV回归140/140正确；HOLDOUT独立验证60/60正确。",
        source:item,
        reviews:[],
        history:[],
        technical_regression:regression?.bc030,
        governance_status_verified:false
    }));

window.fetch=async(input,options={})=>{
    const url=new URL(
        typeof input==="string"?input:input.url,
        location.href
    );

    const method=String(
        options.method||input.method||"GET"
    ).toUpperCase();

    if(url.origin!==location.origin){
        return response(null,403,"禁止外部请求");
    }

    const path=url.pathname;

    if(path==="/api/v1/bad-cases"||
       path.startsWith("/api/v1/bad-cases/")){

        if(method!=="GET"){
            return response(null,403,"历史治理数据只读");
        }

        if(path==="/api/v1/bad-cases"){
            const keys=[
                "rule_id","priority","status",
                "difference_type","evaluation_id"
            ];

            const items=cases.filter(item=>
                keys.every(k=>
                    !url.searchParams.get(k)||
                    item[k]===url.searchParams.get(k)
                )
            );

            return response({
                items,
                total:items.length,
                all_count:cases.length,
                status_counts:{
                    OPEN:0,
                    IN_REVIEW:0,
                    CONFIRMED:0,
                    FIXING:0,
                    PENDING_REGRESSION:cases.length,
                    CLOSED:0,
                    DISMISSED:0
                }
            });
        }

        const id=decodeURIComponent(
            path.split("/").pop()
        );

        const item=cases.find(
            c=>c.bad_case_id===id
        );

        return item?response(item):
            response(null,404,"历史问题不存在");
    }

    const raw=await previousFetch(input,options);

    if(method==="GET"&&raw.ok&&(
        path==="/health"||
        path==="/api/v1/monitoring/summary"
    )){
        const body=await raw.json();

        if(path==="/health"){
            body.data.storage="浏览器本地存储";
            body.data.version="DEMO模拟引擎";
        }else{
            body.data.version.designed_rules=13;
            body.data.version.environment="PUBLIC_DEMO";
        }

        return new Response(JSON.stringify(body),{
            status:raw.status,
            headers:{"Content-Type":"application/json"}
        });
    }

    return raw;
};

console.info("[DEMO_MONITOR_FIX_V1] 已加载");
})();
