/* DAY11_FEEDBACK_FINAL */

window.PMFeedback = (() => {

    let current = null;

    function toast(message, type = "success") {

        let host = document.getElementById("pmToastHost");

        if (!host) {
            host = document.createElement("div");
            host.id = "pmToastHost";
            document.body.append(host);
        }

        const item = document.createElement("div");
        item.className = "pmf-toast";
        item.setAttribute("role", "status");

        const icon = document.createElement("span");

        icon.textContent =
            type === "success" ? "✓" : "!";

        icon.style.color =
            type === "success" ? "#16865C"
            : type === "error" ? "#C23D4B"
            : "#B7791F";

        const text = document.createElement("span");
        text.textContent = String(message);

        const close = document.createElement("button");
        close.textContent = "×";
        close.setAttribute("aria-label", "关闭");
        close.onclick = () => item.remove();

        item.append(icon, text, close);
        host.append(item);

        setTimeout(() => item.remove(), 3500);
    }

    function ask(options) {

        if (current) {
            return Promise.resolve("cancel");
        }

        return new Promise(resolve => {

            const dialog = document.createElement("dialog");
            dialog.id = "pmFeedbackDialog";

            const header = document.createElement("div");
            header.className = "pmf-header";

            const title = document.createElement("div");
            title.className = "pmf-title";
            title.id = "pmFeedbackTitle";
            title.textContent = options.title;

            dialog.setAttribute(
                "aria-labelledby", title.id
            );

            const close = document.createElement("button");
            close.className = "pmf-x";
            close.textContent = "×";
            close.setAttribute("aria-label", "关闭");

            const message = document.createElement("div");
            message.className = "pmf-message";
            message.textContent = options.message;

            const footer = document.createElement("div");
            footer.className = "pmf-actions";

            function finish(value) {

                if (current !== dialog) return;

                current = null;
                dialog.close();
                dialog.remove();
                resolve(value);
            }

            close.onclick = () => finish("cancel");

            dialog.addEventListener("cancel", event => {
                event.preventDefault();
                finish("cancel");
            });

            options.actions.forEach(action => {

                const button = document.createElement("button");

                button.type = "button";
                button.textContent = action.label;

                if (action.primary) {
                    button.classList.add("primary");
                }

                if (action.danger) {
                    button.classList.add("danger");
                }

                button.onclick = () => finish(action.value);
                footer.append(button);
            });

            header.append(title, close);
            dialog.append(header, message, footer);

            document.body.append(dialog);
            current = dialog;
            dialog.showModal();
        });
    }

    return {toast, ask};

})();

window.PMFeedback.fieldError = function(id, message) {

    const field = document.getElementById(id);

    if (!field) {
        PMFeedback.toast(message, "warning");
        return;
    }

    const container =
        field.closest(".field") || field.parentElement;

    container.querySelectorAll(
        ".pmf-field-error"
    ).forEach(node => node.remove());

    const error = document.createElement("div");

    error.className = "pmf-field-error";
    error.textContent = message;
    error.setAttribute("role", "alert");

    container.append(error);

    field.setAttribute("aria-invalid", "true");

    field.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });

    field.focus();

    field.addEventListener("input", () => {
        error.remove();
        field.removeAttribute("aria-invalid");
    }, {once: true});
};


(function () {
    "use strict";

    const KEY = "ai_project_review_records_v1";

    function list() {
        const raw = localStorage.getItem(KEY);
        if (!raw) return [];
        const data = JSON.parse(raw);
        if (!Array.isArray(data)) {
            throw new Error("审核记录格式异常");
        }
        return data;
    }

    function save(record) {
        const records = list();
        if (records.some(r => r.run_id === record.run_id)) {
            return;
        }
        records.unshift(record);
        localStorage.setItem(KEY, JSON.stringify(records));
    }

    window.ReviewStore = { list, save };

    function enhanceSelects() { return;
        document.querySelectorAll("select").forEach(select => {
            if (select.dataset.enhanced) return;

            select.dataset.enhanced = "true";
            select.classList.add("review-native");
            select.tabIndex = -1;

            const wrap = document.createElement("div");
            wrap.className = "review-select";

            const trigger = document.createElement("button");
            trigger.type = "button";
            trigger.className = "review-select-button";
            trigger.setAttribute("aria-expanded", "false");

            const menu = document.createElement("div");
            menu.className = "review-select-options";
            menu.hidden = true;

            select.after(wrap);
            wrap.append(trigger, menu);

            function sync() {
                const option = select.options[select.selectedIndex];
                trigger.textContent =
                    (option ? option.textContent : "请选择") + " ▾";
                trigger.disabled = select.disabled;
                if (select.disabled) close();
            }

            function close() {
                menu.hidden = true;
                trigger.setAttribute("aria-expanded", "false");
            }

            trigger.addEventListener("click", () => {
                if (!menu.hidden) {
                    close();
                    return;
                }

                document.querySelectorAll(".review-select-options")
                    .forEach(el => {
                        el.hidden = true;
                        el.previousElementSibling
                            .setAttribute("aria-expanded", "false");
                    });

                menu.replaceChildren();

                Array.from(select.options).forEach(option => {
                    const button = document.createElement("button");
                    button.type = "button";
                    button.textContent = option.textContent;
                    button.disabled = option.disabled;

                    button.addEventListener("click", () => {
                        select.value = option.value;
                        select.dispatchEvent(
                            new Event("input", { bubbles: true })
                        );
                        select.dispatchEvent(
                            new Event("change", { bubbles: true })
                        );
                        sync();
                        close();
                        trigger.focus();
                    });

                    menu.append(button);
                });

                menu.hidden = false;
                trigger.setAttribute("aria-expanded", "true");
            });

            select.addEventListener("change", sync);
            select.addEventListener("focus", () => trigger.focus());

            wrap.addEventListener("keydown", event => {
                if (event.key === "Escape") {
                    close();
                    trigger.focus();
                }
            });

            document.addEventListener("click", event => {
                if (!wrap.contains(event.target)) close();
                sync();
            });

            new MutationObserver(sync).observe(select, {
                attributes: true,
                attributeFilter: ["disabled"]
            });

            sync();
        });
    }

    
function installBusiness() {
    const nav = document.querySelector(".navigation");

    if (nav) {
        const old = Array.from(nav.children).find(el =>
            el.textContent.includes("平台")
        );

        const link = document.createElement("a");
        link.href = "platform.html";
        link.textContent = "平台管理";

        if (old) old.replaceWith(link);
        else nav.append(link);
    }
}

function installPlatform() {
        if (typeof REVIEWS === "undefined") {
            throw new Error("平台侧原始审核记录不存在");
        }

        const seed = REVIEWS.slice();

        function refresh() {
            REVIEWS.splice(
                0, REVIEWS.length,
                ...ReviewStore.list(),
                ...seed
            );

            renderMetrics();

            const active = document.querySelector(
                ".menu-button.active"
            );

            navigate(active ? active.dataset.page : "records");
            enhanceSelects();
        }

        const notice = document.querySelector(".notice");

        if (notice) {
            notice.textContent =
                "DEMO · 包含4条预置演示记录及业务侧新增模拟记录。" +
                "新增记录仅执行基础检查，不代表真实AI审核。";
        }

        const originalOpen = openReview;

        openReview = function (runId) {
            originalOpen(runId);

            const record = REVIEWS.find(r => r.run_id === runId);

            if (!record ||
                record.record_source !== "BUSINESS_FRONTEND") return;

            const section = document.createElement("section");
            section.className = "card";

            const title = document.createElement("h2");
            title.textContent = "业务侧模拟审核信息";

            const detail = document.createElement("p");
            detail.textContent =
                "来源：业务工作台；基础检查：" +
                record.basic_check_result +
                "；13条正式规则均未执行。";

            section.append(title, detail);

            if (record.run_error) {
                const error = document.createElement("p");
                error.textContent = record.run_error;
                section.append(error);
            }

            record.business_suggestions.forEach(message => {
                const p = document.createElement("p");
                p.textContent = message;
                section.append(p);
            });

            document.getElementById("drawerBody").prepend(section);

            const body = document.querySelector(
                "#drawerBody .table-wrap tbody"
            );

            if (body && !record.rule_results.length) {
                RULES.forEach(rule => {
                    const tr = document.createElement("tr");

                    [rule.id + " · " + rule.name,
                     "未执行", "—", "—", "—"]
                        .forEach(value => {
                            const td = document.createElement("td");
                            td.textContent = value;
                            tr.append(td);
                        });

                    body.append(tr);
                });
            }
        };

        refresh();

        window.addEventListener("storage", event => {
            if (event.key === KEY) refresh();
        });

        window.addEventListener("pageshow", event => {
            if (event.persisted) refresh();
        });
    }

    document.addEventListener("DOMContentLoaded", () => {
        try {
            if (document.getElementById("projectForm")) {
                installBusiness();
            } else if (
                document.getElementById("pageContent") &&
                !document.getElementById("platformExecutionMode")
            ) {
                installPlatform();
            }

            enhanceSelects();

            new MutationObserver(() => {
                enhanceSelects();
            }).observe(document.body, {
                childList: true,
                subtree: true
            });

            console.info("Day 8 frontend V0.4.0 已加载");
        } catch (error) {
            console.error(error);
            PMFeedback.toast("页面初始化失败，请刷新重试", "error");
        }
    });
})();


/* DAY9_UI_FINAL */

(function () {
    "use strict";

    let popup = null;
    let activeTrigger = null;
    let sequence = 0;

    function make(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined) el.textContent = text;
        return el;
    }

    function closePopup(restoreFocus = false) {
        const previous = activeTrigger;

        if (popup) popup.remove();

        if (previous) {
            previous.setAttribute("aria-expanded", "false");
            previous.removeAttribute("aria-controls");
        }

        popup = null;
        activeTrigger = null;

        if (restoreFocus && previous) previous.focus();
    }

    function positionPopup() {
        if (!popup || !activeTrigger) return;

        if (!activeTrigger.isConnected) {
            closePopup();
            return;
        }

        const rect = activeTrigger.getBoundingClientRect();

        if (!popup.classList.contains("d9-calendar")) {
            popup.style.width = rect.width + "px";
        }

        const width = popup.offsetWidth;
        const height = popup.offsetHeight;

        let left = Math.min(
            rect.left,
            window.innerWidth - width - 12
        );

        let top = rect.bottom + 6;

        if (
            top + height > window.innerHeight - 12 &&
            rect.top > height + 12
        ) {
            top = rect.top - height - 6;
        }

        popup.style.left = Math.max(12, left) + "px";

        popup.style.top = Math.max(
            12,
            Math.min(top, window.innerHeight - height - 12)
        ) + "px";
    }

    function openPopup(trigger, content) {
        closePopup();

        popup = content;
        activeTrigger = trigger;

        popup.id = "d9-popup-" + (++sequence);

        trigger.setAttribute("aria-expanded", "true");
        trigger.setAttribute("aria-controls", popup.id);

        // 支持平台dialog内部的下拉组件。
        const dialog = trigger.closest("dialog");

        (dialog || document.body).append(popup);

        positionPopup();
    }

    function makeTrigger() {
        const button = make("button", "d9-trigger");
        button.type = "button";
        button.setAttribute("aria-expanded", "false");

        const title = make("span");
        const arrow = make("span", "d9-arrow");

        arrow.setAttribute("aria-hidden", "true");

        button.append(title, arrow);

        return {button, title};
    }

    function dispatchValue(input, value) {
        input.value = value;

        input.dispatchEvent(
            new Event("input", {bubbles: true})
        );

        input.dispatchEvent(
            new Event("change", {bubbles: true})
        );
    }

    // ------------------------------------
    // 下拉选择组件
    // ------------------------------------

    function enhanceSelect(select) {

        if (select.dataset.d9Ready) return;

        if (select.multiple || select.size > 1) return;

        select.dataset.d9Ready = "1";

        const wrapper = make("div", "d9-select");

        select.before(wrapper);
        wrapper.append(select);

        const {button, title} = makeTrigger();

        button.setAttribute("aria-haspopup", "listbox");

        const label = select.labels && select.labels[0];

        if (label) {
            button.setAttribute(
                "aria-label", label.textContent.trim()
            );
        }

        wrapper.append(button);

        select.classList.add("d9-native");

        function sync() {
            const option =
                select.options[select.selectedIndex];

            const text = option
                ? option.textContent : "请选择";

            if (title.textContent !== text) {
                title.textContent = text;
            }

            button.disabled = select.disabled;

            title.style.color = select.value
                ? "#24334a" : "#738096";
        }

        function show() {
            if (select.disabled) return;

            if (activeTrigger === button) {
                closePopup(true);
                return;
            }

            const menu = make("div", "d9-popup");

            menu.setAttribute("role", "listbox");

            const options = Array.from(select.options);

            // 空值仅作为未选择提示，不重复显示。
            const visible = options.filter(
                option => option.value !== ""
            );

            visible.forEach(option => {
                const item = make("button", "d9-option");

                item.type = "button";
                item.setAttribute("role", "option");

                item.disabled = option.disabled;

                const selected =
                    option.value === select.value;

                item.setAttribute(
                    "aria-selected", String(selected)
                );

                item.append(
                    make("span", "", option.textContent)
                );

                if (selected) {
                    item.append(make("span", "", "✓"));
                }

                item.addEventListener("click", () => {
                    dispatchValue(select, option.value);
                    sync();
                    closePopup(true);
                });

                menu.append(item);
            });

            // 保留清空能力，供必填缺失测试使用。
            if (
                select.value &&
                options.some(o => o.value === "")
            ) {
                const clear = make(
                    "button", "d9-option", "清除选择"
                );

                clear.type = "button";

                clear.addEventListener("click", () => {
                    dispatchValue(select, "");
                    sync();
                    closePopup(true);
                });

                menu.append(clear);
            }

            openPopup(button, menu);

            const first =
                menu.querySelector(
                    '[aria-selected="true"]:not(:disabled)'
                ) ||
                menu.querySelector("button:not(:disabled)");

            if (first) first.focus();

            menu.addEventListener("keydown", event => {

                const items = Array.from(
                    menu.querySelectorAll(
                        "button:not(:disabled)"
                    )
                );

                const index = items.indexOf(
                    document.activeElement
                );

                if (
                    event.key === "ArrowDown" ||
                    event.key === "ArrowUp"
                ) {
                    event.preventDefault();

                    const delta =
                        event.key === "ArrowDown" ? 1 : -1;

                    const next =
                        (index + delta + items.length) %
                        items.length;

                    if (items[next]) items[next].focus();
                }
            });
        }

        button.addEventListener("click", show);

        button.addEventListener("keydown", event => {
            if (event.key === "ArrowDown") {
                event.preventDefault();
                show();
            }
        });

        select.addEventListener("input", sync);
        select.addEventListener("change", sync);

        select._d9Sync = sync;

        sync();
    }

    // ------------------------------------
    // 日期组件
    // ------------------------------------

    function formatDate(year, month, day) {
        return String(year).padStart(4, "0") + "-" +
            String(month + 1).padStart(2, "0") + "-" +
            String(day).padStart(2, "0");
    }

    function localToday() {
        const d = new Date();

        return formatDate(
            d.getFullYear(),
            d.getMonth(),
            d.getDate()
        );
    }

    function enhanceDate(input) {

        if (input.dataset.d9Ready) return;

        input.dataset.d9Ready = "1";

        const wrapper = make("div", "d9-select");

        input.before(wrapper);
        wrapper.append(input);

        const {button, title} = makeTrigger();

        button.setAttribute("aria-haspopup", "dialog");

        button.setAttribute(
            "aria-label",
            input.id === "start_date"
                ? "选择项目开始日期"
                : "选择项目结束日期"
        );

        wrapper.append(button);

        input.classList.add("d9-native");

        function sync() {
            const text = input.value ||
                (input.id === "start_date"
                    ? "请选择开始日期"
                    : "请选择结束日期");

            if (title.textContent !== text) {
                title.textContent = text;
            }

            button.disabled = input.disabled;

            title.style.color = input.value
                ? "#24334a" : "#738096";
        }

        function show() {

            if (input.disabled) return;

            if (activeTrigger === button) {
                closePopup(true);
                return;
            }

            const base = input.value || localToday();

            const parts = base.split("-").map(Number);

            let year = parts[0];
            let month = parts[1] - 1;

            const panel = make(
                "div", "d9-popup d9-calendar"
            );

            panel.setAttribute("role", "dialog");

            panel.setAttribute(
                "aria-label", "项目日期选择器"
            );

            function choose(value) {
                dispatchValue(input, value);
                sync();
                closePopup(true);
            }

            function render() {

                panel.replaceChildren();

                const header = make("div", "d9-cal-head");

                const prev = make(
                    "button", "d9-cal-nav", "‹"
                );

                const next = make(
                    "button", "d9-cal-nav", "›"
                );

                prev.type = next.type = "button";

                prev.setAttribute("aria-label", "上个月");
                next.setAttribute("aria-label", "下个月");

                const heading = make(
                    "span", "",
                    year + "年" + (month + 1) + "月"
                );

                function move(delta) {
                    const d = new Date(
                        year, month + delta, 1
                    );

                    year = d.getFullYear();
                    month = d.getMonth();

                    render();
                    positionPopup();
                }

                prev.onclick = () => move(-1);
                next.onclick = () => move(1);

                header.append(prev, heading, next);

                panel.append(header);

                const grid = make("div", "d9-cal-grid");

                ["日","一","二","三","四","五","六"]
                    .forEach(day => {
                        grid.append(
                            make("div", "d9-weekday", day)
                        );
                    });

                const first =
                    new Date(year, month, 1).getDay();

                const total =
                    new Date(year, month + 1, 0).getDate();

                for (let i = 0; i < first; i++) {
                    grid.append(make("span"));
                }

                const start =
                    document.getElementById("start_date")
                        ?.value;

                const end =
                    document.getElementById("end_date")
                        ?.value;

                for (let day = 1; day <= total; day++) {

                    const value = formatDate(
                        year, month, day
                    );

                    const cell = make(
                        "button", "d9-cal-day", day
                    );

                    cell.type = "button";

                    cell.setAttribute(
                        "aria-label", value
                    );

                    if (
                        start && end &&
                        value >= start && value <= end
                    ) {
                        cell.classList.add("in-range");
                    }

                    if (value === start || value === end) {
                        cell.classList.add("selected");
                    }

                    cell.onclick = () => choose(value);

                    grid.append(cell);
                }

                panel.append(grid);

                const footer = make(
                    "div", "d9-cal-footer"
                );

                const clear = make(
                    "button", "d9-cal-action", "清除"
                );

                const today = make(
                    "button", "d9-cal-action", "今天"
                );

                clear.type = today.type = "button";

                clear.onclick = () => choose("");
                today.onclick = () => choose(localToday());

                footer.append(clear, today);
                panel.append(footer);
            }

            render();
            openPopup(button, panel);

            panel.querySelector("button")?.focus();
        }

        button.addEventListener("click", show);

        input.addEventListener("input", sync);
        input.addEventListener("change", sync);

        input._d9Sync = sync;

        sync();
    }

    // ------------------------------------
    // 金额及数字字段保护
    // ------------------------------------

    document.addEventListener("wheel", event => {

        const input = event.target;

        if (
            input instanceof HTMLInputElement &&
            input.type === "number" &&
            document.activeElement === input
        ) {
            // 取消焦点，保留正常页面滚动。
            input.blur();
        }

    }, {capture: true, passive: true});

    document.addEventListener("keydown", event => {

        const input = event.target;

        if (
            input instanceof HTMLInputElement &&
            input.type === "number" &&
            ["ArrowUp", "ArrowDown"].includes(event.key)
        ) {
            event.preventDefault();
        }

        if (event.key === "Escape" && popup) {
            event.preventDefault();
            closePopup(true);
        }
    }, true);

    document.addEventListener("pointerdown", event => {
        if (
            popup &&
            !popup.contains(event.target) &&
            !activeTrigger?.contains(event.target)
        ) {
            closePopup();
        }
    });

    window.addEventListener("resize", () => closePopup());

    window.addEventListener("scroll", event => {
        if (popup && !popup.contains(event.target)) {
            closePopup();
        }
    }, true);

    // ------------------------------------
    // 平台统计文案
    // ------------------------------------

    function updateMetricLabels() {

        const mode = document.getElementById(
            "platformExecutionMode"
        );

        const metrics = document.getElementById("metrics");

        if (!mode || !metrics) return;

        const walker = document.createTreeWalker(
            metrics, NodeFilter.SHOW_TEXT
        );

        let node;

        while ((node = walker.nextNode())) {

            if (
                /模拟审核记录总数|真实审核记录总数/
                    .test(node.nodeValue)
            ) {
                const text = mode.value === "DEMO"
                    ? "模拟审核记录总数"
                    : "模拟审核记录总数";

                if (node.nodeValue.trim() !== text) {
                    node.nodeValue = text;
                }
            }
        }
    }

    function refreshComponents() {

        document.querySelectorAll("select")
            .forEach(enhanceSelect);

        document.querySelectorAll(
            "#start_date, #end_date"
        ).forEach(enhanceDate);

        document.querySelectorAll(
            "select, #start_date, #end_date"
        ).forEach(input => {
            if (input._d9Sync) input._d9Sync();
        });

        updateMetricLabels();
    }

    document.addEventListener("DOMContentLoaded", () => {

        refreshComponents();

        let refreshScheduled = false;

        const observer = new MutationObserver(() => {
            if (refreshScheduled) return;

            refreshScheduled = true;

            requestAnimationFrame(() => {
                observer.disconnect();

                try {
                    refreshComponents();
                } finally {
                    observer.observe(document.body, {
                        childList: true,
                        subtree: true,
                        attributes: true,
                        attributeFilter: ["disabled", "hidden"]
                    });

                    refreshScheduled = false;
                }
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["disabled", "hidden"]
        });

        document.addEventListener(
            "change", refreshComponents
        );

        document.addEventListener("click", () => {
            requestAnimationFrame(refreshComponents);
        });

        document.addEventListener("reset", () => {
            requestAnimationFrame(refreshComponents);
        });
    });

})();
