(() => {
    "use strict";

    const formatter = new Intl.DateTimeFormat(
        "sv-SE",
        {
            timeZone: "Asia/Shanghai",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23"
        }
    );

    function formatTime(value) {

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return value;
        }

        return formatter.format(date);
    }

    window.formatBeijingTime = formatTime;

    function updateTimeText() {

        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT
        );

        const nodes = [];

        while (walker.nextNode()) {
            nodes.push(walker.currentNode);
        }

        const pattern =
            /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})\b/g;

        for (const node of nodes) {

            const parent = node.parentElement;

            if (!parent || parent.closest(
                "script,style,pre,code,textarea,input"
            )) continue;

            const before = node.nodeValue;

            const after = before.replace(
                pattern,
                value => formatTime(value)
            );

            if (before !== after) {
                node.nodeValue = after;
            }
        }
    }

    function updatePeriodLabels() {

        const fields = [
            ["start_date", "项目开始时间",
             "请选择开始日期"],
            ["end_date", "项目结束时间",
             "请选择结束日期"]
        ];

        for (const [id, title, placeholder] of fields) {

            const input = document.getElementById(id);

            if (!input) continue;

            const labelId = "d10_label_" + id;

            if (!document.getElementById(labelId)) {

                const label =
                    document.createElement("label");

                label.id = labelId;
                label.htmlFor = id;
                label.className = "d10-period-label";
                label.textContent = title;

                input.before(label);
            }

            input.setAttribute("aria-label", title);

            input.setAttribute(
                "placeholder",
                placeholder
            );

            const wrapper = input.parentElement;

            if (!wrapper) continue;

            const buttons = wrapper.querySelectorAll(
                "button"
            );

            if (!input.value && buttons.length === 1) {

                const button = buttons[0];

                const text = button.textContent.trim();

                if (
                    text === "请选择日期"
                    || text === "选择日期"
                ) {
                    button.textContent = placeholder;
                }
            }
        }
    }

    function install() {

        let scheduled = false;

        const config = {
            childList: true,
            subtree: true,
            characterData: true
        };

        const observer = new MutationObserver(() => {

            if (scheduled) return;

            scheduled = true;

            requestAnimationFrame(() => {

                observer.disconnect();

                try {
                    updatePeriodLabels();
                    updateTimeText();
                } finally {

                    scheduled = false;

                    observer.observe(
                        document.body,
                        config
                    );
                }
            });
        });

        updatePeriodLabels();
        updateTimeText();

        observer.observe(
            document.body,
            config
        );
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            install
        );
    } else {
        install();
    }

})();
