(() => {
    "use strict";

    function markCommonComponents() {

        const mode = document.getElementById(
            "platformExecutionMode"
        );

        if (mode) {
            let parent = mode.parentElement;

            while (
                parent &&
                parent !== document.body
            ) {
                if (
                    parent.textContent.includes("数据模式") &&
                    parent.textContent.includes("刷新数据") &&
                    !parent.contains(
                        document.getElementById("pageContent")
                    )
                ) {
                    parent.classList.add("d11-review-mode");
                    break;
                }

                parent = parent.parentElement;
            }
        }

        const elements = document.querySelectorAll(
            "div, p, section, aside"
        );

        elements.forEach(el => {

            if (el.children.length > 2) return;

            if (
                el.closest("#pageContent") ||
                el.closest("#bcWorkspace")
            ) return;

            const text = el.textContent.trim();

            if (
                text.length < 250 &&
                text.startsWith("开发验证版本") &&
                text.includes("业务审核")
            ) {
                el.classList.add("d11-version-notice");
            }

            if (
                text.length < 180 &&
                /^(DEMO|MOCK)\s*[·・]/.test(text) &&
                text.includes("审核记录") &&
                text.includes("更新时间")
            ) {
                el.classList.add("d11-review-message");
            }
        });
    }

    function updatePageMode() {

        const title = document.getElementById(
            "pageTitle"
        )?.textContent.trim() || "";

        const showReviewMode = [
            "审核概览",
            "审核记录"
        ].includes(title);

        document.body.classList.toggle(
            "d11-hide-review-mode",
            !showReviewMode
        );
    }

    function updateBadCaseLayout() {

        const workspace = document.getElementById(
            "bcWorkspace"
        );

        if (!workspace) return;

        const heading = workspace.querySelector(
            ".bc-heading"
        );

        const importButton = document.getElementById(
            "bcImport"
        );

        if (
            heading &&
            importButton &&
            !document.getElementById("bcRefreshList")
        ) {
            const actions = document.createElement("div");

            actions.className = "bc-heading-actions";

            const refresh = document.createElement("button");

            refresh.id = "bcRefreshList";
            refresh.textContent = "刷新数据";

            refresh.onclick = () => {
                document.getElementById("bcSearch")?.click();
            };

            actions.appendChild(refresh);
            actions.appendChild(importButton);

            heading.appendChild(actions);
        }

        const message = document.getElementById(
            "bcMessage"
        );

        if (message) {
            const text = message.textContent.trim();

            message.classList.toggle(
                "d11-load-success",
                /^已加载\s*\d+\s*条问题$/.test(text) &&
                !message.classList.contains("bc-error")
            );
        }
    }

    let scheduled = false;

    const observer = new MutationObserver(() => {

        if (scheduled) return;

        scheduled = true;

        requestAnimationFrame(() => {

            scheduled = false;

            observer.disconnect();

            refreshLayout();

            observe();
        });
    });

    function refreshLayout() {
        markCommonComponents();
        updatePageMode();
        updateBadCaseLayout();
    }

    function observe() {
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true
        });
    }

    function install() {
        refreshLayout();
        observe();

        console.log("Day 11 UI-014 已加载");
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            install,
            {once: true}
        );
    } else {
        install();
    }

})();
