(() => {
    "use strict";

    const BASE = "/api/v1/bad-cases";
    const $ = id => document.getElementById(id);

    const state = {
        evaluationId: "",
        generation: 0,
        busy: false,
        selected: null,
        evaluations: [],
        cases: []
    };

    const STATUS = {
        OPEN: "待复核",
        IN_REVIEW: "复核中",
        CONFIRMED: "已确认",
        FIXING: "修复中",
        PENDING_REGRESSION: "待回归",
        CLOSED: "已关闭",
        DISMISSED: "已排除"
    };

    const ROOT = {
        PROMPT: "Prompt问题",
        RULE_CONFIG: "规则配置",
        SCHEDULER: "调度逻辑",
        MODEL: "模型能力",
        DATA: "输入数据",
        GOLDEN_LABEL: "标准答案",
        INTEGRATION: "系统集成",
        UNKNOWN: "尚未确定"
    };

    const ROOT_STATUS = {
        PENDING_REVIEW: "待分析",
        SUSPECTED: "疑似根因",
        CONFIRMED: "根因已确认"
    };

    const CONCLUSION = {
        CONFIRMED: "确认真实问题",
        GOLDEN_LABEL_ERROR: "标准答案错误",
        INVALID_EVALUATION: "无效评测",
        NEED_MORE_INFO: "需要补充信息"
    };

    const DIFFERENCE = {
        UNEXPECTED_SKIP: "异常跳过",
        MISSING_OUTPUT: "缺少输出",
        RESULT_MISMATCH: "结果不一致",
        STATUS_MISMATCH: "执行状态不一致",
        FALSE_POSITIVE: "误判",
        FALSE_NEGATIVE: "漏判"
    };

    const EXECUTION = {
        SUCCESS: "正常执行",
        SKIPPED: "规则跳过",
        ERROR: "执行异常",
        TIMEOUT: "执行超时",
        NOT_APPLICABLE: "不适用"
    };

    const RESULT = {
        PASS: "通过",
        FAIL: "不通过",
        UNKNOWN: "无法判断",
        NA: "不适用"
    };

    const ACTIONS = {
        OPEN: [
            ["start_review", "开始复核"]
        ],
        IN_REVIEW: [
            ["review", "人工复核"]
        ],
        CONFIRMED: [
            ["start_fix", "开始修复"],
            ["return_review", "退回复核"]
        ],
        FIXING: [
            ["submit_regression", "提交回归"],
            ["return_review", "退回复核"]
        ],
        PENDING_REGRESSION: [
            ["return_fix", "退回修复"]
        ],
        CLOSED: [],
        DISMISSED: []
    };

    const ACTION_CONFIG = {
        start_review: {
            title: "开始复核",
            target: "IN_REVIEW",
            reason: "开始人工复核"
        },
        start_fix: {
            title: "开始修复",
            target: "FIXING",
            reason: "根据人工复核结论开展修复"
        },
        return_review: {
            title: "退回复核",
            target: "IN_REVIEW",
            reason: ""
        },
        submit_regression: {
            title: "提交回归",
            target: "PENDING_REGRESSION",
            reason: ""
        },
        return_fix: {
            title: "退回修复",
            target: "FIXING",
            reason: ""
        }
    };

    const esc = value => String(value ?? "—")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

    const label = (map, value) =>
        value == null ? "—" : (map[value] || value);

    function time(value) {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return value;

        return new Intl.DateTimeFormat("sv-SE", {
            timeZone: "Asia/Shanghai",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23"
        }).format(date);
    }

    function options(values, selected = "") {
        return Object.entries(values).map(([key, text]) =>
            `<option value="${esc(key)}"
                ${key === selected ? "selected" : ""}>
                ${esc(text)}
            </option>`
        ).join("");
    }

    async function api(path, payload) {
        const config = {
            cache: "no-store",
            headers: {
                "Content-Type": "application/json"
            }
        };

        if (payload !== undefined) {
            config.method = "POST";
            config.body = JSON.stringify(payload);
        }

        const response = await fetch(path, config);
        const body = await response.json();

        if (!response.ok || body.code !== "SUCCESS") {
            const error = new Error(
                body.message || "请求失败"
            );
            error.code = body.code;
            throw error;
        }

        return body.data;
    }

    function active() {
        return Boolean($("bcWorkspace"));
    }

    function message(text, error = false) {
        const box = $("bcMessage");

        if (!box) return;

        box.textContent = text;
        box.className = error
            ? "bc-message bc-error"
            : "bc-message";
    }

    function metric(text, value) {
        return `
          <div class="bc-metric">
            <span>${esc(text)}</span>
            <strong>${esc(value)}</strong>
          </div>`;
    }

    function field(text, value) {
        return `
          <div class="bc-field">
            <span>${esc(text)}</span>
            <div>${esc(value || "—")}</div>
          </div>`;
    }

    function shell() {
        return `
          <section id="bcWorkspace">

            <div class="bc-card">
              <h3>Bad Case治理概览</h3>
              <div id="bcMetrics" class="bc-grid"></div>
            </div>

            <div class="bc-card">

              <div class="bc-heading">
                <h3>问题列表</h3>
                <button id="bcImport"
                  class="bc-primary">
                  导入评测问题
                </button>
              </div>

              <div class="bc-filters">

                <div class="bc-filter">
                  <select id="bcRule">
                    <option value="">全部规则</option>
                    ${["R001","R002-A","R002-B",
                       "R003","R004","R005","R006",
                       "R007","R008","R009","R010",
                       "R011","R012"].map(id =>
                        `<option>${id}</option>`
                    ).join("")}
                  </select>
                </div>

                <div class="bc-filter">
                  <select id="bcPriority">
                    <option value="">全部优先级</option>
                    <option>P0</option>
                    <option>P1</option>
                    <option>P2</option>
                  </select>
                </div>

                <div class="bc-filter">
                  <select id="bcStatus">
                    <option value="">全部状态</option>
                    ${options(STATUS)}
                  </select>
                </div>

                <div class="bc-filter">
                  <select id="bcDifference">
                    <option value="">全部差异类型</option>
                  </select>
                </div>

                <div class="bc-filter bc-task-filter">
                  <select id="bcEvaluation">
                    <option value="">全部评测任务</option>
                  </select>
                </div>

                <button id="bcSearch"
                  class="bc-primary">查询</button>

                <button id="bcReset">重置</button>

              </div>

              <div id="bcMessage"
                class="bc-message"></div>

              <div id="bcList">正在加载……</div>

            </div>

            <div id="bcDetail"></div>

          </section>`;
    }

    function setSelect(id, values, emptyText, selected) {
        const el = $(id);
        if (!el) return;

        el.innerHTML =
            `<option value="">${esc(emptyText)}</option>` +
            options(values, selected);

        el.value = selected || "";
    }

    async function loadChoices() {
        const generation = state.generation;

        const [tasks, cases] = await Promise.allSettled([
            api("/api/v1/evaluations"),
            api(BASE)
        ]);

        if (!active() ||
            generation !== state.generation) return;

        if (tasks.status === "fulfilled") {
            state.evaluations = tasks.value.items || [];
        } else {
            state.evaluations = [];
            message("评测任务列表加载失败", true);
        }

        if (cases.status === "fulfilled") {
            state.cases = cases.value.items || [];
        } else {
            state.cases = [];
        }

        const taskOptions = {};

        state.evaluations.forEach(item => {
            taskOptions[item.evaluation_id] =
                item.evaluation_id;
        });

        state.cases.forEach(item => {
            taskOptions[item.evaluation_id] =
                item.evaluation_id;
        });

        if (state.evaluationId) {
            taskOptions[state.evaluationId] =
                state.evaluationId;
        }

        setSelect(
            "bcEvaluation",
            taskOptions,
            "全部评测任务",
            state.evaluationId
        );

        const differences = {...DIFFERENCE};

        state.cases.forEach(item => {
            if (item.difference_type) {
                differences[item.difference_type] =
                    label(DIFFERENCE, item.difference_type);
            }
        });

        setSelect(
            "bcDifference",
            differences,
            "全部差异类型",
            ""
        );
    }

    function filters() {
        const params = new URLSearchParams();

        const fields = {
            rule_id: "bcRule",
            priority: "bcPriority",
            status: "bcStatus",
            difference_type: "bcDifference",
            evaluation_id: "bcEvaluation"
        };

        Object.entries(fields).forEach(([key, id]) => {
            const value = $(id)?.value;

            if (value) params.set(key, value);
        });

        return params.toString();
    }

    async function loadList() {
        const generation = ++state.generation;

        try {
            const data = await api(
                BASE + "?" + filters()
            );

            if (!active() ||
                generation !== state.generation) return;

            const counts = data.status_counts || {};

            $("bcMetrics").innerHTML = [
                metric("全部问题", data.all_count),
                metric("待复核", counts.OPEN || 0),
                metric("治理中",
                    (counts.IN_REVIEW || 0) +
                    (counts.CONFIRMED || 0) +
                    (counts.FIXING || 0) +
                    (counts.PENDING_REGRESSION || 0)),
                metric("已关闭", counts.CLOSED || 0),
                metric("已排除", counts.DISMISSED || 0)
            ].join("");

            const rows = data.items.map(item => {

                const actions =
                    ACTIONS[item.status] || [];

                const buttons = actions.map(
                    ([action, title]) => `
                      <button class="bc-link"
                        data-id="${esc(item.bad_case_id)}"
                        data-action="${action}">
                        ${esc(title)}
                      </button>`
                ).join("");

                return `
                  <tr>
                    <td>${esc(item.sample_id)}</td>
                    <td>${esc(item.rule_id)}</td>
                    <td class="bc-priority">
                      ${esc(item.priority)}
                    </td>
                    <td>${esc(label(
                        DIFFERENCE,
                        item.difference_type
                    ))}</td>
                    <td>${esc(label(
                        RESULT,
                        item.expected_result
                    ))}</td>
                    <td>${esc(
                        item.actual_result == null
                            ? label(EXECUTION,
                                item.actual_status)
                            : label(RESULT,
                                item.actual_result)
                    )}</td>
                    <td>
                      <span class="bc-status">
                        ${esc(label(STATUS,item.status))}
                      </span>
                    </td>
                    <td>${esc(time(item.updated_at))}</td>
                    <td>
                      <div class="bc-actions">
                        <button class="bc-link"
                          data-id="${esc(item.bad_case_id)}"
                          data-action="detail">
                          查看详情
                        </button>
                        ${buttons}
                      </div>
                    </td>
                  </tr>`;
            }).join("");

            $("bcList").innerHTML = `
              <p class="bc-muted">
                共 ${data.total} 条问题
              </p>
              <div class="bc-table-wrap">
                <table class="bc-table">
                  <thead>
                    <tr>
                      <th>样本</th>
                      <th>规则</th>
                      <th>优先级</th>
                      <th>差异类型</th>
                      <th>预期结果</th>
                      <th>实际结果</th>
                      <th>治理状态</th>
                      <th>更新时间</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
              ${rows ? "" :
                "<p>暂无符合条件的问题。</p>"}`;

            $("bcList")
                .querySelectorAll("[data-action]")
                .forEach(button => {
                    button.onclick = () => openCase(
                        button.dataset.id,
                        button.dataset.action
                    );
                });

            message("已加载 " + data.total + " 条问题");

        } catch (error) {
            message(error.message, true);
        }
    }

    function closeOverlay(force = false) {
        if (state.busy && !force) return;

        if ($("bcDetail")) {
            $("bcDetail").innerHTML = "";
        }

        state.selected = null;
    }

    function overlay(title, body, footer = "", modal = false) {

        const host = $("bcDetail");

        if (!host) return;

        host.innerHTML = `
          <div class="bc-overlay
            ${modal ? "bc-modal-overlay" : ""}">

            <section class="${modal
                ? "bc-modal" : "bc-drawer"}"
                role="dialog"
                aria-modal="true"
                aria-label="${esc(title)}">

              <header class="bc-overlay-header">
                <h3>${esc(title)}</h3>
                <button id="bcClose"
                  aria-label="关闭">×</button>
              </header>

              <div class="bc-overlay-body">
                ${body}
                <div id="bcOperationError"
                  class="bc-error"></div>
              </div>

              ${footer ? `
                <footer class="bc-overlay-footer">
                  ${footer}
                </footer>` : ""}

            </section>
          </div>`;

        $("bcClose").onclick = () => closeOverlay();

        host.firstElementChild.onclick = event => {
            if (event.target === host.firstElementChild) {
                closeOverlay();
            }
        };

        if ($("bcCancel")) {
            $("bcCancel").onclick = () => closeOverlay();
        }

        $("bcClose").focus({preventScroll:true});
    }

    function caseHeader(item) {
        return `
          <div class="bc-case-header">
            <strong>
              ${esc(item.sample_id)} /
              ${esc(item.rule_id)}
            </strong>
            <span class="bc-priority">
              ${esc(item.priority)}
            </span>
            <span class="bc-status">
              ${esc(label(STATUS,item.status))}
            </span>
          </div>`;
    }

    function facts(item) {
        return `
          <div class="bc-section">
            <h4>问题事实</h4>

            <div class="bc-compare">

              <div class="bc-result">
                <span>预期结果</span>
                <strong>${esc(label(
                    RESULT,item.expected_result
                ))}</strong>
                <small>${esc(label(
                    EXECUTION,item.expected_status
                ))}</small>
              </div>

              <div class="bc-result">
                <span>实际结果</span>
                <strong>${esc(
                    item.actual_result == null
                        ? "未产生规则结论"
                        : label(RESULT,item.actual_result)
                )}</strong>
                <small>${esc(label(
                    EXECUTION,item.actual_status
                ))}</small>
              </div>

            </div>

            ${field("差异类型",
                label(DIFFERENCE,item.difference_type))}

            ${field("预期判断依据",item.expected_reason)}

            ${field("实际执行原因",item.actual_reason)}

          </div>`;
    }

    function renderDetail(item) {

        const latest = (item.reviews || [])[0];

        overlay(
            "问题详情",
            caseHeader(item) +

            facts(item) +

            `<div class="bc-section">
              <h4>当前治理结果</h4>

              ${field("最近一次复核结论",
                  latest
                    ? label(CONCLUSION,
                        latest.review_conclusion)
                    : "尚未复核")}

              ${field("复核依据",
                  latest?.review_comment)}

              ${field("根因类型",
                  label(ROOT,item.root_cause_type))}

              ${field("根因确认状态",
                  label(ROOT_STATUS,
                      item.root_cause_status))}

              ${field("根因说明",
                  item.root_cause_description)}

              ${field("修复方案",item.fix_plan)}

              ${field("记录版本",String(item.version))}

            </div>

            <div class="bc-section">
              <details>
                <summary>查看脱敏规则摘要</summary>
                <pre>${esc(JSON.stringify(
                    item.source?.raw_rule_output ||
                    item.source || {}, null, 2
                ))}</pre>
              </details>
            </div>`,

            `<button id="bcHistory"
                class="bc-secondary">
                查看历史记录
             </button>
             <button id="bcCancel">关闭</button>`
        );

        $("bcHistory").onclick = () => renderHistory(item);
    }

    function historyTitle(row) {

        if (row.action === "IMPORT") {
            return "系统导入问题";
        }

        if (row.action === "HUMAN_REVIEW") {
            return "提交人工复核";
        }

        if (row.action === "STATUS_CHANGE") {

            const titles = {
                IN_REVIEW: row.old_status === "OPEN"
                    ? "开始复核" : "退回复核",
                FIXING: row.old_status === "PENDING_REGRESSION"
                    ? "退回修复" : "开始修复",
                PENDING_REGRESSION: "提交回归"
            };

            return titles[row.new_status] || "状态变更";
        }

        return row.action;
    }

    function renderHistory(item) {

        const reviews = item.reviews || [];
        const matched = new Set();

        const events = (item.history || []).map(row => {

            let review = null;

            if (row.action === "HUMAN_REVIEW") {

                const index = reviews.findIndex((r,i) =>
                    !matched.has(i) &&
                    r.reviewer_id === row.operator_id &&
                    r.review_comment === row.change_reason
                );

                if (index >= 0) {
                    matched.add(index);
                    review = reviews[index];
                }
            }

            return {
                title: historyTitle(row),
                oldStatus: row.old_status,
                newStatus: row.new_status,
                reason: row.change_reason,
                operator: row.operator_id,
                date: row.changed_at,
                review
            };
        });

        reviews.forEach((review,index) => {

            if (!matched.has(index)) {

                events.push({
                    title: "人工复核记录",
                    reason: review.review_comment,
                    operator: review.reviewer_id,
                    date: review.reviewed_at,
                    review
                });
            }
        });

        events.sort((a,b) =>
            new Date(b.date) - new Date(a.date)
        );

        overlay(
            "历史记录",
            caseHeader(item) +
            `<p class="bc-muted">按操作时间倒序排列</p>` +

            events.map(event => `
              <article class="bc-timeline">
                <strong>${esc(event.title)}</strong>

                ${event.newStatus ? `
                  <p class="bc-muted">
                    ${esc(label(STATUS,event.oldStatus))}
                    →
                    ${esc(label(STATUS,event.newStatus))}
                  </p>` : ""}

                <p>${esc(event.reason)}</p>

                ${event.review ? `
                  ${field("复核结论",label(
                      CONCLUSION,
                      event.review.review_conclusion
                  ))}
                  ${field("根因类型",label(
                      ROOT,event.review.root_cause_type
                  ))}
                  ${field("根因状态",label(
                      ROOT_STATUS,
                      event.review.root_cause_status
                  ))}
                  ${field("修复方案",
                      event.review.fix_plan)}
                ` : ""}

                <small>
                  ${esc(event.operator)} ·
                  ${esc(time(event.date))}
                </small>
              </article>`
            ).join("") +

            (events.length ? "" : "<p>暂无历史记录</p>"),

            `<button id="bcBack">返回问题详情</button>
             <button id="bcCancel">关闭</button>`
        );

        $("bcBack").onclick = () => renderDetail(item);
    }

    function renderReview(item) {

        const latest = (item.reviews || [])[0];

        overlay(
            "人工复核",

            caseHeader(item) +

            `<details class="bc-fact-reference">
                <summary>查看原始评测事实</summary>
                ${facts(item)}
             </details>

             <div class="bc-form">

               <label for="bcConclusion">
                 复核结论 *
               </label>

               <select id="bcConclusion">
                 ${options(
                     CONCLUSION,
                     latest?.review_conclusion ||
                     "CONFIRMED"
                 )}
               </select>

               <label for="bcReviewComment">
                 复核依据 *
               </label>

               <textarea id="bcReviewComment"
                 placeholder="填写人工判断依据">${esc(
                     latest?.review_comment || ""
                 )}</textarea>

               <div class="bc-form-grid">

                 <div>
                   <label for="bcRootType">根因类型</label>
                   <select id="bcRootType">
                     ${options(
                         ROOT,
                         item.root_cause_type || "UNKNOWN"
                     )}
                   </select>
                 </div>

                 <div>
                   <label for="bcRootStatus">
                     根因确认状态
                   </label>
                   <select id="bcRootStatus">
                     ${options(
                         ROOT_STATUS,
                         item.root_cause_status ||
                         "PENDING_REVIEW"
                     )}
                   </select>
                 </div>

               </div>

               <label for="bcRootDescription">
                 根因说明
               </label>

               <textarea id="bcRootDescription">${esc(
                   item.root_cause_description || ""
               )}</textarea>

               <label for="bcFixPlan">修复方案</label>

               <textarea id="bcFixPlan">${esc(
                   item.fix_plan || ""
               )}</textarea>

             </div>`,

            `<button id="bcCancel">取消</button>
             <button id="bcConfirm"
               class="bc-primary">提交复核</button>`,

            true
        );

        $("bcConfirm").onclick = () => save(
            item,
            "review",
            {
                version: item.version,
                reviewer_id: "U001",
                review_conclusion: $("bcConclusion").value,
                review_comment: $("bcReviewComment").value,
                root_cause_type: $("bcRootType").value,
                root_cause_status: $("bcRootStatus").value,
                root_cause_description:
                    $("bcRootDescription").value,
                fix_plan: $("bcFixPlan").value
            }
        );
    }

    function renderAction(item, action) {

        const config = ACTION_CONFIG[action];

        if (!config) return;

        const showPlan = [
            "start_fix",
            "return_fix"
        ].includes(action);

        overlay(
            config.title,

            caseHeader(item) +

            `<div class="bc-transition">
                ${esc(label(STATUS,item.status))}
                →
                ${esc(label(STATUS,config.target))}
             </div>

             ${action === "submit_regression" ? `
               <p class="bc-notice">
                 仅在实际修复完成后提交。
                 回归验证及关闭能力将在Day 12开放。
               </p>` : ""}

             <div class="bc-form">

               <label for="bcChangeReason">
                 ${action === "submit_regression"
                    ? "修复完成说明 *"
                    : "操作原因 *"}
               </label>

               <textarea id="bcChangeReason">${esc(
                   config.reason
               )}</textarea>

               ${showPlan ? `
                 <label for="bcTransitionPlan">
                   修复方案 *
                 </label>
                 <textarea id="bcTransitionPlan">${esc(
                     item.fix_plan || ""
                 )}</textarea>` : ""}

             </div>`,

            `<button id="bcCancel">取消</button>
             <button id="bcConfirm"
               class="bc-primary">
               确认${esc(config.title)}
             </button>`,

            true
        );

        $("bcConfirm").onclick = () => {

            const payload = {
                version: item.version,
                status: config.target,
                operator_id: "U001",
                change_reason: $("bcChangeReason").value
            };

            if (showPlan) {
                payload.fix_plan =
                    $("bcTransitionPlan").value;
            }

            save(item, "status", payload);
        };
    }

    async function openCase(id, action) {

        if (state.busy) return;

        state.selected = id;

        try {

            const item = await api(
                BASE + "/" + encodeURIComponent(id)
            );

            if (!active() || state.selected !== id) return;

            if (action === "detail") {
                renderDetail(item);
                return;
            }

            const allowed = (
                ACTIONS[item.status] || []
            ).some(([key]) => key === action);

            if (!allowed) {
                message("问题状态已变化，请刷新列表", true);
                await loadList();
                return;
            }

            if (action === "review") {
                renderReview(item);
            } else {
                renderAction(item,action);
            }

        } catch (error) {
            message(error.message,true);
        }
    }

    async function save(item, action, payload) {

        if (state.busy) return;

        const errorBox = $("bcOperationError");

        if (errorBox) errorBox.textContent = "";

        const required = action === "review"
            ? ["review_comment"]
            : ["change_reason"];

        if (required.some(key =>
            !String(payload[key] || "").trim()
        )) {
            errorBox.textContent = "请填写必填信息";
            return;
        }

        if (payload.status === "FIXING" &&
            !String(payload.fix_plan || "").trim()) {

            errorBox.textContent = "请填写修复方案";
            return;
        }

        state.busy = true;

        if ($("bcConfirm")) {
            $("bcConfirm").disabled = true;
        }

        try {

            const updated = await api(
                BASE + "/" +
                encodeURIComponent(item.bad_case_id) +
                "/" + action,
                payload
            );

            if (!active()) return;

            closeOverlay(true);

            await loadList();

            message(
                "操作成功，当前状态：" +
                label(STATUS,updated.status)
            );

        } catch (error) {

            if (errorBox) {
                errorBox.textContent = error.message;
            }

            if (error.code === "VERSION_CONFLICT") {

                if (errorBox) {
                    errorBox.textContent =
                        "记录已更新。请复制未保存内容，" +
                        "关闭弹窗后重新操作。";
                }
            }

        } finally {

            state.busy = false;

            if ($("bcConfirm")) {
                $("bcConfirm").disabled = false;
            }
        }
    }

    function renderImport() {

        const tasks = {};

        state.evaluations.forEach(item => {

            if (["COMPLETED","PARTIAL","FAILED"]
                .includes(item.status || item.task_status)) {

                tasks[item.evaluation_id] =
                    item.evaluation_id;
            }
        });

        state.cases.forEach(item => {
            tasks[item.evaluation_id] =
                item.evaluation_id;
        });

        overlay(
            "导入评测问题",

            `<div class="bc-form">
                <label for="bcImportId">
                  选择评测任务 *
                </label>
                <select id="bcImportId">
                  <option value="">请选择评测任务</option>
                  ${options(tasks)}
                </select>
                <p class="bc-muted">
                  仅导入已有质量报告中的问题，
                  不重新执行评测。
                </p>
             </div>`,

            `<button id="bcCancel">取消</button>
             <button id="bcConfirm"
               class="bc-primary">确认导入</button>`,

            true
        );

        $("bcConfirm").onclick = async () => {

            if (state.busy) return;

            const id = $("bcImportId").value;

            if (!id) {
                $("bcOperationError").textContent =
                    "请选择评测任务";
                return;
            }

            state.busy = true;
            $("bcConfirm").disabled = true;

            try {

                const result = await api(
                    BASE + "/import",
                    {evaluation_id:id}
                );

                if (!active()) return;

                closeOverlay(true);

                await loadList();

                message(
                    "导入完成：新增 " + result.imported +
                    " 条，跳过 " + result.skipped + " 条"
                );

            } catch (error) {

                if ($("bcOperationError")) {
                    $("bcOperationError").textContent =
                        error.message;
                }

            } finally {

                state.busy = false;

                if ($("bcConfirm")) {
                    $("bcConfirm").disabled = false;
                }
            }
        };
    }

    async function mount() {

        const host = $("pageContent");

        if (!host) return;

        state.generation++;
        state.selected = null;

        host.innerHTML = shell();

        $("bcSearch").onclick = loadList;

        $("bcReset").onclick = () => {

            ["bcRule","bcPriority","bcStatus",
             "bcDifference","bcEvaluation"]
                .forEach(id => $(id).value = "");

            state.evaluationId = "";

            loadList();
        };

        $("bcImport").onclick = renderImport;

        await loadChoices();

        if (active()) await loadList();
    }

    document.addEventListener("keydown", event => {

        if (event.key === "Escape" &&
            $("bcDetail")?.innerHTML) {

            event.preventDefault();
            closeOverlay();
        }
    });

    window.BadCaseWorkspace = {
        mount,
        open(evaluationId = "") {
            state.evaluationId = evaluationId;
            navigate("badcases");
        }
    };

    console.log("Day 11 UI-013 已加载");

})();
