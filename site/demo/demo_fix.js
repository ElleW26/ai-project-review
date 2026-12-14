(() => {
"use strict";

const KEY = "AI_PROJECT_REVIEW_PUBLIC_DEMO_V1";
const originalFetch = window.fetch;
const recent = new Map();
const pending = new Map();

const read = () => JSON.parse(localStorage.getItem(KEY) ||
'{"projects":{},"reviews":{},"requests":{},"counter":0}');

const save = db => localStorage.setItem(KEY, JSON.stringify(db));

const response = (data, status = 200, message = "") =>
new Response(JSON.stringify({
    code: status < 400 ? "SUCCESS" : "DEMO_ERROR",
    data, message
}), {
    status,
    headers: {"Content-Type": "application/json"}
});

function canonical(p) {
    const x = JSON.parse(JSON.stringify(p));
    delete x.submitted_at;
    const sort = v => Array.isArray(v) ? v.map(sort) :
        v && typeof v === "object" ?
        Object.fromEntries(Object.keys(v).sort()
        .map(k => [k, sort(v[k])])) : v;
    return JSON.stringify(sort(x));
}

function normalize(r) {
    if (!r || !r.run_id) return r;

    r.executed_at = r.executed_at ||
        r.finished_at || r.created_at;

    r.updated_at = r.updated_at || r.executed_at;
    r.execution_mode = "DEMO";
    r.simulated = true;
    r.model_invoked = false;

    const fields = {
        R001: "project_goal",
        R006: "project_budget",
        R008: "benefit_amount",
        R012: "project_description"
    };

    if (r.business_output) {
        r.business_output.title =
            r.project_result === "FAIL"
            ? "模拟审核未通过"
            : r.project_result === "PASS"
            ? "模拟审核通过"
            : "模拟审核完成 · 存在未完成项";

        r.business_output.message =
            "当前为DEMO模拟检查，不代表真实AI判断。";

        r.business_output.suggestions =
            (r.rule_results || [])
            .filter(x => x.suggestion)
            .map(x => ({
                field: fields[x.rule_id] || "project_description",
                message: x.suggestion
            }));
    }

    return r;
}

async function runReview(input, options, payload) {
    const p = payload.project_data;

    if (!p || !p.project_id || !p.project_name) {
        return response(null, 400, "项目基本信息不完整");
    }

    const fingerprint = canonical(p);

    // 同一份输入正在执行时复用结果。
    if (pending.has(fingerprint)) {
        const result = await pending.get(fingerprint);
        return response(result);
    }

    // 短时间内重复请求保护。
    const last = recent.get(fingerprint);

    if (last && Date.now() - last.time < 5000) {
        return response(last.result);
    }

    const task = (async () => {
        const db = read();
        const old = db.projects[p.project_id];

        if (old?.project_status === "SUBMITTED") {
            throw new Error("已提交项目不可重新编辑审核");
        }

        // 发起审核前先保存草稿。
        const draft = await originalFetch("/api/v1/projects", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                execution_mode: "DEMO",
                project_data: p,
                latest_review_run_id: null
            })
        });

        const draftResult = await draft.json();

        if (!draft.ok || draftResult.code !== "SUCCESS") {
            throw new Error(draftResult.message || "草稿保存失败");
        }

        const raw = await originalFetch(input, options);
        const body = await raw.json();

        if (!raw.ok || body.code !== "SUCCESS") {
            throw new Error(body.message || "审核失败");
        }

        const result = normalize(body.data);

        // 保存当前审核与项目的关联。
        const current = read();

        if (current.reviews[result.run_id]) {
            current.reviews[result.run_id] = result;
        }

        const project = current.projects[p.project_id];

        if (project && canonical(project.project_data) === fingerprint) {
            project.latest_review_run_id = result.run_id;
            project.updated_at = new Date().toISOString();
        }

        save(current);

        recent.set(fingerprint, {
            time: Date.now(),
            result
        });

        return result;
    })();

    pending.set(fingerprint, task);

    try {
        return response(await task);
    } finally {
        pending.delete(fingerprint);
    }
}

window.fetch = async (input, options = {}) => {
    try {
        const url = new URL(
            typeof input === "string" ? input : input.url,
            location.href
        );

        const method = String(
            options.method || input.method || "GET"
        ).toUpperCase();

        if (url.origin !== location.origin) {
            return response(null, 403, "DEMO禁止外部请求");
        }

        if (url.pathname === "/api/v1/project-reviews"
            && method === "POST") {
            return await runReview(
                input, options, JSON.parse(options.body || "{}")
            );
        }

        const raw = await originalFetch(input, options);

        if (method === "GET" &&
            url.pathname.includes("/project-reviews") &&
            raw.ok) {

            const body = await raw.json();

            if (Array.isArray(body.data?.items)) {
                body.data.items = body.data.items.map(normalize);
            } else if (body.data?.run_id) {
                body.data = normalize(body.data);
            }

            return new Response(JSON.stringify(body), {
                status: raw.status,
                headers: {"Content-Type": "application/json"}
            });
        }

        return raw;

    } catch (e) {
        return response(null, 500, e.message);
    }
};
})();
