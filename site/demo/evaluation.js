(() => {
    "use strict";

    const BASE = "/api/v1/evaluations";

    const state = {
        selectedId: null,
        timer: null,
        busy: false,
        generation: 0
    };

    const $ = id => document.getElementById(id);

    const esc = value => String(value ?? "—")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

    const pct = value =>
        value === null || value === undefined
        ? "N/A"
        : Number(value).toFixed(2) + "%";

    function formatTime(value) {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value);
        }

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

    async function api(path, options = {}) {

        const response = await fetch(path, {
            cache: "no-store",
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {})
            }
        });

        const body = await response.json();

        if (!response.ok || body.code !== "SUCCESS") {
            const error = new Error(
                body.message || body.code || "请求失败"
            );

            error.code = body.code;
            error.status = response.status;

            throw error;
        }

        return body.data;
    }

    function setMessage(message, error = false) {

        const element = $("evalMessage");

        if (!element) return;

        element.textContent = message || "";
        element.className = error
            ? "eval-message eval-error"
            : "eval-message";
    }

    function active() {
        return Boolean($("evalWorkspace"));
    }

    function stopPolling() {
        clearTimeout(state.timer);
        state.timer = null;
    }

    function schedulePolling() {
        stopPolling();

        if (!active()) return;

        state.timer = setTimeout(
            refreshTask,
            3000
        );
    }

    function shell() {

        return `
        <section id="evalWorkspace">
          <div class="eval-card">
            <div class="eval-toolbar">
              <div>
                <h3>自动化质量评测</h3>
                <p class="eval-muted" id="evalDatasetSummary">
                  正在加载历史评测任务……
                </p>
              </div>

              <button id="evalCreate"
                disabled
                title="公网DEMO不调用真实模型"
                style="opacity:.55;cursor:not-allowed">
                仅支持历史评测查看
              </button>
            </div>

            <div class="eval-toolbar">
              <label for="evalTaskSelect">
                历史评测任务
              </label>

              <select id="evalTaskSelect"></select>

              <button id="evalRefresh">
                刷新
              </button>
            </div>

            <div id="evalMessage"
                 class="eval-message"></div>

            <div id="evalTaskDetail"></div>
          </div>

          <div id="evalQuality"></div>

          <div id="evalBadCases"></div>
        </section>`;
    }

    function renderTask(task) {

        const detail = $("evalTaskDetail");

        if (!detail) return;

        const progress = Math.max(
            0,
            Math.min(100, Number(task.progress) || 0)
        );

        detail.innerHTML = `
          <div class="eval-toolbar">
            <strong>${esc(task.evaluation_id)}</strong>
            <span class="eval-status">
              ${esc(task.status)}
            </span>
          </div>

          <div class="eval-progress">
            <div style="width:${progress}%"></div>
          </div>

          <div class="eval-toolbar">
            <span>
              ${esc(task.completed_projects
                ?? task.completed_samples)}
              / ${esc(task.total_projects
                ?? task.total_samples)} 项目
            </span>
            <strong>${progress.toFixed(2)}%</strong>
          </div>

          <div class="eval-grid">
            ${metric("成功项目", task.successful_projects)}
            ${metric("部分异常", task.partial_projects)}
            ${metric("失败项目", task.failed_projects)}
            ${metric("返回记录",
                task.returned_rule_records
                ?? task.planned_rule_records)}
          </div>

          <p class="eval-muted">
            创建时间：${esc(formatTime(task.created_at))}
          </p>

          <p class="eval-muted">
            完成时间：${esc(formatTime(task.finished_at))}
          </p>

          ${task.error_message
            ? `<p class="eval-error">
                ${esc(task.error_message)}
               </p>`
            : ""}
        `;

        const running = ["PENDING", "RUNNING"]
            .includes(task.status);

        $("evalCreate").disabled = true;
    }

    function metric(name, value, note = "") {

        return `
          <div class="eval-metric">
            <div class="eval-muted">
              ${esc(name)}
            </div>

            <strong>${esc(value)}</strong>

            ${note
              ? `<small>${esc(note)}</small>`
              : ""}
          </div>`;
    }

    function renderQuality(report) {

        const m = report.metrics;

        // BUG028_031_DEMO_EVALUATION_V1
        const split = String(
            report.dataset_split || ""
        ).toUpperCase();

        const isHoldout =
            split === "HOLDOUT" ||
            String(report.evaluation_id || "")
                .startsWith("HOLDOUT_");

        const datasetName = isHoldout
            ? "HOLDOUT"
            : split === "DEV"
                ? "DEV"
                : "历史评测";

        const implementedRules = Object.keys(
            report.rule_metrics || {}
        ).length;

        const designedRules = 13;
        const plannedRecords = Number(m.planned_records);

        const validCounts =
            implementedRules > 0 &&
            implementedRules <= designedRules &&
            Number.isInteger(plannedRecords) &&
            plannedRecords > 0 &&
            plannedRecords % implementedRules === 0;

        const projectCount = validCounts
            ? plannedRecords / implementedRules
            : null;

        const excludedRecords = validCounts
            ? projectCount *
                (designedRules - implementedRules)
            : null;

        if ($("evalDatasetSummary")) {
            $("evalDatasetSummary").textContent =
                validCounts
                ? datasetName + " " + projectCount
                    + "个项目 · " + implementedRules
                    + "条规则 · " + plannedRecords
                    + "条记录"
                : datasetName + " · 样本数量待确认";
        }

        const coverageNote = validCounts
            ? "当前覆盖" + implementedRules
                + "/" + designedRules + "条规则；"
                + datasetName + "共" + projectCount
                + "个项目、" + plannedRecords
                + "条评测记录；"
                + excludedRecords
                + "条未实现规则记录不纳入本次评测。"
            : "规则覆盖数量待确认，请查看原始评测报告。";


        const ruleRows = Object.entries(
            report.rule_metrics
        ).map(([id, item]) => `
          <tr>
            <td>${esc(id)}</td>
            <td>${esc(item.rule_name)}</td>
            <td>${pct(item.accuracy)}</td>
            <td>${pct(item.false_positive_rate)}</td>
            <td>${pct(item.false_negative_rate)}</td>
            <td>${pct(item.binary_coverage)}</td>
            <td>${esc(item.incorrect_records)}</td>
          </tr>
        `).join("");

        $("evalQuality").innerHTML = `
          <div class="eval-card">
            <div class="eval-toolbar">
              <h3>质量指标</h3>
              <span class="eval-muted">
                历史冻结报告 · 只读
              </span>
            </div>

            <p class="eval-muted">
              报告生成时间：
              ${esc(formatTime(report.generated_at))}
              （北京时间）
            </p>

            <div class="eval-grid">
              ${metric("严格准确率",
                pct(m.accuracy),
                m.correct_records + "/" + m.planned_records)}
              ${metric("误判率 FPR",
                pct(m.false_positive_rate),
                "分母：" + m.fpr_denominator)}
              ${metric("漏判率 FNR",
                pct(m.false_negative_rate),
                "分母：" + m.fnr_denominator)}
              ${metric("执行成功率",
                pct(m.batch_success_rate))}
              ${metric("结构化合格率",
                pct(m.structured_output_rate))}
              ${metric("二分类覆盖率",
                pct(m.binary_coverage))}
              ${metric("违规未识别率",
                pct(m.violation_miss_rate),
                m.unrecognized_violations
                + "/" + m.expected_violations)}
              ${metric("Bad Case",
                report.bad_case_count)}
            </div>

            <h3>混淆矩阵</h3>

            <div class="eval-grid">
              ${metric("TP", m.confusion_matrix.TP)}
              ${metric("TN", m.confusion_matrix.TN)}
              ${metric("FP", m.confusion_matrix.FP)}
              ${metric("FN", m.confusion_matrix.FN)}
            </div>

            <h3>规则质量分析</h3>

            <div class="eval-table-wrap">
              <table class="eval-table">
                <thead>
                  <tr>
                    <th>规则ID</th>
                    <th>规则名称</th>
                    <th>准确率</th>
                    <th>FPR</th>
                    <th>FNR</th>
                    <th>覆盖率</th>
                    <th>错误数</th>
                  </tr>
                </thead>
                <tbody>${ruleRows}</tbody>
              </table>
            </div>

            <p class="eval-muted">
              ${esc(coverageNote)}
            </p>
          </div>`;

        // PUBLIC DEMO：历史报告不可重新计算
    }


    function renderBadCases(items) {

        $("evalBadCases").innerHTML = `
          <div class="eval-card">
            <h3>本次评测问题摘要</h3>
            <p>原始评测发现 ${items.length} 个 Bad Case。</p>
            <p class="eval-muted">
              人工复核及修复治理不会改变本次评测指标。
            </p>
            <button id="evalOpenBadCases">
              前往Bad Case治理工作台
            </button>
          </div>`;

        $("evalOpenBadCases").onclick = () => {
            window.BadCaseWorkspace.open(state.selectedId);
        };
    }

    async function refreshList() {

        const data = await api(BASE);

        if (!active()) return;

        const items = data.items || [];

        const select = $("evalTaskSelect");

        if (!items.some(
            item => item.evaluation_id === state.selectedId
        )) {
            state.selectedId = items[0]?.evaluation_id
                || null;
        }

        select.innerHTML = items.map(item => `
          <option value="${esc(item.evaluation_id)}">
            ${esc(item.evaluation_id)}
            · ${esc(item.status)}
          </option>
        `).join("");

        if (state.selectedId) {
            select.value = state.selectedId;
            await refreshTask();
        } else {
            $("evalTaskDetail").textContent =
                "暂无评测任务";
        }
    }

    async function refreshTask() {

        if (!active() || !state.selectedId) return;

        const id = state.selectedId;
        const generation = ++state.generation;

        if ($("evalDatasetSummary")) {
            $("evalDatasetSummary").textContent =
                "正在加载所选历史评测任务……";
        }


        const current = () =>
            active()
            && id === state.selectedId
            && generation === state.generation;

        try {

            const task = await api(
                BASE + "/" + id
            );

            if (!current()) return;

            renderTask(task);

            if (["PENDING", "RUNNING"].includes(
                task.status
            )) {
                $("evalQuality").innerHTML = "";
                $("evalBadCases").innerHTML = "";

                schedulePolling();
                return;
            }

            stopPolling();

            try {

                const report = await api(
                    BASE + "/" + id + "/quality"
                );

                if (!current()) return;

                renderQuality(report);

                const bad = await api(
                    BASE + "/" + id + "/bad-cases"
                );

                if (!current()) return;

                renderBadCases(bad.items || []);

                setMessage("");

            } catch (error) {

                if (!current()) return;

                $("evalBadCases").innerHTML = "";

                if (
                    error.code
                    === "QUALITY_REPORT_NOT_FOUND"
                ) {
                    $("evalQuality").innerHTML = `
                      <div class="eval-card">
                        <p>质量报告尚未生成。</p>
                        <p class="eval-muted">
                          DEMO不支持生成新报告。
                        </p>
                      </div>`;

                    // PUBLIC DEMO：只读

                } else {
                    setMessage(error.message, true);
                }
            }

        } catch (error) {
            if (current()) {
                setMessage(error.message, true);
            }
        }
    }

    async function calculate() {
        return; // PUBLIC DEMO：禁止重新计算


        if (!state.selectedId || state.busy) return;

        const id = state.selectedId;

        state.busy = true;

        setMessage("正在计算本地质量指标……");

        try {

            await api(
                BASE + "/" + id + "/calculate",
                {method: "POST"}
            );

            await refreshTask();

        } catch (error) {

            setMessage(error.message, true);

        } finally {
            state.busy = false;

            if ($("evalCreate")) {
                $("evalCreate").disabled = false;
            }
        }
    }

    async function createTask() {
        return; // PUBLIC DEMO：禁止发起真实评测


        if (state.busy) return;

        
        const decision = await PMFeedback.ask({
            title: "确认启动真实批量评测",
            message: "本次将执行35个DEV项目的质量评测，并产生Coze API调用。是否继续？",
            actions: [
                {label: "取消", value: "cancel"},
                {
                    label: "启动评测",
                    value: "start",
                    primary: true
                }
            ]
        });

        if (decision !== "start") return;

        if (state.busy) return;


        state.busy = true;

        $("evalCreate").disabled = true;

        try {

            const task = await api(BASE, {
                method: "POST",
                body: JSON.stringify({
                    dataset_split: "dev",
                    confirm_live: true
                })
            });

            state.selectedId = task.evaluation_id;

            await refreshList();

        } catch (error) {

            setMessage(error.message, true);

            if ($("evalCreate")) {
                $("evalCreate").disabled = false;
            }

        } finally {
            state.busy = false;
        }
    }

    function mount() {

        const host = $("pageContent");

        if (!host) return;

        stopPolling();

        state.generation++;

        host.innerHTML = shell();

        $("evalCreate").disabled = true;

        $("evalRefresh").onclick = () =>
            refreshList().catch(
                error => setMessage(error.message, true)
            );

        $("evalTaskSelect").onchange = event => {

            state.selectedId = event.target.value;

            stopPolling();

            $("evalQuality").innerHTML = "";
            $("evalBadCases").innerHTML = "";

            refreshTask();
        };

        refreshList().catch(
            error => setMessage(error.message, true)
        );
    }

    function install() {

        if (!$("pageContent")) return;

        if (typeof navigate !== "function") {
            console.error("评测模块：未找到navigate");
            return;
        }

        const originalNavigate = navigate;

        navigate = function(page, ...args) {

            stopPolling();
            state.generation++;

            const result = originalNavigate.call(
                this, page, ...args
            );

            // DAY11_UI010
            if (page === "evaluation") {
                mount();
            } else if (page === "badcases") {
                window.BadCaseWorkspace.mount();
            }

            return result;
        };

        document.addEventListener("click", event => {

            const button = event.target.closest(
                '[data-page="evaluation"],'
                + '[data-page="badcases"]'
            );

            if (!button) return;

            event.preventDefault();
            event.stopImmediatePropagation();

            navigate(button.dataset.page);

        }, true);

        console.info("Day 10 质量评测模块已安装");
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded", install
        );
    } else {
        install();
    }

})();
