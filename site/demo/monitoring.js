(() => {
    "use strict";

    const $ = id => document.getElementById(id);

    const escape = value => String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    let activePage = "";
    let generation = 0;
    let timer = null;
    let busy = false;

    const pct = value =>
        value === null || value === undefined
            ? "N/A"
            : Number(value).toFixed(2) + "%";

    const number = value =>
        value === null || value === undefined
            ? "N/A"
            : escape(value);

    const beijingTime = () =>
        new Intl.DateTimeFormat("zh-CN", {
            timeZone: "Asia/Shanghai",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false
        }).format(new Date());

    async function request(path) {
        const controller = new AbortController();

        const timeout = setTimeout(
            () => controller.abort(), 5000
        );

        try {
            const response = await fetch(path, {
                cache: "no-store",
                signal: controller.signal
            });

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const body = await response.json();

            if (body.code !== "SUCCESS") {
                throw new Error(
                    body.message || "数据读取失败"
                );
            }

            return body.data;
        } finally {
            clearTimeout(timeout);
        }
    }

    function cell(label, value, css = "") {
        return `
            <div class="pm-monitor-cell">
                <div class="pm-monitor-label">
                    ${escape(label)}
                </div>
                <div class="pm-monitor-value ${css}">
                    ${escape(value)}
                </div>
            </div>`;
    }

    function header(title, subtitle) {
        return `
            <div class="pm-monitor-head">
                <div>
                    <div class="pm-monitor-title">
                        ${escape(title)}
                    </div>
                    <div class="pm-monitor-sub">
                        ${escape(subtitle)}
                    </div>
                </div>
                <button class="pm-monitor-refresh"
                    type="button">刷新</button>
            </div>`;
    }

    function renderOverview(health, summary) {
        const v = summary?.version || {};

        const implemented = Array.isArray(
            health?.implemented_rules
        ) ? health.implemented_rules.length : null;

        const designed = v.designed_rules || null;

        const coverage = implemented !== null &&
            designed
            ? implemented / designed * 100
            : null;

        return `
            ${header(
                "系统运行状态",
                "PUBLIC DEMO · 北京时间 " +
                beijingTime()
            )}

            <div class="pm-monitor-grid">
                ${cell(
                    "模拟服务",
                    health?.status === "UP"
                        ? "运行正常" : "不可访问",
                    health?.status === "UP"
                        ? "pm-monitor-good"
                        : "pm-monitor-warn"
                )}

                ${cell(
                    "数据存储模式",
                    health?.storage || "未知"
                )}

                ${cell(
                    "Coze凭证",
                    health
                        ? health.token_configured
                            ? "已配置" : "不适用（DEMO）"
                        : "未知"
                )}

                ${cell(
                    "产品版本",
                    v.product_version || "不可读取"
                )}
            </div>

            <div class="pm-monitor-section">
                <div class="pm-monitor-title">
                    正式版规则实现覆盖率
                    ${implemented ?? "—"} /
                    ${designed ?? "—"}
                </div>

                <div class="pm-monitor-progress">
                    <div style="width:${
                        coverage === null
                            ? 0
                            : Math.min(100,coverage)
                    }%"></div>
                </div>

                <div class="pm-monitor-sub">
                    ${pct(coverage)}
                    · 已实现规则不代表生产上线
                </div>

                <div class="pm-monitor-note">
                    运行时引擎版本：
                    ${escape(health?.version || "未知")}
                    · 已评测候选版本：
                    ${escape(
                        v.evaluated_engine_version ||
                        "未知"
                    )}
                    <br>
                    当前为浏览器模拟服务，
                    不连接真实AI服务或生产数据库。
                </div>
            </div>

            <div class="pm-monitor-section">
                <div class="pm-monitor-title">
                    业务价值监控
                </div>
                <div class="pm-monitor-grid"
                     style="margin-top:12px">
                    ${cell("审批驳回率下降","待验证")}
                    ${cell("人工审核耗时下降","待验证")}
                    ${cell("AI建议采纳率","待验证")}
                    ${cell("人力成本节省","待验证")}
                </div>
            </div>`;
    }

    function renderQuality(summary) {
        const reports = summary.quality_reports;

        const rows = [
            ["项目样本数", r => r.sample_count],
            ["规则评测数",
                r => r.metrics.planned_records],
            ["正确记录数",
                r => r.metrics.correct_records],
            ["准确率",
                r => pct(r.metrics.accuracy)],
            ["误判率",
                r => pct(r.metrics.false_positive_rate)],
            ["漏判率",
                r => pct(r.metrics.false_negative_rate)],
            ["违规漏识别率",
                r => pct(r.metrics.violation_miss_rate)],
            ["二分类覆盖率",
                r => pct(r.metrics.binary_coverage)],
            ["结构化输出率",
                r => pct(r.metrics.structured_output_rate)],
            ["错误记录数",
                r => r.metrics.incorrect_records]
        ];

        const delta =
            summary.dev_regression.accuracy_change_pp;

        const miss =
            summary.dev_regression.violation_miss_change_pp;

        return `
            ${header(
                "版本质量对比",
                "冻结历史评测 · Dev V0.8.0"
            )}

            <div class="pm-monitor-grid">
                ${cell(
                    "DEV基线准确率",
                    pct(reports[0].metrics.accuracy)
                )}
                ${cell(
                    "DEV修复后准确率",
                    pct(reports[1].metrics.accuracy)
                )}
                ${cell(
                    "HOLDOUT准确率",
                    pct(reports[2].metrics.accuracy)
                )}
                ${cell(
                    "DEV准确率变化",
                    (delta > 0 ? "+" : "") +
                    delta.toFixed(2) + " pp"
                )}
            </div>

            <div class="pm-monitor-section">
                <div class="pm-monitor-table-wrap">
                    <table class="pm-monitor-table">
                        <thead>
                            <tr>
                                <th>质量指标</th>
                                ${reports.map(r =>
                                    "<th>" +
                                    escape(r.label) +
                                    "</th>"
                                ).join("")}
                            </tr>
                        </thead>
                        <tbody>
                            ${rows.map(([label,fn]) =>
                                "<tr><td>" +
                                escape(label) +
                                "</td>" +
                                reports.map(r =>
                                    "<td>" +
                                    number(fn(r)) +
                                    "</td>"
                                ).join("") +
                                "</tr>"
                            ).join("")}
                        </tbody>
                    </table>
                </div>

                <div class="pm-monitor-note">
                    DEV违规漏识别率变化：
                    ${escape(miss.toFixed(2))}
                    个百分点。
                    <br>
                    ${summary.limitations.map(
                        item => escape(item)
                    ).join("；")}。
                    <br>
                    数据来源：已通过SHA256完整性校验
                    的冻结质量报告。
                </div>

                <details class="pm-monitor-note">
                    <summary>查看评测证据来源</summary>
                    ${reports.map(r => `
                        <div style="margin-top:8px">
                            ${escape(r.label)}：
                            ${escape(r.evaluation_id)}
                            <br>
                            ${escape(r.source_file)}
                        </div>
                    `).join("")}
                </details>
            </div>`;
    }

    function mount() {
        const host = $("pageContent");

        if (!host) return null;

        let panel = $("pmMonitoring");

        if (!panel) {
            panel = document.createElement("section");
            panel.id = "pmMonitoring";
            panel.className = "pm-monitor";
            host.prepend(panel);
        }

        return panel;
    }

    async function refresh() {
        if (busy) return;

        if (!["overview","evaluation"]
            .includes(activePage)) return;

        const current = generation;
        const page = activePage;
        const panel = mount();

        if (!panel) return;

        busy = true;

        if (!panel.innerHTML) {
            panel.textContent = "正在读取监控数据…";
        }

        try {
            const [healthResult, summaryResult] =
                await Promise.allSettled([
                    page === "overview"
                        ? request("/health")
                        : Promise.resolve(null),
                    request("/api/v1/monitoring/summary")
                ]);

            if (current !== generation ||
                !panel.isConnected) return;

            const health =
                healthResult.status === "fulfilled"
                    ? healthResult.value : null;

            const summary =
                summaryResult.status === "fulfilled"
                    ? summaryResult.value : null;

            if (page === "overview") {
                panel.innerHTML =
                    renderOverview(health, summary);

                if (!summary) {
                    panel.insertAdjacentHTML(
                        "beforeend",
                        '<div class="pm-monitor-note">' +
                        '版本及冻结报告读取失败，' +
                        '不使用模拟数据替代。</div>'
                    );
                }
            } else if (summary) {
                panel.innerHTML = renderQuality(summary);
            } else {
                panel.innerHTML = header(
                    "版本质量对比",
                    "冻结报告不可读取，请检查服务"
                );
            }

            const button = panel.querySelector(
                ".pm-monitor-refresh"
            );

            if (button) button.onclick = refresh;

        } finally {
            busy = false;

            if (current !== generation) {
                refresh();
            }
        }
    }

    function switchPage(page) {
        generation++;
        activePage = page;

        clearInterval(timer);
        timer = null;

        $("pmMonitoring")?.remove();

        if (!["overview","evaluation"]
            .includes(page)) return;

        refresh();

        if (page === "overview") {
            timer = setInterval(refresh, 30000);
        }
    }

    function install() {
        // DEMO_MONITOR_REMOUNT
        setInterval(() => {
            if (activePage === "overview" &&
                !$("pmMonitoring") && !busy) {
                refresh();
            }
        }, 500);

        if (typeof navigate !== "function") return;

        const original = navigate;

        navigate = function(page, ...args) {
            const result = original.call(
                this, page, ...args
            );

            switchPage(page);

            return result;
        };

        const selected = document.querySelector(
            '[data-page].active'
        );

        if (selected) {
            switchPage(selected.dataset.page);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded", install
        );
    } else {
        install();
    }
})();
