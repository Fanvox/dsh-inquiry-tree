window.__ModuleLoader__.load({
  id: "dsh-inquiry-tree",
  factory(require) {
    const React = require("react");
    const h = React.createElement;
    const { useEffect, useMemo, useRef, useState } = React;

    const NS = "inquiryTree";
    const API_ROOT = "/api/inquiry-tree";
    const TAB_ID = "dsh-inquiry-tree";
    const TAB_KIND = "inquiry-tree";
    const MAX_QUESTION = 300;
    const MAX_CUSTOM = 160;
    const MAX_CUSTOM_INPUTS = 4;
    const MAX_FOLLOWUPS = 6;
    const MARKER = /⟦([^⟦⟧\r\n]{1,48})⟧/g;
    const KATEX_BASE = "/api/inquiry-tree-assets/katex/dist";
    const HIGHLIGHT_BASE = "/api/inquiry-tree-assets/highlight";

    let katexLoadPromise = null;
    function loadKatex() {
      const existing = globalThis.katex;
      if (existing && typeof existing.renderToString === "function") {
        return Promise.resolve(existing);
      }
      if (katexLoadPromise) return katexLoadPromise;
      const attempt = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = `${KATEX_BASE}/katex.min.js`;
        script.async = true;
        script.dataset.inquiryKatexScript = "true";
        script.onload = () => {
          const katex = globalThis.katex;
          if (katex && typeof katex.renderToString === "function") resolve(katex);
          else reject(new Error("KaTeX loaded but renderToString is unavailable"));
        };
        script.onerror = () => {
          script.remove();
          reject(new Error("KaTeX script could not be loaded"));
        };
        document.head.appendChild(script);
      });
      katexLoadPromise = attempt.catch((error) => {
        console.warn("[inquiry-tree] KaTeX could not be loaded; formulas stay as text.", error);
        katexLoadPromise = null;
        return null;
      });
      return katexLoadPromise;
    }

    let highlightLoadPromise = null;
    function loadHighlight() {
      const existing = globalThis.hljs;
      if (existing && typeof existing.highlight === "function") {
        return Promise.resolve(existing);
      }
      if (highlightLoadPromise) return highlightLoadPromise;
      const attempt = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = `${HIGHLIGHT_BASE}/highlight.min.js`;
        script.async = true;
        script.dataset.inquiryHighlightScript = "true";
        script.onload = () => {
          const hljs = globalThis.hljs;
          if (hljs && typeof hljs.highlight === "function") resolve(hljs);
          else reject(new Error("Highlight.js loaded but highlight is unavailable"));
        };
        script.onerror = () => {
          script.remove();
          reject(new Error("Highlight.js script could not be loaded"));
        };
        document.head.appendChild(script);
      });
      highlightLoadPromise = attempt.catch((error) => {
        console.warn("[inquiry-tree] Highlight.js could not be loaded; code blocks stay plain.", error);
        highlightLoadPromise = null;
        return null;
      });
      return highlightLoadPromise;
    }

    const zh = {
      launcher: "追问树",
      launcherHint: "在右侧边栏中打开追问树，可以拖动调宽或折叠",
      guideDescription: "沿着回答里的关键术语继续追问，把走过的路留成一棵树",
      title: "追问树",
      subtitle: "沿着关键术语，把追问长成一棵树",
      close: "关闭追问树",
      newQuestion: "新建追问树",
      newQuestionHint: "换一个问题，另起一棵新树；已有的树会保留",
      draftNewPlaceholder: "正在新建追问树…",
      historyLabel: "切换追问树",
      loadingState: "正在读取追问树…",
      loadErrorTitle: "没能读到追问树",
      retry: "重试",
      emptyTitle: "从一个问题开始",
      emptyBody:
        "把此刻最想弄明白的事写下来。回答里会出现可点击的关键术语——点开它，选一个或多个想追问的方向，整段思路会留在一张能回看的地图上。",
      inputLabel: "你现在最想弄明白什么？",
      inputPlaceholder: "例如：我是一个小白，请告诉我黑洞是什么。",
      start: "开始追问",
      starting: "正在种下第一棵树…",
      startingHint: "正在组织回答，并标出值得继续追问的术语。通常需要十几秒；按 Esc 可取消。",
      suggestLabel: "或者试试",
      suggest1: "黑洞是什么？",
      suggest2: "为什么天空是蓝色的？",
      suggest3: "malloc 和 free 有什么区别？",
      backToTree: "返回当前的树",
      rootBadge: "根问题",
      followupLabel: "追问",
      rootContext: "根问题",
      followupContext: "追问",
      sideEyebrow: "探索轨迹",
      sideSub: "点击节点回看，枝干会记得你的来路。",
      nodeUnit: "个节点",
      nodesUnit: "个节点",
      crumbsLabel: "追问的来路",
      answerLabel: "回答",
      termHint: "点击回答中高亮的术语，继续追问。",
      noTermsHint: "这段回答里暂时没有可以继续追问的术语。",
      branchesHere: "从这里长出的追问",
      composerEyebrow: "沿着这个术语继续",
      composerTitleBefore: "想追问「",
      composerTitleAfter: "」的哪一面？",
      closeComposer: "收起追问选项",
      composerSub: "可多选，AI 会把它们合成一次追问。",
      optionsLoading: "正在想哪些追问值得问… 按 Esc 可取消",
      otherLabel: "其他",
      otherPlaceholder: "或用你自己的话写下想问的…",
      otherPlaceholderMore: "再写一个想问的…",
      addOther: "增加其他提问",
      addOtherHint: "再添加一个自己想问的问题（最多 4 个）",
      removeOther: "移除这个其他提问",
      followupLimit: "一次最多合并 6 个追问。请减少勾选或删除一些自定义问题。",
      askSelected: "追问所选",
      expanding: "正在生成新回答…",
      expandingHint: "正在组织新回答，并找出下一组关键术语。按 Esc 可取消。",
      cancel: "取消",
      selectedUnit: "项已选",
      optionsEmptyError: "没想出合适的追问。可以重试，或者自己写一个。",
      errNetwork: "连接不到 DSH，请确认应用还在运行。",
      errGeneric: "这一步没有完成，请再试一次。",
      errResponse: "服务器的回应无法读取，请再试一次。",
      errBusy: "上一轮生成还没结束，请稍等几秒再试。",
      errTreeNotFound: "没有找到这棵追问树，它可能已被移除。",
      errNodeNotFound: "没有找到这个回答节点。",
      errStaleOptions: "这些追问选项已经失效，请重新点开术语再选择。",
      errTermMissing: "这个术语不在当前回答里，请重新选择。",
      errInvalidQuestion: "请写下你想问的问题。",
      errQuestionTooLong: "问题有点长，请控制在 300 个字以内。",
      errCustomInvalid: "自定义追问格式不正确。",
      errCustomTooLong: "自定义追问请控制在 160 个字以内。",
      errInvalidSelection: "追问选项格式不正确。",
      errSelectionTooLong: "有一条追问选项太长了，请重新选择或改用自己的问题。",
      errEmptySelection: "请选择至少一个追问，或者写下你自己的问题。",
      errTooManySelections: "一次最多追问 6 个问题。",
      errTooManyCustom: "一次最多添加 4 个自定义追问。",
      errNoDefaultModel: "还没有可用的默认模型。请先在 DSH 的模型设置里选择一个模型。",
      errModelBusy: "模型服务正忙，请稍后重试。",
      errModelQuota: "模型额度不足，请检查 DSH 的账户或模型设置。",
      errModelAuth: "默认模型还没有完成认证，请检查 DSH 的模型设置。",
      errNoTerms: "模型这次没有按约定标出可追问的术语，请重试。",
      errNoOptions: "这次没有生成合适的追问选项，请重试。",
      errAborted: "生成超时或已取消，请再试一次。",
      errEmptyResponse: "模型没有返回内容，请重试。",
      errModelCall: "模型调用失败，请检查默认模型设置或稍后重试。",
      errInternal: "追问树处理失败了，请稍后重试。",
      errOwner: "只有当前 DSH 的所有者可以使用追问树。",
      errMethod: "不支持这个请求方法。",
      errBodyTooLarge: "请求内容太大了。",
      errInvalidRequest: "请求格式不正确。",
      themeButton: "颜色主题",
      themeEyebrow: "外观",
      themeTitle: "选择颜色主题",
      themeSub: "只改变追问树与入口的配色，以及追问树的明暗；不会改动 DSH 的其他区域。",
      themeSaved: "颜色、明暗和代码高亮选择保存在这台设备上。",
      closeThemes: "关闭颜色主题",
      themeClassic: "经典",
      themeOcean: "海洋",
      themeTeal: "青碧",
      themeForest: "森林",
      themeAmber: "琥珀",
      themeRose: "玫瑰",
      themeViolet: "紫罗兰",
      appearanceLabel: "明暗模式",
      modeAuto: "跟随 DSH",
      modeLight: "浅色",
      modeDark: "深色",
      codeHighlightLabel: "代码块语法高亮",
      codeHighlightHint: "只给带语言标记的代码块按语言着色；关闭后代码仍会正常显示，只是不着色。",
      on: "开",
      off: "关",
      codeLabel: "代码",
      organizeButton: "整理与归档",
      organizeTitle: "整理与归档",
      organizeSub: "把暂时不看的内容收起来，或者删除不再需要的树和分支。归档可以恢复；删除无法撤销。",
      currentTreeLabel: "当前这棵树",
      archiveTree: "归档这棵树",
      deleteTree: "删除这棵树…",
      archivedTitle: "已归档",
      archivedTreesLabel: "已归档的树",
      archivedBranchesLabel: "这棵树里已归档的分支",
      archivedEmpty: "还没有归档的树或分支。",
      archiveNote: "归档只是从探索轨迹里收起，数据仍在本机；删除会永久移除。主对话不会受影响。",
      restore: "恢复",
      deleteAction: "删除…",
      manageBranch: "管理分支",
      branchManageTitle: "管理这一支",
      branchManageSub: "归档后会从探索轨迹和回答下的分支列表里收起，可随时恢复。删除会永久移除这一支及其所有子分支。",
      archiveBranch: "归档这一支",
      deleteBranch: "删除这一支…",
      deleteBranchTitle: "删除这一支？",
      deleteTreeTitle: "删除这棵树？",
      deleteBranchBody: "将永久删除这一支及其所有子分支，无法恢复。主对话不受影响。",
      deleteTreeBody: "将永久删除整棵树以及其中的所有分支，无法恢复。主对话不受影响。",
      deleteBranchConfirm: "永久删除这一支",
      deleteTreeConfirm: "永久删除整棵树",
      closeDialog: "关闭",
      working: "处理中…",
      errNodeArchived: "这个回答已经归档，请先恢复后再继续。",
      errRootProtected: "根问题不能单独归档或删除，请使用整棵树的整理操作。",
      termAriaBefore: "追问术语：",
      dialogAria: "追问树",
    };

    const en = {
      launcher: "Inquiry tree",
      launcherHint: "Open the inquiry tree in the right sidebar, where it can be resized or collapsed",
      guideDescription: "Follow key terms in an answer and keep the path as a tree",
      title: "Inquiry tree",
      subtitle: "Follow key terms and grow your questions into a tree",
      close: "Close inquiry tree",
      newQuestion: "New tree",
      newQuestionHint: "Start a new tree from another question; your saved trees stay",
      draftNewPlaceholder: "Starting a new tree…",
      historyLabel: "Switch inquiry tree",
      loadingState: "Loading inquiry trees…",
      loadErrorTitle: "Could not load inquiry trees",
      retry: "Try again",
      emptyTitle: "Start with one question",
      emptyBody:
        "Write down what you most want to understand right now. Clickable terms appear in the answer — open one, choose one or more follow-ups, and the whole thread stays on a map you can revisit.",
      inputLabel: "What would you like to understand?",
      inputPlaceholder: "For example: I'm new to this — what is a black hole?",
      start: "Start exploring",
      starting: "Planting the first tree…",
      startingHint: "Writing an answer and highlighting the terms worth following. This usually takes a few seconds. Press Esc to cancel.",
      suggestLabel: "Or try one",
      suggest1: "What is a black hole?",
      suggest2: "Why is the sky blue?",
      suggest3: "What is the difference between malloc and free?",
      backToTree: "Back to the current tree",
      rootBadge: "Root",
      followupLabel: "Follow-up",
      rootContext: "Root question",
      followupContext: "Follow-up",
      sideEyebrow: "Exploration map",
      sideSub: "Choose a node to revisit. Every branch remembers how you got there.",
      nodeUnit: "node",
      nodesUnit: "nodes",
      crumbsLabel: "Path of questions",
      answerLabel: "Answer",
      termHint: "Click a highlighted term in the answer to keep exploring.",
      noTermsHint: "This answer has no highlighted terms to follow yet.",
      branchesHere: "Follow-ups from this answer",
      composerEyebrow: "Follow this term",
      composerTitleBefore: "What would you like to explore about “",
      composerTitleAfter: "”?",
      closeComposer: "Close follow-up choices",
      composerSub: "Pick one or more; they become one follow-up.",
      optionsLoading: "Finding worthwhile follow-ups… Press Esc to cancel",
      otherLabel: "Something else",
      otherPlaceholder: "Or ask it in your own words…",
      otherPlaceholderMore: "Add another question…",
      addOther: "Add another question",
      addOtherHint: "Add another question of your own (up to 4)",
      removeOther: "Remove this custom question",
      followupLimit: "You can combine up to 6 follow-up questions at once. Deselect one or remove a custom question.",
      askSelected: "Ask follow-up",
      expanding: "Growing the next branch…",
      expandingHint: "Writing the answer and finding the next set of terms. Press Esc to cancel.",
      cancel: "Cancel",
      selectedUnit: "selected",
      optionsEmptyError: "No suggestions came back. Try again or write your own.",
      errNetwork: "Could not reach DSH. Check that the app is still running.",
      errGeneric: "That step did not finish. Please try again.",
      errResponse: "The server response could not be read. Please try again.",
      errBusy: "The previous generation is still running. Please try again in a moment.",
      errTreeNotFound: "That inquiry tree could not be found. It may have been removed.",
      errNodeNotFound: "That answer node could not be found.",
      errStaleOptions: "Those follow-up options are no longer valid. Reopen the term and choose again.",
      errTermMissing: "That term is no longer in this answer. Please choose another highlighted term.",
      errInvalidQuestion: "Write a question first.",
      errQuestionTooLong: "That question is a little long. Please keep it within 300 characters.",
      errCustomInvalid: "That custom question is not valid.",
      errCustomTooLong: "Please keep each custom question within 160 characters.",
      errInvalidSelection: "Those follow-up options are not valid.",
      errSelectionTooLong: "One follow-up is too long. Choose again or write your own question.",
      errEmptySelection: "Choose at least one follow-up or write your own question.",
      errTooManySelections: "You can combine up to 6 follow-up questions at once.",
      errTooManyCustom: "You can add up to 4 custom questions.",
      errNoDefaultModel: "No default model is available. Choose one in DSH's model settings first.",
      errModelBusy: "The model service is busy. Please try again shortly.",
      errModelQuota: "The model quota is exhausted. Check your DSH account or model settings.",
      errModelAuth: "The default model is not authenticated yet. Check DSH's model settings.",
      errNoTerms: "The model did not mark follow-up terms this time. Please try again.",
      errNoOptions: "No suitable follow-up suggestions came back this time. Please try again.",
      errAborted: "Generation timed out or was cancelled. Please try again.",
      errEmptyResponse: "The model returned no content. Please try again.",
      errModelCall: "The model call failed. Check the default model settings or try again later.",
      errInternal: "The inquiry tree ran into a problem. Please try again shortly.",
      errOwner: "Only the owner of this DSH instance can use Inquiry Tree.",
      errMethod: "That request method is not supported.",
      errBodyTooLarge: "The request is too large.",
      errInvalidRequest: "The request could not be understood.",
      themeButton: "Color theme",
      themeEyebrow: "Appearance",
      themeTitle: "Choose a color theme",
      themeSub: "Changes the palette of Inquiry Tree and its launchers, plus this panel's light/dark mode. The rest of DSH stays unchanged.",
      themeSaved: "Color, light/dark, and code-highlight choices are saved on this device.",
      closeThemes: "Close color themes",
      themeClassic: "Classic",
      themeOcean: "Ocean",
      themeTeal: "Teal",
      themeForest: "Forest",
      themeAmber: "Amber",
      themeRose: "Rose",
      themeViolet: "Violet",
      appearanceLabel: "Light / dark",
      modeAuto: "Follow DSH",
      modeLight: "Light",
      modeDark: "Dark",
      codeHighlightLabel: "Code block syntax colors",
      codeHighlightHint: "Colors fenced code blocks that name a language. Turning it off still shows the code, just without colors.",
      on: "On",
      off: "Off",
      codeLabel: "Code",
      organizeButton: "Organize & archive",
      organizeTitle: "Organize & archive",
      organizeSub: "Put aside branches you are done with, or delete trees and branches you no longer need. Archiving is reversible; deleting is not.",
      currentTreeLabel: "Current tree",
      archiveTree: "Archive this tree",
      deleteTree: "Delete this tree…",
      archivedTitle: "Archived",
      archivedTreesLabel: "Archived trees",
      archivedBranchesLabel: "Archived branches in this tree",
      archivedEmpty: "No archived trees or branches yet.",
      archiveNote: "Archiving only hides an item from the exploration map; the data stays on this device. Deleting removes it permanently. The main conversation is never affected.",
      restore: "Restore",
      deleteAction: "Delete…",
      manageBranch: "Manage branch",
      branchManageTitle: "Manage this branch",
      branchManageSub: "Archiving hides this branch from the exploration map and the branch list below the answer, and can be undone. Deleting removes this branch and all of its descendants permanently.",
      archiveBranch: "Archive this branch",
      deleteBranch: "Delete this branch…",
      deleteBranchTitle: "Delete this branch?",
      deleteTreeTitle: "Delete this tree?",
      deleteBranchBody: "This permanently removes this branch and every branch beneath it. This cannot be undone. The main conversation is unaffected.",
      deleteTreeBody: "This permanently removes the whole tree and every branch in it. This cannot be undone. The main conversation is unaffected.",
      deleteBranchConfirm: "Delete branch permanently",
      deleteTreeConfirm: "Delete tree permanently",
      closeDialog: "Close",
      working: "Working…",
      errNodeArchived: "This answer is archived. Restore it before continuing.",
      errRootProtected: "The root question cannot be archived or deleted on its own. Organize the whole tree instead.",
      termAriaBefore: "Follow up on term: ",
      dialogAria: "Inquiry tree",
    };

    const DICTS = { zh, en };
    const ERROR_KEY_BY_CODE = {
      BUSY: "errBusy",
      TREE_NOT_FOUND: "errTreeNotFound",
      NODE_NOT_FOUND: "errNodeNotFound",
      STALE_OPTIONS: "errStaleOptions",
      TERM_NOT_IN_ANSWER: "errTermMissing",
      INVALID_QUESTION: "errInvalidQuestion",
      QUESTION_TOO_LONG: "errQuestionTooLong",
      INVALID_CUSTOM_QUESTION: "errCustomInvalid",
      CUSTOM_QUESTION_TOO_LONG: "errCustomTooLong",
      INVALID_SELECTION: "errInvalidSelection",
      SELECTION_TOO_LONG: "errSelectionTooLong",
      EMPTY_SELECTION: "errEmptySelection",
      TOO_MANY_SELECTIONS: "errTooManySelections",
      TOO_MANY_CUSTOM_QUESTIONS: "errTooManyCustom",
      NO_DEFAULT_MODEL: "errNoDefaultModel",
      NO_ADAPTER: "errNoDefaultModel",
      RATE_LIMIT: "errModelBusy",
      QUOTA: "errModelQuota",
      ACCOUNT_QUOTA: "errModelQuota",
      MISSING_CREDENTIAL: "errModelAuth",
      AUTH: "errModelAuth",
      NO_TERMS_GENERATED: "errNoTerms",
      NO_OPTIONS_GENERATED: "errNoOptions",
      ABORTED: "errAborted",
      EMPTY_RESPONSE: "errEmptyResponse",
      MODEL_CALL_FAILED: "errModelCall",
      MODEL_ERROR: "errModelCall",
      INTERNAL_ERROR: "errInternal",
      OWNER_ONLY: "errOwner",
      METHOD_NOT_ALLOWED: "errMethod",
      BODY_TOO_LARGE: "errBodyTooLarge",
      INVALID_JSON: "errInvalidRequest",
      NODE_ARCHIVED: "errNodeArchived",
      ROOT_NODE_PROTECTED: "errRootProtected",
    };

    const THEME_STORAGE_KEY = "inquiry-tree.color-theme";
    const THEME_MODE_STORAGE_KEY = "inquiry-tree.color-mode";
    const THEME_PRESETS = [
      { id: "classic", accent: null, swatchA: "#6b7280", swatchB: "#cbd5e1", labelKey: "themeClassic" },
      { id: "ocean", accent: "#3b82f6", swatchA: "#3b82f6", swatchB: "#bfdbfe", labelKey: "themeOcean" },
      { id: "teal", accent: "#0d9488", swatchA: "#0d9488", swatchB: "#99f6e4", labelKey: "themeTeal" },
      { id: "forest", accent: "#2e9e5b", swatchA: "#2e9e5b", swatchB: "#bbf7d0", labelKey: "themeForest" },
      { id: "amber", accent: "#c2810b", swatchA: "#c2810b", swatchB: "#fde68a", labelKey: "themeAmber" },
      { id: "rose", accent: "#d5527a", swatchA: "#d5527a", swatchB: "#fbcfe8", labelKey: "themeRose" },
      { id: "violet", accent: "#8b5cf6", swatchA: "#8b5cf6", swatchB: "#ddd6fe", labelKey: "themeViolet" },
    ];
    const THEME_MODE_OPTIONS = [
      { id: "auto", labelKey: "modeAuto" },
      { id: "light", labelKey: "modeLight" },
      { id: "dark", labelKey: "modeDark" },
    ];
    // DSH's built-in alias tokens, kept locally so a single Inquiry Tree
    // panel can switch its own light/dark appearance without changing DSH.
    const THEME_MODE_TOKENS = {
      light: {
        bgBase: "#ffffff",
        bgLayer1: "#ffffff",
        bgLayer2: "#ffffff",
        bgOverlay: "#e9ecf2",
        borderL1: "rgba(0, 0, 0, 0.04)",
        borderL2: "rgba(0, 0, 0, 0.1)",
        labelPrimary: "#0f1115",
        labelSecondary: "#61666b",
        stateError: "#ec1313",
        stateIdle: "#d4d4d4",
        brandPrimary: "#0f1115",
      },
      dark: {
        bgBase: "#151517",
        bgLayer1: "#232324",
        bgLayer2: "#2c2c2e",
        bgOverlay: "#61666b",
        borderL1: "rgba(255, 255, 255, 0.06)",
        borderL2: "rgba(255, 255, 255, 0.12)",
        labelPrimary: "#f5f7fa",
        labelSecondary: "#cfd3d6",
        stateError: "#f25a5a",
        stateIdle: "#545557",
        brandPrimary: "#f5f7fa",
      },
    };

    function readStoredThemeId() {
      try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (THEME_PRESETS.some((theme) => theme.id === stored)) return stored;
      } catch {
        // Private/storage-restricted contexts fall back to the default.
      }
      return "classic";
    }

    function readStoredModeId() {
      try {
        const stored = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);
        if (THEME_MODE_OPTIONS.some((mode) => mode.id === stored)) return stored;
      } catch {
        // Private/storage-restricted contexts follow DSH.
      }
      return "auto";
    }

    let selectedThemeId = readStoredThemeId();
    let selectedModeId = readStoredModeId();
    const CODE_HIGHLIGHT_STORAGE_KEY = "inquiry-tree.code-highlight";
    function readStoredCodeHighlight() {
      try {
        return window.localStorage.getItem(CODE_HIGHLIGHT_STORAGE_KEY) !== "off";
      } catch {
        return true;
      }
    }
    let codeHighlightEnabled = readStoredCodeHighlight();
    const themeListeners = new Set();
    function notifyThemeListeners() {
      for (const listener of [...themeListeners]) {
        try {
          listener();
        } catch {
          // A stale subscriber must not block switching appearance.
        }
      }
    }

    function chooseThemeId(nextId) {
      if (!THEME_PRESETS.some((theme) => theme.id === nextId) || nextId === selectedThemeId) {
        return;
      }
      selectedThemeId = nextId;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextId);
      } catch {
        // The live choice still applies for this session.
      }
      notifyThemeListeners();
    }

    function chooseModeId(nextId) {
      if (!THEME_MODE_OPTIONS.some((mode) => mode.id === nextId) || nextId === selectedModeId) {
        return;
      }
      selectedModeId = nextId;
      try {
        window.localStorage.setItem(THEME_MODE_STORAGE_KEY, nextId);
      } catch {
        // The live choice still applies for this session.
      }
      notifyThemeListeners();
    }

    function chooseCodeHighlight(enabled) {
      if (typeof enabled !== "boolean" || enabled === codeHighlightEnabled) return;
      codeHighlightEnabled = enabled;
      try {
        window.localStorage.setItem(CODE_HIGHLIGHT_STORAGE_KEY, enabled ? "on" : "off");
      } catch {
        // The live choice still applies for this session.
      }
      notifyThemeListeners();
    }

    function useInquiryTheme() {
      const [themeId, setThemeId] = useState(selectedThemeId);
      const [modeId, setModeId] = useState(selectedModeId);
      const [highlightEnabled, setHighlightEnabled] = useState(codeHighlightEnabled);
      useEffect(() => {
        const listener = () => {
          setThemeId(selectedThemeId);
          setModeId(selectedModeId);
          setHighlightEnabled(codeHighlightEnabled);
        };
        themeListeners.add(listener);
        listener();
        return () => themeListeners.delete(listener);
      }, []);
      return [
        THEME_PRESETS.find((theme) => theme.id === themeId) ?? THEME_PRESETS[0],
        chooseThemeId,
        modeId,
        chooseModeId,
        highlightEnabled,
        chooseCodeHighlight,
      ];
    }

    // Capture the base tokens on the outer wrapper, then let the inner panel
    // override only the aliases it uses. In "auto" the bases are DSH's own
    // tokens; a forced mode swaps in DSH's built-in light/dark alias values
    // only for this panel, so the rest of DSH does not change.
    function themeScopeStyle(theme, mode) {
      const forced = mode === "light" || mode === "dark" ? THEME_MODE_TOKENS[mode] : null;
      if (!theme?.accent && !forced) return undefined;
      return {
        ...(theme?.accent ? { "--inq-accent": theme.accent } : {}),
        "--inq-orig-bg-base": forced ? forced.bgBase : "var(--dsw-alias-bg-base)",
        "--inq-orig-bg-layer-1": forced ? forced.bgLayer1 : "var(--dsw-alias-bg-layer-1)",
        "--inq-orig-bg-layer-2": forced ? forced.bgLayer2 : "var(--dsw-alias-bg-layer-2)",
        "--inq-orig-bg-overlay": forced ? forced.bgOverlay : "var(--dsw-alias-bg-overlay)",
        "--inq-orig-border-l1": forced ? forced.borderL1 : "var(--dsw-alias-border-l1)",
        "--inq-orig-border-l2": forced ? forced.borderL2 : "var(--dsw-alias-border-l2)",
      };
    }

    function panelThemeStyle(theme, mode) {
      const forced = mode === "light" || mode === "dark" ? THEME_MODE_TOKENS[mode] : null;
      if (!theme?.accent && !forced) return undefined;
      const style = {};
      if (forced) {
        style.colorScheme = mode;
        style["--dsw-alias-label-primary"] = forced.labelPrimary;
        style["--dsw-alias-label-secondary"] = forced.labelSecondary;
        style["--dsw-alias-state-error-primary"] = forced.stateError;
        style["--dsw-alias-state-idle-primary"] = forced.stateIdle;
      }
      if (theme?.accent) {
        style["--dsw-alias-brand-primary"] =
          "color-mix(in srgb, var(--inq-accent) 58%, var(--dsw-alias-label-primary))";
        style["--dsw-alias-bg-base"] =
          "color-mix(in srgb, var(--inq-accent) 8%, var(--inq-orig-bg-base))";
        style["--dsw-alias-bg-layer-1"] =
          "color-mix(in srgb, var(--inq-accent) 9%, var(--inq-orig-bg-layer-1))";
        style["--dsw-alias-bg-layer-2"] =
          "color-mix(in srgb, var(--inq-accent) 12%, var(--inq-orig-bg-layer-2))";
        style["--dsw-alias-bg-overlay"] =
          "color-mix(in srgb, var(--inq-accent) 9%, var(--inq-orig-bg-overlay))";
        style["--dsw-alias-border-l1"] =
          "color-mix(in srgb, var(--inq-accent) 24%, var(--inq-orig-border-l1))";
        style["--dsw-alias-border-l2"] =
          "color-mix(in srgb, var(--inq-accent) 38%, var(--inq-orig-border-l2))";
      } else if (forced) {
        style["--dsw-alias-brand-primary"] = forced.brandPrimary;
        style["--dsw-alias-bg-base"] = forced.bgBase;
        style["--dsw-alias-bg-layer-1"] = forced.bgLayer1;
        style["--dsw-alias-bg-layer-2"] = forced.bgLayer2;
        style["--dsw-alias-bg-overlay"] = forced.bgOverlay;
        style["--dsw-alias-border-l1"] = forced.borderL1;
        style["--dsw-alias-border-l2"] = forced.borderL2;
      }
      return style;
    }

    function launcherModeStyle(mode) {
      const forced = mode === "light" || mode === "dark" ? THEME_MODE_TOKENS[mode] : null;
      if (!forced) return undefined;
      return {
        "--dsw-alias-bg-layer-1": forced.bgLayer1,
        "--dsw-alias-border-l1": forced.borderL1,
        "--dsw-alias-label-primary": forced.labelPrimary,
        "--dsw-alias-label-secondary": forced.labelSecondary,
        "--dsw-alias-brand-primary": forced.brandPrimary,
      };
    }

    function makeTranslator(t) {
      return (key) => {
        if (typeof t === "function") {
          const value = t(key);
          if (value && value !== key) return value;
        }
        return DICTS.en[key] ?? DICTS.zh[key] ?? key;
      };
    }

    async function api(path, body, signal) {
      const init = {
        method: body === undefined ? "GET" : "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      };
      if (signal) init.signal = signal;
      if (body !== undefined) {
        init.headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
      }
      let response;
      try {
        response = await fetch(API_ROOT + path, init);
      } catch (cause) {
        if (signal?.aborted || cause?.name === "AbortError") {
          const error = new Error("request aborted");
          error.code = "REQUEST_ABORTED";
          throw error;
        }
        const error = new Error("network");
        error.code = "NETWORK";
        throw error;
      }
      let data = null;
      try {
        data = await response.json();
      } catch {
        const error = new Error("bad response");
        error.code = "BAD_RESPONSE";
        throw error;
      }
      if (!response.ok) {
        const error = new Error(data?.error || `HTTP ${response.status}`);
        error.code = data?.code || `HTTP_${response.status}`;
        throw error;
      }
      return data;
    }

    function humanError(error, tr) {
      if (!error) return tr("errGeneric");
      if (error.code === "NETWORK") return tr("errNetwork");
      if (error.code === "BAD_RESPONSE") return tr("errResponse");
      const key = ERROR_KEY_BY_CODE[error.code];
      if (key) {
        const localized = tr(key);
        if (localized && localized !== key) return localized;
      }
      const generic = tr("errGeneric");
      // Unknown adapter failures can carry a raw Chinese message. On an
      // English surface, prefer the localized generic error over that leak.
      if (
        generic === DICTS.en.errGeneric &&
        typeof error.message === "string" &&
        /[\u3400-\u9fff]/.test(error.message)
      ) {
        return generic;
      }
      return error.message || generic;
    }

    function tokenizeAnswer(answer) {
      const tokens = [];
      const re = new RegExp(MARKER.source, "g");
      let last = 0;
      let match;
      let index = 0;
      while ((match = re.exec(answer)) !== null) {
        if (match.index > last) {
          tokens.push({ type: "text", value: answer.slice(last, match.index) });
        }
        tokens.push({ type: "term", value: match[1].trim(), key: index });
        index += 1;
        last = re.lastIndex;
      }
      if (last < answer.length) {
        tokens.push({ type: "text", value: answer.slice(last) });
      }
      return tokens;
    }

    // Fenced code stays opaque to term and TeX parsing. The same fence format
    // is preserved by the Host-side normaliser before the answer is stored.
    function splitFencedCode(answer) {
      const lines = String(answer ?? "").replace(/\r\n?/g, "\n").split("\n");
      const parts = [];
      let prose = [];
      let code = null;
      const pushProse = () => {
        if (prose.length) {
          parts.push({ type: "text", value: prose.join("\n") });
          prose = [];
        }
      };
      for (const line of lines) {
        if (!code) {
          const open = /^ {0,3}```[ \t]*([^\s`]*)[ \t]*$/.exec(line);
          if (open) {
            pushProse();
            const rawLang = (open[1] ?? "").toLowerCase();
            const lang = /^[a-z0-9_+#.-]{1,24}$/.test(rawLang) ? rawLang : "";
            code = { opening: line, lang, lines: [] };
          } else {
            prose.push(line);
          }
        } else if (/^ {0,3}```[ \t]*$/.test(line)) {
          parts.push({ type: "code", lang: code.lang, value: code.lines.join("\n") });
          code = null;
        } else {
          code.lines.push(line);
        }
      }
      if (code) prose.push(code.opening, ...code.lines);
      pushProse();
      return parts;
    }

    function escapeHtml(value) {
      return String(value ?? "").replace(
        /[&<>"']/g,
        (character) =>
          ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
      );
    }

    function renderCodeBlockHtml(hljs, rawCode, lang, enabled) {
      const code = String(rawCode ?? "").replace(/[⟦⟧]/g, "");
      const plain = escapeHtml(code);
      if (!enabled || !hljs) return { html: plain, highlighted: false, language: lang };
      try {
        if (lang && hljs.getLanguage?.(lang)) {
          return {
            html: hljs.highlight(code, { language: lang, ignoreIllegals: true }).value,
            highlighted: true,
            language: lang,
          };
        }
        if (!lang) {
          const result = hljs.highlightAuto(code);
          return {
            html: result.value ?? plain,
            highlighted: Boolean(result.language),
            language: result.language ?? "",
          };
        }
      } catch {
        // Plain escaped text is always a safe fallback for malformed code or unknown languages.
      }
      return { html: plain, highlighted: false, language: lang };
    }

    // Split ordinary answer text into prose and LaTeX. Both the usual
    // $...$/$$...$$ forms and the LaTeX \(...\)/\[...\] forms are accepted.
    const MATH_PATTERN =
      /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<!\\)\$((?:\\.|[^$\n])+?)\$/g;

    function splitMathText(value) {
      const text = String(value ?? "");
      const tokens = [];
      let last = 0;
      let match;
      MATH_PATTERN.lastIndex = 0;
      while ((match = MATH_PATTERN.exec(text)) !== null) {
        if (match.index > last) {
          tokens.push({ type: "text", value: text.slice(last, match.index) });
        }
        const display = match[1] !== undefined || match[2] !== undefined;
        const tex = (match[1] ?? match[2] ?? match[3] ?? match[4] ?? "").trim();
        if (tex) tokens.push({ type: "math", value: tex, display });
        else tokens.push({ type: "text", value: match[0] });
        last = MATH_PATTERN.lastIndex;
      }
      if (last < text.length) tokens.push({ type: "text", value: text.slice(last) });

      // A display formula is a block of its own; drop the blank-line padding
      // that would otherwise become two extra gaps beside it.
      for (let index = 0; index < tokens.length; index += 1) {
        if (tokens[index].type !== "math" || !tokens[index].display) continue;
        const previous = tokens[index - 1];
        const next = tokens[index + 1];
        if (previous?.type === "text") {
          previous.value = previous.value.replace(/[ \t]*\n?[ \t]*$/, "");
        }
        if (next?.type === "text") {
          next.value = next.value.replace(/^[ \t]*\n?[ \t]*/, "");
        }
      }
      return tokens.filter((token) => token.type === "math" || token.value.length > 0);
    }

    function renderMathHtml(katex, token) {
      if (!katex || !token?.value) return null;
      try {
        return katex.renderToString(token.value, {
          displayMode: token.display === true,
          throwOnError: false,
          strict: "ignore",
          trust: false,
        });
      } catch {
        return null;
      }
    }

    function nodeChildren(tree, nodeId) {
      if (!tree?.nodes) return [];
      return Object.values(tree.nodes)
        .filter((node) => node.parentId === nodeId && !node.archivedAt)
        .sort((a, b) => a.createdAt - b.createdAt);
    }

    function isNodeArchived(tree, nodeId) {
      const seen = new Set();
      let node = tree?.nodes?.[nodeId];
      while (node && !seen.has(node.id)) {
        if (node.archivedAt) return true;
        seen.add(node.id);
        node = node.parentId ? tree.nodes[node.parentId] : null;
      }
      return false;
    }

    function visibleNodeCount(tree) {
      if (!tree?.nodes) return 0;
      return Object.values(tree.nodes).filter((node) => !isNodeArchived(tree, node.id)).length;
    }

    function archivedBranchNodes(tree) {
      if (!tree?.nodes) return [];
      return Object.values(tree.nodes)
        .filter((node) => node.archivedAt && !isNodeArchived(tree, node.parentId))
        .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));
    }

    function subtreeNodeCount(tree, nodeId) {
      if (!tree?.nodes?.[nodeId]) return 0;
      let count = 0;
      const pending = [nodeId];
      const seen = new Set();
      while (pending.length) {
        const id = pending.pop();
        if (seen.has(id) || !tree.nodes[id]) continue;
        seen.add(id);
        count += 1;
        for (const node of Object.values(tree.nodes)) {
          if (node.parentId === id) pending.push(node.id);
        }
      }
      return count;
    }

    function pathTo(tree, nodeId) {
      const result = [];
      const seen = new Set();
      let node = tree?.nodes?.[nodeId];
      while (node && !seen.has(node.id)) {
        seen.add(node.id);
        result.unshift(node);
        node = node.parentId ? tree.nodes[node.parentId] : null;
      }
      return result;
    }

    function Icon({ name, size = 16, strokeWidth = 1.8 }) {
      const common = {
        fill: "none",
        stroke: "currentColor",
        strokeWidth,
        strokeLinecap: "round",
        strokeLinejoin: "round",
      };
      let children = [];
      switch (name) {
        case "branch":
          children = [
            h("path", { key: "stem", d: "M12 21v-9", ...common }),
            h("path", { key: "left", d: "M12 16c0-4-4-5-6-8", ...common }),
            h("path", { key: "right", d: "M12 14c0-4 4-4 6-7", ...common }),
            h("circle", { key: "a", cx: 12, cy: 21, r: 1.5, fill: "currentColor", stroke: "none" }),
            h("circle", { key: "b", cx: 12, cy: 11, r: 1.5, fill: "currentColor", stroke: "none" }),
            h("circle", { key: "c", cx: 5.5, cy: 7, r: 1.6, fill: "currentColor", stroke: "none" }),
            h("circle", { key: "d", cx: 18.5, cy: 6.5, r: 1.6, fill: "currentColor", stroke: "none" }),
          ];
          break;
        case "plus":
          children = [
            h("path", { key: "v", d: "M12 5v14", ...common }),
            h("path", { key: "h", d: "M5 12h14", ...common }),
          ];
          break;
        case "x":
          children = [
            h("path", { key: "a", d: "m6 6 12 12", ...common }),
            h("path", { key: "b", d: "m18 6-12 12", ...common }),
          ];
          break;
        case "arrowRight":
          children = [
            h("path", { key: "line", d: "M5 12h14", ...common }),
            h("path", { key: "head", d: "m13 6 6 6-6 6", ...common }),
          ];
          break;
        case "arrowUpRight":
          children = [
            h("path", { key: "line", d: "M7 17 17 7", ...common }),
            h("path", { key: "head", d: "M8 7h9v9", ...common }),
          ];
          break;
        case "arrowUp":
          children = [
            h("path", { key: "line", d: "M12 19V5", ...common }),
            h("path", { key: "head", d: "m6 11 6-6 6 6", ...common }),
          ];
          break;
        case "back":
          children = [
            h("path", { key: "line", d: "M19 12H5", ...common }),
            h("path", { key: "head", d: "m11 6-6 6 6 6", ...common }),
          ];
          break;
        case "refresh":
          children = [
            h("path", { key: "arc", d: "M20 11a8 8 0 1 0-2.3 6.1", ...common }),
            h("path", { key: "head", d: "M20 5v6h-6", ...common }),
          ];
          break;
        case "check":
          children = [h("path", { key: "tick", d: "m5 12 4 4L19 6", ...common })];
          break;
        case "spark":
          children = [
            h("path", {
              key: "spark",
              d: "M12 3.5c.6 4.6 2.1 6.1 6.7 6.7-4.6.6-6.1 2.1-6.7 6.7-.6-4.6-2.1-6.1-6.7-6.7 4.6-.6 6.1-2.1 6.7-6.7Z",
              ...common,
            }),
            h("path", { key: "small", d: "M19 17.5v3M17.5 19h3", ...common }),
          ];
          break;
        case "palette":
          children = [
            h("circle", { key: "ring", cx: 12, cy: 12, r: 8.4, ...common }),
            h("circle", { key: "dot1", cx: 8.2, cy: 10.4, r: 1.15, fill: "currentColor", stroke: "none" }),
            h("circle", { key: "dot2", cx: 11.8, cy: 7.8, r: 1.15, fill: "currentColor", stroke: "none" }),
            h("circle", { key: "dot3", cx: 15.6, cy: 10.6, r: 1.15, fill: "currentColor", stroke: "none" }),
            h("circle", { key: "dot4", cx: 9.4, cy: 15.2, r: 1.15, fill: "currentColor", stroke: "none" }),
          ];
          break;
        case "more":
          children = [
            h("circle", { key: "a", cx: 5, cy: 12, r: 1.6, fill: "currentColor", stroke: "none" }),
            h("circle", { key: "b", cx: 12, cy: 12, r: 1.6, fill: "currentColor", stroke: "none" }),
            h("circle", { key: "c", cx: 19, cy: 12, r: 1.6, fill: "currentColor", stroke: "none" }),
          ];
          break;
        default:
          children = [h("circle", { key: "dot", cx: 12, cy: 12, r: 3, fill: "currentColor" })];
      }
      return h(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          "aria-hidden": true,
          focusable: "false",
          style: { display: "block", flex: "0 0 auto" },
        },
        children,
      );
    }

    function Spinner({ size = 14 }) {
      return h("span", {
        className: "inq-spinner",
        "aria-hidden": true,
        style: { width: size, height: size },
      });
    }

    function ErrorLine({ children, t, onRetry }) {
      const tr = makeTranslator(t);
      return h(
        "div",
        { className: "inq-error", role: "alert" },
        h("span", { className: "inq-error-text" }, children),
        onRetry
          ? h(
              "button",
              { type: "button", className: "inq-btn inq-btn-small", onClick: onRetry },
              h(Icon, { name: "refresh", size: 13 }),
              tr("retry"),
            )
          : null,
      );
    }

    function TermAnswer({ answer, t, disabled, katex, hljs, codeHighlight, onTermClick }) {
      const tr = makeTranslator(t);
      const parts = useMemo(() => {
        const output = [];
        let termCount = 0;
        for (const block of splitFencedCode(answer || "")) {
          if (block.type === "code") {
            const rendered = renderCodeBlockHtml(hljs, block.value, block.lang, codeHighlight);
            output.push({
              type: "code",
              key: `code-${output.length}`,
              lang: block.lang,
              language: rendered.language,
              highlighted: rendered.highlighted,
              html: rendered.html,
            });
            continue;
          }
          for (const token of tokenizeAnswer(block.value)) {
            if (token.type === "term") {
              output.push({
                type: "term",
                key: `term-${termCount}`,
                value: token.value,
              });
              termCount += 1;
              continue;
            }
            for (const piece of splitMathText(token.value)) {
              if (piece.type === "math") {
                output.push({
                  type: "math",
                  key: `math-${output.length}`,
                  value: piece.value,
                  display: piece.display,
                  html: renderMathHtml(katex, piece),
                });
              } else {
                output.push({
                  type: "text",
                  key: `text-${output.length}`,
                  value: piece.value,
                });
              }
            }
          }
        }
        for (let index = 0; index < output.length; index += 1) {
          if (output[index].type !== "code") continue;
          const previous = output[index - 1];
          const next = output[index + 1];
          if (previous?.type === "text") previous.value = previous.value.replace(/[ \t]*\n+$/, "");
          if (next?.type === "text") next.value = next.value.replace(/^\n+[ \t]*/, "");
        }
        return output.filter((part) => part.type !== "text" || part.value.length > 0);
      }, [answer, katex, hljs, codeHighlight]);

      return h(
        "div",
        { className: "inq-answer", "aria-label": tr("answerLabel") },
        parts.map((part) => {
          if (part.type === "code") {
            return h(
              "div",
              {
                key: part.key,
                className: "inq-code-block",
                "data-inquiry-code": part.lang || "auto",
                "data-inquiry-code-highlighted": part.highlighted ? "true" : "false",
              },
              h(
                "div",
                { className: "inq-code-head" },
                h(
                  "span",
                  { className: "inq-code-lang" },
                  part.lang || part.language || tr("codeLabel"),
                ),
              ),
              h(
                "pre",
                { className: "inq-code-pre" },
                h("code", {
                  className: `hljs${part.lang ? ` language-${part.lang}` : ""}`,
                  dangerouslySetInnerHTML: { __html: part.html },
                }),
              ),
            );
          }
          if (part.type === "term") {
            return h(
              "button",
              {
                key: part.key,
                type: "button",
                className: "inq-term",
                disabled,
                title: tr("termAriaBefore") + part.value,
                "aria-label": tr("termAriaBefore") + part.value,
                "data-inquiry-term": part.value,
                onClick: () => onTermClick(part.value),
              },
              part.value,
            );
          }
          if (part.type === "math") {
            if (part.html) {
              return h(part.display ? "div" : "span", {
                key: part.key,
                className: part.display ? "inq-math-display" : "inq-math-inline",
                "data-inquiry-math": part.display ? "display" : "inline",
                dangerouslySetInnerHTML: { __html: part.html },
              });
            }
            return h(
              "span",
              {
                key: part.key,
                className: `inq-math-source${part.display ? " inq-math-source-display" : ""}`,
                "data-inquiry-math": "source",
              },
              part.display ? `$$${part.value}$$` : `$${part.value}$`,
            );
          }
          return h(
            "span",
            { key: part.key, className: "inq-answer-text" },
            part.value,
          );
        }),
      );
    }

    function TreeBranch({ tree, nodeId, selectedId, t, disabled, onSelect, onManage }) {
      const node = tree.nodes[nodeId];
      if (!node) return null;
      const children = nodeChildren(tree, nodeId);
      const active = nodeId === selectedId;
      const kicker = node.parentId
        ? `${t("followupLabel")} · ${node.term}`
        : t("rootBadge");
      const label =
        node.questions && node.questions.length > 1
          ? node.questions.join(" · ")
          : node.question;
      return h(
        "li",
        { className: "inq-tree-li" },
        h(
          "div",
          { className: "inq-tree-row" },
          h(
            "button",
            {
              type: "button",
              className: `inq-tree-node${active ? " inq-tree-node-active" : ""}`,
              title: node.question,
              "aria-current": active ? "true" : undefined,
              disabled: disabled || undefined,
              "data-inquiry-node": nodeId,
              onClick: () => onSelect(nodeId),
            },
            h("span", { className: "inq-node-dot", "aria-hidden": true }),
            h(
              "span",
              { className: "inq-node-text" },
              h("span", { className: "inq-node-kicker" }, kicker),
              h("span", { className: "inq-node-title" }, label),
            ),
          ),
          node.parentId
            ? h(
                "button",
                {
                  type: "button",
                  className: "inq-node-more",
                  title: `${t("manageBranch")} · ${node.term ?? ""}`,
                  "aria-label": `${t("manageBranch")} · ${node.term ?? ""}`,
                  "aria-haspopup": "dialog",
                  disabled: disabled || undefined,
                  "data-inquiry-node-manage": nodeId,
                  onClick: (event) => {
                    event.stopPropagation();
                    onManage(nodeId);
                  },
                },
                h(Icon, { name: "more", size: 16 }),
              )
            : null,
        ),
        children.length
          ? h(
              "ul",
              { className: "inq-children" },
              children.map((child) =>
                h(TreeBranch, {
                  key: child.id,
                  tree,
                  nodeId: child.id,
                  selectedId,
                  t,
                  disabled,
                  onSelect,
                  onManage,
                }),
              ),
            )
          : null,
      );
    }

    function FollowupComposer({
      composer,
      term,
      busy,
      t,
      onToggle,
      onCustom,
      onAddCustom,
      onRemoveCustom,
      onSubmit,
      onCancel,
      onRetry,
      composerRef,
    }) {
      const tr = makeTranslator(t);
      const loading = composer.loading === true;
      const expanding = busy === "expand";
      const customs =
        Array.isArray(composer.customs) && composer.customs.length > 0
          ? composer.customs
          : [""];
      const customInputRefs = useRef([]);
      const customCountRef = useRef(customs.length);
      const selectedCount =
        composer.selected.length + customs.filter((value) => value.trim()).length;
      const overLimit = selectedCount > MAX_FOLLOWUPS;
      const canAddCustom =
        customs.length < MAX_CUSTOM_INPUTS && selectedCount < MAX_FOLLOWUPS;
      const title = tr("composerTitleBefore") + term + tr("composerTitleAfter");

      useEffect(() => {
        const previous = customCountRef.current;
        customCountRef.current = customs.length;
        if (customs.length > previous) {
          customInputRefs.current[customs.length - 1]?.focus?.();
        }
      }, [customs.length]);

      if (loading) {
        return h(
          "section",
          {
            className: "inq-composer",
            ref: composerRef,
            "data-inquiry-composer": "",
            "aria-label": tr("composerEyebrow"),
          },
          h(
            "div",
            { className: "inq-composer-head" },
            h(
              "div",
              null,
              h("div", { className: "inq-eyebrow" }, tr("composerEyebrow")),
              h("h3", { className: "inq-composer-title" }, title),
            ),
            h(
              "button",
              {
                type: "button",
                className: "inq-icon-btn",
                title: tr("closeComposer"),
                "aria-label": tr("closeComposer"),
                onClick: onCancel,
              },
              h(Icon, { name: "x", size: 15 }),
            ),
          ),
          h(
            "div",
            { className: "inq-composer-loading", role: "status", "aria-live": "polite" },
            h(Spinner, { size: 15 }),
            tr("optionsLoading"),
          ),
        );
      }

      const options = composer.options || [];
      return h(
        "section",
        {
          className: "inq-composer",
          ref: composerRef,
          "data-inquiry-composer": "",
          "aria-label": tr("composerEyebrow"),
        },
        h(
          "div",
          { className: "inq-composer-head" },
          h(
            "div",
            null,
            h("div", { className: "inq-eyebrow" }, tr("composerEyebrow")),
            h("h3", { className: "inq-composer-title" }, title),
          ),
          h(
            "button",
            {
              type: "button",
              className: "inq-icon-btn",
              title: tr("closeComposer"),
              "aria-label": tr("closeComposer"),
              onClick: onCancel,
              disabled: expanding,
            },
            h(Icon, { name: "x", size: 15 }),
          ),
        ),
        h("p", { className: "inq-composer-sub" }, tr("composerSub")),
        options.length === 0
          ? h(
              "div",
              { className: "inq-error", role: "alert" },
              h(
                "span",
                { className: "inq-error-text" },
                composer.error || tr("optionsEmptyError"),
              ),
              h(
                "button",
                { type: "button", className: "inq-btn inq-btn-small", onClick: onRetry },
                h(Icon, { name: "refresh", size: 13 }),
                tr("retry"),
              ),
            )
          : null,
        options.length > 0
          ? h(
              "div",
              { className: "inq-options" },
              options.map((option) => {
            const checked = composer.selected.includes(option);
            return h(
              "button",
              {
                key: option,
                type: "button",
                className: "inq-option",
                role: "checkbox",
                "aria-checked": checked,
                "data-inquiry-option": option,
                disabled: expanding,
                onClick: () => onToggle(option),
              },
              h(
                "span",
                { className: "inq-check", "aria-hidden": true },
                checked ? h(Icon, { name: "check", size: 12, strokeWidth: 2.5 }) : null,
              ),
              h("span", { className: "inq-option-text" }, option),
            );
              }),
            )
          : null,
        h(
          "div",
          { className: "inq-custom-list" },
          customs.map((value, index) => {
            const hasValue = value.trim().length > 0;
            return h(
              "div",
              {
                key: `custom-${index}`,
                className: `inq-other${hasValue ? " inq-other-checked" : ""}`,
              },
              h(
                "span",
                { className: "inq-check", "aria-hidden": true },
                hasValue ? h(Icon, { name: "check", size: 12, strokeWidth: 2.5 }) : null,
              ),
              h("input", {
                ref: (element) => {
                  customInputRefs.current[index] = element;
                },
                type: "text",
                value,
                maxLength: MAX_CUSTOM,
                placeholder: index === 0 ? tr("otherPlaceholder") : tr("otherPlaceholderMore"),
                "aria-label": `${tr("otherLabel")} ${index + 1}`,
                "data-inquiry-other": index + 1,
                disabled: expanding,
                onChange: (event) => onCustom(index, event.target.value),
                onKeyDown: (event) => {
                  if (event.key === "Enter" && !event.nativeEvent?.isComposing) {
                    event.preventDefault();
                    if (!expanding && !overLimit && selectedCount > 0) onSubmit();
                  }
                },
              }),
              index === 0
                ? h("span", { className: "inq-other-label" }, tr("otherLabel"))
                : null,
              customs.length > 1
                ? h(
                    "button",
                    {
                      type: "button",
                      className: "inq-other-remove",
                      title: tr("removeOther"),
                      "aria-label": tr("removeOther"),
                      disabled: expanding,
                      onClick: () => onRemoveCustom(index),
                    },
                    h(Icon, { name: "x", size: 11, strokeWidth: 2 }),
                  )
                : null,
            );
          }),
        ),
        h(
          "button",
          {
            type: "button",
            className: "inq-add-other",
            "data-inquiry-add-other": "",
            title: canAddCustom
              ? tr("addOtherHint")
              : customs.length >= MAX_CUSTOM_INPUTS
                ? tr("addOtherHint")
                : tr("followupLimit"),
            disabled: expanding || !canAddCustom,
            onClick: onAddCustom,
          },
          h(Icon, { name: "plus", size: 13 }),
          tr("addOther"),
        ),
        overLimit
          ? h(
              "div",
              { className: "inq-inline-error", role: "alert" },
              tr("followupLimit"),
            )
          : null,
        composer.error && options.length > 0
          ? h(
              "div",
              { className: "inq-inline-error", role: "alert" },
              composer.error,
            )
          : null,
        expanding
          ? h(
              "div",
              { className: "inq-generating", role: "status", "aria-live": "polite" },
              h(Spinner, { size: 14 }),
              h(
                "span",
                null,
                h("strong", null, tr("expanding")),
                h("span", { className: "inq-generating-sub" }, tr("expandingHint")),
              ),
            )
          : null,
        h(
          "div",
          { className: "inq-composer-actions" },
          h(
            "span",
            { className: "inq-selection-count" },
            selectedCount > 0 ? `${selectedCount} ${tr("selectedUnit")}` : "",
          ),
          h(
            "button",
            {
              type: "button",
              className: "inq-btn",
              onClick: onCancel,
              disabled: expanding,
            },
            tr("cancel"),
          ),
          h(
            "button",
            {
              type: "button",
              className: "inq-btn inq-btn-primary",
              "data-inquiry-submit": "",
              title: overLimit ? tr("followupLimit") : undefined,
              disabled: expanding || selectedCount === 0 || overLimit,
              onClick: onSubmit,
            },
            expanding ? h(Spinner, { size: 13 }) : h(Icon, { name: "arrowRight", size: 14 }),
            expanding ? tr("expanding") : tr("askSelected"),
          ),
        ),
      );
    }

    function InquiryPanel({ t: slotT }) {
      const tr = makeTranslator(slotT);
      const [activeTheme, chooseTheme, activeMode, chooseMode, codeHighlightOn, chooseCodeHighlight] =
        useInquiryTheme();
      const alive = useRef(true);
      const inputRef = useRef(null);
      const readerRef = useRef(null);
      const treeScrollRef = useRef(null);
      const composerRef = useRef(null);
      const activeRequestRef = useRef(null);
      const requestSeqRef = useRef(0);
      const themeButtonRef = useRef(null);
      const themePopRef = useRef(null);

      const [state, setState] = useState({ loading: true, trees: [], tree: null });
      const [loadError, setLoadError] = useState(null);
      const [selectedId, setSelectedId] = useState(null);
      const [draftNew, setDraftNew] = useState(false);
      const [draftQuestion, setDraftQuestion] = useState("");
      const [composer, setComposer] = useState(null);
      const [busy, setBusy] = useState(null);
      const [actionError, setActionError] = useState(null);
      const [pendingQuestion, setPendingQuestion] = useState(null);
      const [katex, setKatex] = useState(null);
      const [hljs, setHljs] = useState(null);
      const [themePickerOpen, setThemePickerOpen] = useState(false);
      const [organizeOpen, setOrganizeOpen] = useState(false);
      const [branchManageId, setBranchManageId] = useState(null);
      const [deleteTarget, setDeleteTarget] = useState(null);

      const loadInitial = async () => {
        setLoadError(null);
        setState((prev) => ({ ...prev, loading: true }));
        try {
          const data = await api("/state");
          if (!alive.current) return;
          setState({ loading: false, trees: data.trees ?? [], tree: data.tree ?? null });
          setSelectedId(data.tree?.currentNodeId ?? data.tree?.rootId ?? null);
        } catch (error) {
          if (!alive.current) return;
          setState((prev) => ({ ...prev, loading: false }));
          setLoadError(humanError(error, tr));
        }
      };

      useEffect(() => {
        alive.current = true;
        void loadInitial();
        return () => {
          alive.current = false;
          const active = activeRequestRef.current;
          activeRequestRef.current = null;
          active?.controller.abort();
        };
        // Only on mount: reopening the panel performs a fresh read.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);

      useEffect(() => {
        let cancelled = false;
        void loadKatex().then((loaded) => {
          if (!cancelled && loaded) setKatex(loaded);
        });
        return () => {
          cancelled = true;
        };
      }, []);

      useEffect(() => {
        let cancelled = false;
        if (codeHighlightOn) {
          void loadHighlight().then((loaded) => {
            if (!cancelled && loaded) setHljs(loaded);
          });
        }
        return () => {
          cancelled = true;
        };
      }, [codeHighlightOn]);

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== "Escape" || event.defaultPrevented) return;
          if (busy) {
            event.preventDefault();
            cancelActiveWork();
            return;
          }
          if (deleteTarget) {
            event.preventDefault();
            setDeleteTarget(null);
            return;
          }
          if (branchManageId) {
            event.preventDefault();
            setBranchManageId(null);
            return;
          }
          if (organizeOpen) {
            event.preventDefault();
            setOrganizeOpen(false);
            return;
          }
          if (themePickerOpen) {
            event.preventDefault();
            setThemePickerOpen(false);
            return;
          }
          if (composer) {
            event.preventDefault();
            setComposer(null);
          }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
      }, [composer, busy, themePickerOpen, organizeOpen, branchManageId, deleteTarget]);

      useEffect(() => {
        if (!themePickerOpen) return undefined;
        const onPointerDown = (event) => {
          const target = event.target;
          if (themePopRef.current?.contains(target)) return;
          if (themeButtonRef.current?.contains(target)) return;
          setThemePickerOpen(false);
        };
        window.addEventListener("pointerdown", onPointerDown, true);
        return () => window.removeEventListener("pointerdown", onPointerDown, true);
      }, [themePickerOpen]);

      useEffect(() => {
        if (selectedId) readerRef.current?.scrollTo?.({ top: 0, behavior: "smooth" });
      }, [selectedId]);

      useEffect(() => {
        if (!selectedId) return;
        const el = treeScrollRef.current?.querySelector?.(
          `[data-inquiry-node="${selectedId}"]`,
        );
        el?.scrollIntoView?.({ block: "nearest" });
      }, [selectedId]);

      useEffect(() => {
        if (!composer) return;
        composerRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      }, [composer?.nodeId, composer?.term, composer?.loading]);

      function snapshotOnly(data) {
        setState((prev) => ({
          loading: false,
          trees: data.trees ?? prev.trees,
          tree: data.tree ?? prev.tree,
        }));
      }

      function beginRequest() {
        requestSeqRef.current += 1;
        const id = requestSeqRef.current;
        const controller = new AbortController();
        activeRequestRef.current = { id, controller };
        return { id, signal: controller.signal };
      }

      function isCurrentRequest(id) {
        return activeRequestRef.current?.id === id;
      }

      function finishRequest(id) {
        if (activeRequestRef.current?.id === id) activeRequestRef.current = null;
      }

      function abortActiveRequest() {
        const active = activeRequestRef.current;
        activeRequestRef.current = null;
        active?.controller.abort();
      }

      function cancelActiveWork() {
        if (!activeRequestRef.current) return;
        const kind = busy;
        abortActiveRequest();
        if (kind === "create") setPendingQuestion(null);
        if (kind === "options") setComposer(null);
        setBusy(null);
      }

      function cancelComposer() {
        if (busy === "expand") return;
        if (busy === "options") {
          abortActiveRequest();
          setBusy(null);
        }
        setComposer(null);
      }

      function selectNode(nodeId) {
        if (busy) return;
        setSelectedId(nodeId);
        setComposer(null);
        setActionError(null);
        if (draftNew) setDraftNew(false);
      }

      async function handleCreate() {
        const question = draftQuestion.trim();
        if (!question || busy) return;
        const { id, signal } = beginRequest();
        setBusy("create");
        setActionError(null);
        setComposer(null);
        setPendingQuestion(question);
        try {
          const data = await api("/create", { question }, signal);
          if (!alive.current || !isCurrentRequest(id)) return;
          setState({
            loading: false,
            trees: data.trees ?? [],
            tree: data.tree ?? null,
          });
          setSelectedId(data.tree?.currentNodeId ?? data.tree?.rootId ?? null);
          setDraftNew(false);
          setDraftQuestion("");
        } catch (error) {
          if (alive.current && isCurrentRequest(id)) {
            setActionError(humanError(error, tr));
          }
        } finally {
          if (alive.current && isCurrentRequest(id)) {
            finishRequest(id);
            setBusy(null);
            setPendingQuestion(null);
          }
        }
      }

      function beginNewQuestion() {
        if (busy) return;
        setDraftNew(true);
        setDraftQuestion("");
        setComposer(null);
        setActionError(null);
        setPendingQuestion(null);
      }

      function cancelDraft() {
        setDraftNew(false);
        setDraftQuestion("");
        setActionError(null);
        if (state.tree) {
          setSelectedId(state.tree.currentNodeId ?? state.tree.rootId ?? null);
        }
      }

      async function handleSelectTree(event) {
        const treeId = event.target.value;
        if (!treeId || busy || (treeId === state.tree?.id && !draftNew)) return;
        const { id, signal } = beginRequest();
        setBusy("select");
        setActionError(null);
        setComposer(null);
        try {
          const data = await api("/select", { treeId }, signal);
          if (!alive.current || !isCurrentRequest(id)) return;
          setState({
            loading: false,
            trees: data.trees ?? state.trees,
            tree: data.tree ?? null,
          });
          setSelectedId(data.tree?.currentNodeId ?? data.tree?.rootId ?? null);
          setDraftNew(false);
          setDraftQuestion("");
        } catch (error) {
          if (alive.current && isCurrentRequest(id)) {
            setActionError(humanError(error, tr));
          }
        } finally {
          if (alive.current && isCurrentRequest(id)) {
            finishRequest(id);
            setBusy(null);
          }
        }
      }

      async function runTreeAction(action, treeId) {
        if (busy) return false;
        const previousTreeId = state.tree?.id ?? null;
        const { id, signal } = beginRequest();
        setBusy("manage");
        setActionError(null);
        setComposer(null);
        try {
          const data = await api(`/${action}`, { treeId }, signal);
          if (!alive.current || !isCurrentRequest(id)) return false;
          setState({
            loading: false,
            trees: data.trees ?? state.trees,
            tree: data.tree ?? null,
          });
          const nextTree = data.tree ?? null;
          if (
            !nextTree ||
            nextTree.id !== previousTreeId ||
            !nextTree.nodes?.[selectedId] ||
            isNodeArchived(nextTree, selectedId)
          ) {
            setSelectedId(nextTree?.currentNodeId ?? nextTree?.rootId ?? null);
          }
          setDraftNew(false);
          setDraftQuestion("");
          setPendingQuestion(null);
          return true;
        } catch (error) {
          if (alive.current && isCurrentRequest(id)) setActionError(humanError(error, tr));
          return false;
        } finally {
          if (alive.current && isCurrentRequest(id)) {
            finishRequest(id);
            setBusy(null);
          }
        }
      }

      async function runNodeAction(action, nodeId, parentId) {
        if (busy || !state.tree) return false;
        const { id, signal } = beginRequest();
        setBusy("manage");
        setActionError(null);
        setComposer(null);
        try {
          const data = await api(`/${action}`, { treeId: state.tree.id, nodeId }, signal);
          if (!alive.current || !isCurrentRequest(id)) return false;
          const nextTree = data.tree ?? state.tree;
          setState({ loading: false, trees: data.trees ?? state.trees, tree: nextTree });
          if (action === "restore-node") {
            setSelectedId(nodeId);
          } else if (
            !selectedId ||
            !nextTree?.nodes?.[selectedId] ||
            isNodeArchived(nextTree, selectedId)
          ) {
            setSelectedId(parentId ?? nextTree?.currentNodeId ?? nextTree?.rootId ?? null);
          }
          setPendingQuestion(null);
          return true;
        } catch (error) {
          if (alive.current && isCurrentRequest(id)) setActionError(humanError(error, tr));
          return false;
        } finally {
          if (alive.current && isCurrentRequest(id)) {
            finishRequest(id);
            setBusy(null);
          }
        }
      }

      async function handleTermClick(nodeId, term) {
        if (busy || !state.tree) return;
        const { id, signal } = beginRequest();
        setComposer({
          nodeId,
          term,
          options: [],
          selected: [],
          customs: [""],
          loading: true,
          error: null,
        });
        setBusy("options");
        setActionError(null);
        try {
          const data = await api(
            "/options",
            { treeId: state.tree.id, nodeId, term },
            signal,
          );
          if (!alive.current || !isCurrentRequest(id)) return;
          snapshotOnly(data);
          setComposer((prev) =>
            prev && prev.nodeId === nodeId && prev.term === term
              ? { ...prev, options: data.options ?? [], loading: false, error: null }
              : prev,
          );
        } catch (error) {
          if (!alive.current || !isCurrentRequest(id)) return;
          setComposer((prev) =>
            prev && prev.nodeId === nodeId && prev.term === term
              ? { ...prev, options: [], loading: false, error: humanError(error, tr) }
              : prev,
          );
        } finally {
          if (alive.current && isCurrentRequest(id)) {
            finishRequest(id);
            setBusy(null);
          }
        }
      }

      function toggleOption(option) {
        setComposer((prev) => {
          if (!prev) return prev;
          const exists = prev.selected.includes(option);
          return {
            ...prev,
            error: null,
            selected: exists
              ? prev.selected.filter((value) => value !== option)
              : [...prev.selected, option],
          };
        });
      }

      function setCustomAt(index, value) {
        setComposer((prev) => {
          if (!prev) return prev;
          const current =
            Array.isArray(prev.customs) && prev.customs.length > 0 ? prev.customs : [""];
          return {
            ...prev,
            customs: current.map((item, itemIndex) => (itemIndex === index ? value : item)),
            error: null,
          };
        });
      }

      function addCustomQuestion() {
        setComposer((prev) => {
          if (!prev) return prev;
          const current =
            Array.isArray(prev.customs) && prev.customs.length > 0 ? prev.customs : [""];
          if (current.length >= MAX_CUSTOM_INPUTS) return prev;
          return { ...prev, customs: [...current, ""], error: null };
        });
      }

      function removeCustomQuestion(index) {
        setComposer((prev) => {
          if (!prev) return prev;
          const current =
            Array.isArray(prev.customs) && prev.customs.length > 0 ? prev.customs : [""];
          if (current.length <= 1) return prev;
          return {
            ...prev,
            customs: current.filter((_item, itemIndex) => itemIndex !== index),
            error: null,
          };
        });
      }

      async function handleExpand() {
        if (!composer || !state.tree || busy) return;
        const selected = [...composer.selected];
        const customs = (Array.isArray(composer.customs) ? composer.customs : [])
          .map((value) => value.trim())
          .filter(Boolean);
        if (selected.length === 0 && customs.length === 0) return;
        if (selected.length + customs.length > MAX_FOLLOWUPS) return;
        const requestComposer = composer;
        const { id, signal } = beginRequest();
        setBusy("expand");
        setComposer((prev) => (prev ? { ...prev, error: null } : prev));
        setActionError(null);
        try {
          const data = await api(
            "/expand",
            {
              treeId: state.tree.id,
              nodeId: requestComposer.nodeId,
              term: requestComposer.term,
              selected,
              customs,
            },
            signal,
          );
          if (!alive.current || !isCurrentRequest(id)) return;
          setState({
            loading: false,
            trees: data.trees ?? state.trees,
            tree: data.tree ?? state.tree,
          });
          setSelectedId(data.childId ?? data.tree?.currentNodeId ?? null);
          setComposer(null);
        } catch (error) {
          if (!alive.current || !isCurrentRequest(id)) return;
          setComposer((prev) => {
            if (!prev || prev.nodeId !== requestComposer.nodeId || prev.term !== requestComposer.term) {
              return prev;
            }
            return { ...prev, error: humanError(error, tr) };
          });
        } finally {
          if (alive.current && isCurrentRequest(id)) {
            finishRequest(id);
            setBusy(null);
          }
        }
      }

      const hasTree = Boolean(state.tree);
      const tree = state.tree;
      const activeTrees = (state.trees ?? []).filter((item) => !item.archived);
      const archivedTrees = (state.trees ?? []).filter((item) => item.archived);
      const archivedBranches = tree ? archivedBranchNodes(tree) : [];
      const archivedCount = archivedTrees.length + archivedBranches.length;
      const visibleCount = tree ? visibleNodeCount(tree) : 0;
      const branchManageNode =
        branchManageId && tree?.nodes?.[branchManageId] && !isNodeArchived(tree, branchManageId)
          ? tree.nodes[branchManageId]
          : null;
      const showOnboarding = !state.loading && !loadError && (draftNew || !hasTree);
      const currentNode =
        tree?.nodes?.[selectedId] ??
        tree?.nodes?.[tree?.currentNodeId] ??
        tree?.nodes?.[tree?.rootId] ??
        null;

      let bodyContent = null;
      if (state.loading) {
        bodyContent = h(
          "div",
          { className: "inq-center-state", role: "status", "aria-live": "polite" },
          h(Spinner, { size: 20 }),
          h("p", null, tr("loadingState")),
        );
      } else if (loadError) {
        bodyContent = h(
          "div",
          { className: "inq-center-state inq-center-error", role: "alert" },
          h(
            "div",
            { className: "inq-state-art inq-state-art-error" },
            h(Icon, { name: "branch", size: 30 }),
          ),
          h("h2", null, tr("loadErrorTitle")),
          h("p", null, loadError),
          h(
            "button",
            { type: "button", className: "inq-btn inq-btn-primary", onClick: () => void loadInitial() },
            h(Icon, { name: "refresh", size: 14 }),
            tr("retry"),
          ),
        );
      } else if (showOnboarding) {
        const creating = busy === "create";
        if (creating) {
          bodyContent = h(
            "div",
            { className: "inq-root-loading", role: "status", "aria-live": "polite" },
            h(
              "div",
              { className: "inq-growing-art" },
              h(Icon, { name: "branch", size: 34 }),
            ),
            h("div", { className: "inq-eyebrow" }, tr("starting")),
            h("h2", { className: "inq-loading-question" }, pendingQuestion || draftQuestion.trim()),
            h(
              "p",
              { className: "inq-loading-hint" },
              h(Spinner, { size: 14 }),
              tr("startingHint"),
            ),
            h(
              "div",
              { className: "inq-skeleton", "aria-hidden": true },
              h("span", { style: { width: "96%" } }),
              h("span", { style: { width: "88%" } }),
              h("span", { style: { width: "72%" } }),
              h("span", { className: "inq-skeleton-gap", style: { width: "92%" } }),
              h("span", { style: { width: "81%" } }),
            ),
          );
        } else {
          bodyContent = h(
            "div",
            { className: "inq-onboarding" },
            h(
              "div",
              { className: "inq-onboarding-art" },
              h(Icon, { name: "branch", size: 36, strokeWidth: 1.6 }),
            ),
            h("h2", { className: "inq-onboarding-title" }, tr("emptyTitle")),
            h("p", { className: "inq-onboarding-body" }, tr("emptyBody")),
            h(
              "form",
              {
                className: "inq-question-form",
                onSubmit: (event) => {
                  event.preventDefault();
                  void handleCreate();
                },
              },
              h(
                "label",
                { className: "inq-input-label", htmlFor: "inq-root-question" },
                tr("inputLabel"),
              ),
              h(
                "div",
                { className: "inq-question-box" },
                h("textarea", {
                  id: "inq-root-question",
                  ref: inputRef,
                  value: draftQuestion,
                  maxLength: MAX_QUESTION,
                  rows: 3,
                  placeholder: tr("inputPlaceholder"),
                  disabled: creating,
                  "aria-label": tr("inputLabel"),
                  onChange: (event) => setDraftQuestion(event.target.value),
                  onKeyDown: (event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !(event.nativeEvent?.isComposing || event.isComposing)
                    ) {
                      event.preventDefault();
                      void handleCreate();
                    }
                  },
                }),
                h(
                  "div",
                  { className: "inq-question-foot" },
                  h(
                    "span",
                    { className: "inq-char-count" },
                    `${draftQuestion.length}/${MAX_QUESTION}`,
                  ),
                  h(
                    "button",
                    {
                      type: "submit",
                      className: "inq-btn inq-btn-primary",
                      disabled: creating || !draftQuestion.trim(),
                    },
                    h(Icon, { name: "arrowRight", size: 14 }),
                    tr("start"),
                  ),
                ),
              ),
            ),
            h(
              "div",
              { className: "inq-suggestions" },
              h("span", { className: "inq-suggest-label" }, tr("suggestLabel")),
              ["suggest1", "suggest2", "suggest3"].map((key) =>
                h(
                  "button",
                  {
                    key,
                    type: "button",
                    className: "inq-suggestion",
                    onClick: () => {
                      setDraftQuestion(tr(key));
                      inputRef.current?.focus();
                    },
                  },
                  tr(key),
                ),
              ),
            ),
            hasTree
              ? h(
                  "button",
                  { type: "button", className: "inq-text-btn", onClick: cancelDraft },
                  h(Icon, { name: "back", size: 13 }),
                  tr("backToTree"),
                )
              : null,
            actionError && !creating
              ? h(ErrorLine, { t: slotT, onRetry: () => void handleCreate() }, actionError)
              : null,
          );
        }
      } else if (currentNode) {
        const path = pathTo(tree, currentNode.id);
        const kids = nodeChildren(tree, currentNode.id);
        const showComposer =
          composer && composer.nodeId === currentNode.id && composer.term;
        const questionLines =
          currentNode.questions && currentNode.questions.length > 1
            ? currentNode.questions.map((item, index) =>
                h(
                  "span",
                  { key: `question-${index}`, className: "inq-question-line" },
                  item,
                ),
              )
            : currentNode.question;
        bodyContent = h(
          "div",
          { className: "inq-reader", ref: readerRef },
          h(
            "div",
            { className: "inq-reader-scroll" },
            actionError ? h(ErrorLine, { t: slotT }, actionError) : null,
            h(
              "nav",
              { className: "inq-crumbs", "aria-label": tr("crumbsLabel") },
              path.map((item, index) => {
                const last = index === path.length - 1;
                const label = item.parentId ? item.term : item.question;
                return h(
                  React.Fragment,
                  { key: item.id },
                  index > 0
                    ? h("span", { className: "inq-crumb-sep", "aria-hidden": true }, "›")
                    : null,
                  h(
                    "button",
                    {
                      type: "button",
                      className: `inq-crumb${last ? " inq-crumb-current" : ""}`,
                      title: item.question,
                      "aria-current": last ? "page" : undefined,
                      onClick: () => selectNode(item.id),
                    },
                    label,
                  ),
                );
              }),
            ),
            h(
              "div",
              { className: "inq-node-heading" },
              h(
                "div",
                { className: "inq-context" },
                h(Icon, { name: currentNode.parentId ? "spark" : "branch", size: 13 }),
                currentNode.parentId
                  ? `${tr("followupContext")} · ${currentNode.term}`
                  : tr("rootContext"),
              ),
              h(
                "h2",
                { className: "inq-question", "data-inquiry-question": "" },
                questionLines,
              ),
            ),
            h(TermAnswer, {
              answer: currentNode.answer,
              t: slotT,
              disabled: busy !== null,
              katex,
              hljs,
              codeHighlight: codeHighlightOn,
              onTermClick: (term) => void handleTermClick(currentNode.id, term),
            }),
            h(
              "div",
              { className: "inq-term-hint" },
              h(Icon, { name: "spark", size: 13 }),
              h(
                "span",
                null,
                /⟦[^⟦⟧]+⟧/.test(currentNode.answer) ? tr("termHint") : tr("noTermsHint"),
              ),
            ),
            showComposer
              ? h(FollowupComposer, {
                  composer,
                  term: composer.term,
                  busy,
                  t: slotT,
                  onToggle: toggleOption,
                  onCustom: setCustomAt,
                  onAddCustom: addCustomQuestion,
                  onRemoveCustom: removeCustomQuestion,
                  onSubmit: () => void handleExpand(),
                  onCancel: cancelComposer,
                  onRetry: () => void handleTermClick(currentNode.id, composer.term),
                  composerRef,
                })
              : null,
            kids.length > 0
              ? h(
                  "section",
                  { className: "inq-branches-here" },
                  h(
                    "div",
                    { className: "inq-branches-title" },
                    h(Icon, { name: "branch", size: 13 }),
                    tr("branchesHere"),
                  ),
                  h(
                    "div",
                    { className: "inq-branch-links" },
                    kids.map((kid) =>
                      h(
                        "button",
                        {
                          key: kid.id,
                          type: "button",
                          className: "inq-branch-link",
                          onClick: () => selectNode(kid.id),
                          title: kid.question,
                        },
                        h(
                          "span",
                          { className: "inq-branch-link-term" },
                          kid.term,
                        ),
                        h(
                          "span",
                          { className: "inq-branch-link-q" },
                          kid.questions && kid.questions.length > 1
                            ? kid.questions.join(" · ")
                            : kid.question,
                        ),
                        h(Icon, { name: "arrowRight", size: 13 }),
                      ),
                    ),
                  ),
                )
              : null,
          ),
        );
      } else if (tree) {
        bodyContent = h(
          "div",
          { className: "inq-center-state", role: "alert" },
          h("p", null, tr("errGeneric")),
        );
      }

      const header = h(
        "header",
        { className: "inq-header" },
        h(
          "div",
          { className: "inq-brand" },
          h(
            "div",
            { className: "inq-brand-mark", "aria-hidden": true },
            h(Icon, { name: "branch", size: 20, strokeWidth: 1.9 }),
          ),
          h(
            "div",
            { className: "inq-brand-copy" },
            h("h1", { className: "inq-title" }, tr("title")),
            h("p", { className: "inq-subtitle" }, tr("subtitle")),
          ),
        ),
        h(
          "div",
          { className: "inq-header-actions" },
          activeTrees.length > 0
            ? h(
                "select",
                {
                  className: "inq-select",
                  "aria-label": tr("historyLabel"),
                  title: tr("historyLabel"),
                  value: !draftNew && state.tree ? state.tree.id : "",
                  disabled: busy !== null || state.loading,
                  onChange: (event) => void handleSelectTree(event),
                },
                draftNew || !state.tree
                  ? h("option", { value: "" }, tr("draftNewPlaceholder"))
                  : null,
                activeTrees.map((item) =>
                  h(
                    "option",
                    { key: item.id, value: item.id },
                    `${item.title} · ${item.nodeCount}`,
                  ),
                ),
              )
            : null,
          hasTree
            ? h(
                "button",
                {
                  type: "button",
                  className: "inq-btn inq-btn-header",
                  onClick: beginNewQuestion,
                  title: tr("newQuestionHint"),
                  disabled: busy !== null || state.loading || draftNew,
                },
                h(Icon, { name: "plus", size: 14 }),
                tr("newQuestion"),
              )
            : null,
          h(
            "button",
            {
              type: "button",
              className: "inq-icon-btn inq-organize-trigger",
              title: tr("organizeButton"),
              "aria-label": tr("organizeButton"),
              "aria-haspopup": "dialog",
              "data-inquiry-organize-button": "",
              disabled: busy !== null || state.loading || draftNew,
              onClick: () => {
                setThemePickerOpen(false);
                setBranchManageId(null);
                setDeleteTarget(null);
                setActionError(null);
                setOrganizeOpen(true);
              },
            },
            h(Icon, { name: "more", size: 17 }),
            archivedCount > 0
              ? h(
                  "span",
                  { className: "inq-count-badge", "aria-hidden": true },
                  archivedCount > 9 ? "9+" : String(archivedCount),
                )
              : null,
          ),
          h(
            "button",
            {
              ref: themeButtonRef,
              type: "button",
              className: "inq-icon-btn inq-theme-trigger",
              title: tr("themeButton"),
              "aria-label": tr("themeButton"),
              "aria-haspopup": "dialog",
              "aria-expanded": themePickerOpen,
              "data-active": activeTheme.accent ? "true" : undefined,
              "data-inquiry-theme-button": "",
              onClick: () => {
                setOrganizeOpen(false);
                setBranchManageId(null);
                setDeleteTarget(null);
                setThemePickerOpen((open) => !open);
              },
            },
            h(Icon, { name: "palette", size: 16 }),
          ),
        ),
      );

      const side = hasTree && !state.loading && !loadError
        ? h(
            "aside",
            { className: "inq-side", "aria-label": tr("sideEyebrow") },
            h(
              "div",
              { className: "inq-side-head" },
              h("div", { className: "inq-eyebrow" }, tr("sideEyebrow")),
              h("p", { className: "inq-side-sub" }, tr("sideSub")),
            ),
            h(
              "div",
              { className: "inq-tree-scroll", ref: treeScrollRef },
              h(
                "ul",
                { className: "inq-branch-tree", role: "tree", "aria-label": tr("sideEyebrow") },
                h(TreeBranch, {
                  tree,
                  nodeId: tree.rootId,
                  selectedId: showOnboarding ? null : selectedId,
                  t: slotT,
                  disabled: busy !== null,
                  onSelect: selectNode,
                  onManage: (nodeId) => {
                    if (busy) return;
                    setThemePickerOpen(false);
                    setOrganizeOpen(false);
                    setDeleteTarget(null);
                    setActionError(null);
                    setBranchManageId(nodeId);
                  },
                }),
              ),
            ),
            h(
              "div",
              { className: "inq-side-foot" },
              h(Icon, { name: "branch", size: 13 }),
              `${visibleCount} ${visibleCount === 1 ? tr("nodeUnit") : tr("nodesUnit")}`,
              archivedBranches.length > 0
                ? h(
                    "button",
                    {
                      type: "button",
                      className: "inq-side-archived",
                      disabled: busy !== null,
                      onClick: () => {
                        setActionError(null);
                        setOrganizeOpen(true);
                      },
                    },
                    `${tr("archivedTitle")} ${archivedBranches.length}`,
                  )
                : null,
            ),
          )
        : null;

      const themePicker = themePickerOpen
        ? h(
            "div",
            {
              className: "inq-theme-pop",
              ref: themePopRef,
              role: "dialog",
              "aria-label": tr("themeTitle"),
              "data-inquiry-theme-picker": "",
            },
            h(
              "div",
              { className: "inq-theme-pop-head" },
              h(
                "div",
                null,
                h("div", { className: "inq-eyebrow" }, tr("themeEyebrow")),
                h("h3", { className: "inq-theme-title" }, tr("themeTitle")),
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "inq-icon-btn",
                  title: tr("closeThemes"),
                  "aria-label": tr("closeThemes"),
                  onClick: () => setThemePickerOpen(false),
                },
                h(Icon, { name: "x", size: 14 }),
              ),
            ),
            h("p", { className: "inq-theme-sub" }, tr("themeSub")),
            h(
              "div",
              { className: "inq-appearance-block" },
              h("div", { className: "inq-appearance-label" }, tr("appearanceLabel")),
              h(
                "div",
                {
                  className: "inq-mode-switch",
                  role: "group",
                  "aria-label": tr("appearanceLabel"),
                },
                THEME_MODE_OPTIONS.map((mode) =>
                  h(
                    "button",
                    {
                      key: mode.id,
                      type: "button",
                      className: "inq-mode-option",
                      "aria-pressed": activeMode === mode.id,
                      "data-inq-mode-option": mode.id,
                      onClick: () => chooseMode(mode.id),
                    },
                    tr(mode.labelKey),
                  ),
                ),
              ),
            ),
            h(
              "div",
              { className: "inq-appearance-block inq-highlight-row" },
              h(
                "div",
                { className: "inq-highlight-copy" },
                h("div", { className: "inq-appearance-label" }, tr("codeHighlightLabel")),
                h("div", { className: "inq-appearance-hint" }, tr("codeHighlightHint")),
              ),
              h(
                "button",
                {
                  type: "button",
                  role: "switch",
                  "aria-checked": codeHighlightOn,
                  "aria-label": tr("codeHighlightLabel"),
                  className: "inq-switch",
                  "data-inq-code-highlight-toggle": "",
                  onClick: () => chooseCodeHighlight(!codeHighlightOn),
                },
                h(
                  "span",
                  { className: "inq-switch-track", "aria-hidden": true },
                  h("span", { className: "inq-switch-thumb" }),
                ),
                h(
                  "span",
                  { className: "inq-switch-state" },
                  codeHighlightOn ? tr("on") : tr("off"),
                ),
              ),
            ),
            h(
              "div",
              {
                className: "inq-theme-grid",
                role: "radiogroup",
                "aria-label": tr("themeTitle"),
              },
              THEME_PRESETS.map((theme) => {
                const current = theme.id === activeTheme.id;
                return h(
                  "button",
                  {
                    key: theme.id,
                    type: "button",
                    role: "radio",
                    "aria-checked": current,
                    className: `inq-theme-option${current ? " inq-theme-option-active" : ""}`,
                    title: tr(theme.labelKey),
                    "data-inq-theme-option": theme.id,
                    onClick: () => {
                      chooseTheme(theme.id);
                      setThemePickerOpen(false);
                    },
                  },
                  h("span", {
                    className: "inq-theme-swatch",
                    "aria-hidden": true,
                    style: { "--swatch-a": theme.swatchA, "--swatch-b": theme.swatchB },
                  }),
                  h("span", { className: "inq-theme-option-label" }, tr(theme.labelKey)),
                );
              }),
            ),
            h("p", { className: "inq-theme-foot" }, tr("themeSaved")),
          )
        : null;

      const dialogError = actionError ? h(ErrorLine, { t: slotT }, actionError) : null;
      const closeDialogButton = (onClick) =>
        h(
          "button",
          {
            type: "button",
            className: "inq-icon-btn",
            title: tr("closeDialog"),
            "aria-label": tr("closeDialog"),
            onClick,
          },
          h(Icon, { name: "x", size: 14 }),
        );

      const branchDialog = branchManageNode
        ? h(
            "div",
            {
              className: "inq-overlay",
              "data-inquiry-branch-dialog": "",
              onMouseDown: (event) => {
                if (event.target === event.currentTarget && !busy) setBranchManageId(null);
              },
            },
            h(
              "div",
              {
                className: "inq-dialog",
                role: "dialog",
                "aria-modal": "true",
                "aria-label": tr("branchManageTitle"),
              },
              h(
                "div",
                { className: "inq-dialog-head" },
                h("h2", { className: "inq-dialog-title" }, tr("branchManageTitle")),
                closeDialogButton(() => {
                  if (!busy) setBranchManageId(null);
                }),
              ),
              h(
                "p",
                { className: "inq-dialog-target" },
                h("strong", null, branchManageNode.term),
                " · ",
                branchManageNode.question,
              ),
              h("p", { className: "inq-dialog-sub" }, tr("branchManageSub")),
              dialogError,
              h(
                "div",
                { className: "inq-dialog-actions" },
                h(
                  "button",
                  {
                    type: "button",
                    className: "inq-btn",
                    disabled: busy !== null,
                    onClick: async () => {
                      const ok = await runNodeAction(
                        "archive-node",
                        branchManageNode.id,
                        branchManageNode.parentId,
                      );
                      if (ok) setBranchManageId(null);
                    },
                  },
                  busy === "manage" ? tr("working") : tr("archiveBranch"),
                ),
                h(
                  "button",
                  {
                    type: "button",
                    className: "inq-btn inq-btn-danger",
                    disabled: busy !== null,
                    onClick: () => {
                      setActionError(null);
                      setDeleteTarget({
                        kind: "node",
                        treeId: tree.id,
                        nodeId: branchManageNode.id,
                        parentId: branchManageNode.parentId,
                        label: branchManageNode.question,
                        count: subtreeNodeCount(tree, branchManageNode.id),
                      });
                    },
                  },
                  tr("deleteBranch"),
                ),
              ),
            ),
          )
        : null;

      const archiveTreeRow = (item) =>
        h(
          "div",
          { className: "inq-archive-item", key: item.id },
          h(
            "div",
            { className: "inq-archive-item-copy" },
            h("span", { className: "inq-archive-item-title" }, item.title),
            h(
              "span",
              { className: "inq-archive-item-meta" },
              `${item.nodeCount} ${item.nodeCount === 1 ? tr("nodeUnit") : tr("nodesUnit")}`,
            ),
          ),
          h(
            "div",
            { className: "inq-archive-item-actions" },
            h(
              "button",
              {
                type: "button",
                className: "inq-btn inq-btn-small",
                disabled: busy !== null,
                onClick: async () => {
                  const ok = await runTreeAction("restore-tree", item.id);
                  if (ok) setOrganizeOpen(false);
                },
              },
              tr("restore"),
            ),
            h(
              "button",
              {
                type: "button",
                className: "inq-btn inq-btn-small inq-btn-danger",
                disabled: busy !== null,
                onClick: () => {
                  setActionError(null);
                  setDeleteTarget({
                    kind: "tree",
                    treeId: item.id,
                    label: item.title,
                  });
                },
              },
              tr("deleteAction"),
            ),
          ),
        );

      const archiveBranchRow = (node) =>
        h(
          "div",
          { className: "inq-archive-item", key: node.id },
          h(
            "div",
            { className: "inq-archive-item-copy" },
            h(
              "span",
              { className: "inq-archive-item-title" },
              h("strong", null, node.term),
              " · ",
              node.question,
            ),
            h(
              "span",
              { className: "inq-archive-item-meta" },
              `${subtreeNodeCount(tree, node.id)} ${
                subtreeNodeCount(tree, node.id) === 1 ? tr("nodeUnit") : tr("nodesUnit")
              }`,
            ),
          ),
          h(
            "div",
            { className: "inq-archive-item-actions" },
            h(
              "button",
              {
                type: "button",
                className: "inq-btn inq-btn-small",
                disabled: busy !== null,
                onClick: async () => {
                  const ok = await runNodeAction("restore-node", node.id, node.parentId);
                  if (ok) setOrganizeOpen(false);
                },
              },
              tr("restore"),
            ),
            h(
              "button",
              {
                type: "button",
                className: "inq-btn inq-btn-small inq-btn-danger",
                disabled: busy !== null,
                onClick: () => {
                  setActionError(null);
                  setDeleteTarget({
                    kind: "node",
                    treeId: tree.id,
                    nodeId: node.id,
                    parentId: node.parentId,
                    label: node.question,
                    count: subtreeNodeCount(tree, node.id),
                  });
                },
              },
              tr("deleteAction"),
            ),
          ),
        );

      const organizeDialog = organizeOpen
        ? h(
            "div",
            {
              className: "inq-overlay",
              "data-inquiry-organize-dialog": "",
              onMouseDown: (event) => {
                if (event.target === event.currentTarget && !busy) setOrganizeOpen(false);
              },
            },
            h(
              "div",
              {
                className: "inq-dialog",
                role: "dialog",
                "aria-modal": "true",
                "aria-label": tr("organizeTitle"),
              },
              h(
                "div",
                { className: "inq-dialog-head" },
                h("h2", { className: "inq-dialog-title" }, tr("organizeTitle")),
                closeDialogButton(() => {
                  if (!busy) setOrganizeOpen(false);
                }),
              ),
              h("p", { className: "inq-dialog-sub" }, tr("organizeSub")),
              dialogError,
              hasTree && !draftNew
                ? h(
                    "section",
                    { className: "inq-manage-section inq-manage-first" },
                    h("div", { className: "inq-manage-section-title" }, tr("currentTreeLabel")),
                    h("p", { className: "inq-manage-tree-title" }, tree.title),
                    h(
                      "div",
                      { className: "inq-dialog-actions inq-dialog-actions-left" },
                      h(
                        "button",
                        {
                          type: "button",
                          className: "inq-btn",
                          disabled: busy !== null,
                          onClick: async () => {
                            await runTreeAction("archive-tree", tree.id);
                          },
                        },
                        busy === "manage" ? tr("working") : tr("archiveTree"),
                      ),
                      h(
                        "button",
                        {
                          type: "button",
                          className: "inq-btn inq-btn-danger",
                          disabled: busy !== null,
                          onClick: () => {
                            setActionError(null);
                            setDeleteTarget({ kind: "tree", treeId: tree.id, label: tree.title });
                          },
                        },
                        tr("deleteTree"),
                      ),
                    ),
                  )
                : null,
              archivedCount > 0
                ? h(
                    "section",
                    { className: "inq-manage-section" },
                    h(
                      "h3",
                      { className: "inq-manage-section-title" },
                      tr("archivedTitle"),
                    ),
                    archivedTrees.length > 0
                      ? h(
                          "div",
                          { className: "inq-archive-group" },
                          h(
                            "div",
                            { className: "inq-manage-section-title" },
                            tr("archivedTreesLabel"),
                          ),
                          h(
                            "div",
                            { className: "inq-archive-list" },
                            archivedTrees.map(archiveTreeRow),
                          ),
                        )
                      : null,
                    archivedBranches.length > 0
                      ? h(
                          "div",
                          { className: "inq-archive-group" },
                          h(
                            "div",
                            { className: "inq-manage-section-title" },
                            tr("archivedBranchesLabel"),
                          ),
                          h(
                            "div",
                            { className: "inq-archive-list" },
                            archivedBranches.map(archiveBranchRow),
                          ),
                        )
                      : null,
                  )
                : h("p", { className: "inq-manage-empty" }, tr("archivedEmpty")),
              h("p", { className: "inq-manage-note" }, tr("archiveNote")),
              h(
                "div",
                { className: "inq-dialog-actions inq-dialog-actions-end" },
                h(
                  "button",
                  {
                    type: "button",
                    className: "inq-btn",
                    disabled: busy !== null,
                    onClick: () => setOrganizeOpen(false),
                  },
                  tr("closeDialog"),
                ),
              ),
            ),
          )
        : null;

      const deleteDialog = deleteTarget
        ? h(
            "div",
            {
              className: "inq-overlay inq-overlay-confirm",
              "data-inquiry-delete-dialog": "",
              onMouseDown: (event) => {
                if (event.target === event.currentTarget && !busy) setDeleteTarget(null);
              },
            },
            h(
              "div",
              {
                className: "inq-dialog",
                role: "alertdialog",
                "aria-modal": "true",
                "aria-label": tr(
                  deleteTarget.kind === "tree" ? "deleteTreeTitle" : "deleteBranchTitle",
                ),
              },
              h(
                "div",
                { className: "inq-dialog-head" },
                h(
                  "h2",
                  { className: "inq-dialog-title" },
                  tr(deleteTarget.kind === "tree" ? "deleteTreeTitle" : "deleteBranchTitle"),
                ),
                closeDialogButton(() => {
                  if (!busy) setDeleteTarget(null);
                }),
              ),
              h("p", { className: "inq-dialog-target" }, deleteTarget.label),
              h(
                "p",
                { className: "inq-dialog-sub" },
                tr(deleteTarget.kind === "tree" ? "deleteTreeBody" : "deleteBranchBody"),
              ),
              dialogError,
              h(
                "div",
                { className: "inq-dialog-actions" },
                h(
                  "button",
                  {
                    type: "button",
                    className: "inq-btn",
                    disabled: busy !== null,
                    onClick: () => setDeleteTarget(null),
                  },
                  tr("cancel"),
                ),
                h(
                  "button",
                  {
                    type: "button",
                    className: "inq-btn inq-btn-danger inq-btn-danger-solid",
                    disabled: busy !== null,
                    onClick: async () => {
                      const target = deleteTarget;
                      if (!target) return;
                      const ok =
                        target.kind === "tree"
                          ? await runTreeAction("delete-tree", target.treeId)
                          : await runNodeAction("delete-node", target.nodeId, target.parentId);
                      if (ok) {
                        setDeleteTarget(null);
                        setBranchManageId(null);
                      }
                    },
                  },
                  busy === "manage"
                    ? tr("working")
                    : tr(
                        deleteTarget.kind === "tree"
                          ? "deleteTreeConfirm"
                          : "deleteBranchConfirm",
                      ),
                ),
              ),
            ),
          )
        : null;

      return h(
        React.Fragment,
        null,
        h("style", null, CSS),
        h("link", {
          rel: "stylesheet",
          href: `${KATEX_BASE}/katex.min.css`,
          "data-inquiry-katex-css": "",
        }),
        h(
          "div",
          {
            className: "inq-theme-root",
            "data-inq-theme": activeTheme.id,
            "data-inq-mode": activeMode,
            style: themeScopeStyle(activeTheme, activeMode),
          },
          h(
            "section",
            {
              className: "inq-panel",
              role: "region",
              "aria-label": tr("dialogAria"),
              "data-inquiry-panel": "",
              "data-inq-mode": activeMode,
              style: panelThemeStyle(activeTheme, activeMode),
            },
            header,
            themePicker,
            branchDialog,
            organizeDialog,
            deleteDialog,
            h(
              "div",
              { className: `inq-body${showOnboarding && !hasTree ? " inq-body-onboarding" : ""}` },
              side,
              h("main", { className: "inq-main" }, bodyContent),
            ),
          ),
        ),
      );
    }

    function InquiryLauncher(props) {
      const tr = makeTranslator(props.t);
      const [activeTheme, , activeMode] = useInquiryTheme();
      return h(
        React.Fragment,
        null,
        h("style", null, CSS),
        h(
          "div",
          {
            className: "inq-dock",
            "data-inq-themed": activeTheme.accent ? "true" : undefined,
            "data-inq-theme": activeTheme.id,
            style: activeTheme.accent ? { "--inq-accent": activeTheme.accent } : undefined,
          },
          h(
            "button",
            {
              type: "button",
              className: "inq-launcher",
              "data-inq-themed": activeTheme.accent ? "true" : undefined,
              "data-inq-mode": activeMode,
              style: launcherModeStyle(activeMode),
              title: tr("launcherHint"),
              "data-inquiry-launcher": "",
              onClick: () => props.onOpen(),
            },
            h(Icon, { name: "branch", size: 15, strokeWidth: 1.9 }),
            h("span", null, tr("launcher")),
            h(Icon, { name: "arrowUpRight", size: 11, strokeWidth: 1.7 }),
          ),
        ),
      );
    }

    function InquiryHeroLauncher(props) {
      const tr = makeTranslator(props.t);
      const [activeTheme, , activeMode] = useInquiryTheme();
      return h(
        React.Fragment,
        null,
        h("style", null, CSS),
        h(
          "button",
          {
            type: "button",
            className: "inq-launcher inq-hero-launcher",
            title: tr("launcherHint"),
            "aria-label": tr("launcherHint"),
            "data-inq-themed": activeTheme.accent ? "true" : undefined,
            "data-inq-theme": activeTheme.id,
            "data-inq-mode": activeMode,
            "data-inquiry-hero-launcher": "",
            style: {
              ...(activeTheme.accent ? { "--inq-accent": activeTheme.accent } : {}),
              ...(launcherModeStyle(activeMode) ?? {}),
            },
            onClick: () => props.onOpen(),
          },
          h(Icon, { name: "branch", size: 15, strokeWidth: 1.9 }),
          h("span", null, tr("launcher")),
          h(Icon, { name: "arrowUpRight", size: 11, strokeWidth: 1.7 }),
        ),
      );
    }

    const CODE_SYNTAX_PALETTES = {
      light: {
        keyword: "#cf222e",
        title: "#8250df",
        string: "#0a3069",
        number: "#0550ae",
        comment: "#6e7781",
        type: "#953800",
        name: "#116329",
        attr: "#0550ae",
        meta: "#8250df",
        addition: "#116329",
        additionBg: "rgba(46, 160, 67, 0.12)",
        deletion: "#82071e",
        deletionBg: "rgba(248, 81, 73, 0.12)",
      },
      dark: {
        keyword: "#ff7b72",
        title: "#d2a8ff",
        string: "#a5d6ff",
        number: "#79c0ff",
        comment: "#8b949e",
        type: "#ffa657",
        name: "#7ee787",
        attr: "#79c0ff",
        meta: "#d2a8ff",
        addition: "#aff5b4",
        additionBg: "rgba(46, 160, 67, 0.15)",
        deletion: "#ffdcd7",
        deletionBg: "rgba(248, 81, 73, 0.15)",
      },
    };
    function codeSyntaxVars(palette) {
      return [
        `--inq-code-keyword:${palette.keyword}`,
        `--inq-code-title:${palette.title}`,
        `--inq-code-string:${palette.string}`,
        `--inq-code-number:${palette.number}`,
        `--inq-code-comment:${palette.comment}`,
        `--inq-code-type:${palette.type}`,
        `--inq-code-name:${palette.name}`,
        `--inq-code-attr:${palette.attr}`,
        `--inq-code-meta:${palette.meta}`,
        `--inq-code-addition:${palette.addition}`,
        `--inq-code-addition-bg:${palette.additionBg}`,
        `--inq-code-deletion:${palette.deletion}`,
        `--inq-code-deletion-bg:${palette.deletionBg}`,
      ].join(";");
    }
    const CODE_SYNTAX_CSS = `
.inq-code-block{${codeSyntaxVars(CODE_SYNTAX_PALETTES.light)}}
.inq-theme-root[data-inq-mode="dark"] .inq-code-block,
body[data-ds-dark-theme] .inq-theme-root[data-inq-mode="auto"] .inq-code-block{${codeSyntaxVars(CODE_SYNTAX_PALETTES.dark)}}
.inq-code-block .hljs-keyword,.inq-code-block .hljs-selector-tag,.inq-code-block .hljs-literal,.inq-code-block .hljs-doctag{color:var(--inq-code-keyword)}
.inq-code-block .hljs-title,.inq-code-block .hljs-section,.inq-code-block .hljs-selector-id{color:var(--inq-code-title)}
.inq-code-block .hljs-string,.inq-code-block .hljs-regexp{color:var(--inq-code-string)}
.inq-code-block .hljs-number,.inq-code-block .hljs-symbol,.inq-code-block .hljs-bullet{color:var(--inq-code-number)}
.inq-code-block .hljs-comment,.inq-code-block .hljs-quote{color:var(--inq-code-comment);font-style:italic}
.inq-code-block .hljs-type,.inq-code-block .hljs-built_in,.inq-code-block .hljs-builtin-name{color:var(--inq-code-type)}
.inq-code-block .hljs-name,.inq-code-block .hljs-selector-class,.inq-code-block .hljs-selector-pseudo,.inq-code-block .hljs-selector-attr{color:var(--inq-code-name)}
.inq-code-block .hljs-attr,.inq-code-block .hljs-attribute,.inq-code-block .hljs-variable,.inq-code-block .hljs-template-variable,.inq-code-block .hljs-property{color:var(--inq-code-attr)}
.inq-code-block .hljs-meta{color:var(--inq-code-meta)}
.inq-code-block .hljs-addition{color:var(--inq-code-addition);background:var(--inq-code-addition-bg)}
.inq-code-block .hljs-deletion{color:var(--inq-code-deletion);background:var(--inq-code-deletion-bg)}
.inq-code-block .hljs-link{text-decoration:underline}
.inq-code-block .hljs-emphasis{font-style:italic}
.inq-code-block .hljs-strong{font-weight:650}
`;

    const CSS = `
.inq-dock{display:flex;align-items:center;justify-content:flex-end;flex:0 1 auto;width:auto;max-width:100%;min-width:0;padding:0;box-sizing:border-box}
.inq-dock *,.inq-panel *{box-sizing:border-box}
.inq-launcher{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;gap:5px;height:25px;padding:0 8px 0 7px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:500;line-height:1;cursor:pointer;transition:border-color .16s ease,background .16s ease,color .16s ease,transform .16s ease}
.inq-launcher:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary)}
.inq-launcher:active{transform:translateY(1px)}
.inq-launcher[data-inq-themed="true"]{border-color:color-mix(in srgb,var(--inq-accent) 38%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--inq-accent) 10%,var(--dsw-alias-bg-layer-1));color:color-mix(in srgb,var(--inq-accent) 68%,var(--dsw-alias-label-primary))}
.inq-launcher[data-inq-themed="true"]:hover{border-color:var(--inq-accent);background:color-mix(in srgb,var(--inq-accent) 17%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary)}
.inq-hero-launcher{flex:0 0 auto;height:28px;padding:0 9px;font-size:12px}
.inq-theme-root{display:flex;flex:1 1 auto;width:100%;height:100%;min-width:0;min-height:0}
.inq-panel{position:relative;width:100%;height:100%;min-width:0;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);overflow:hidden;font-family:inherit;isolation:isolate;container-type:inline-size;container-name:inq-panel;animation:inq-fade .18s ease-out}
.inq-panel button,.inq-panel input,.inq-panel textarea,.inq-panel select{font-family:inherit}
.inq-panel button:focus-visible,.inq-panel select:focus-visible,.inq-panel textarea:focus-visible,.inq-launcher:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.inq-panel button:disabled,.inq-panel select:disabled{opacity:.48;cursor:not-allowed;transform:none}
.inq-panel ::selection{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 28%,transparent)}
.inq-header{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:62px;padding:11px 14px 11px 16px;border-bottom:1px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 52%,var(--dsw-alias-bg-base))}
.inq-brand{display:flex;align-items:center;gap:10px;min-width:0}
.inq-brand-mark{width:34px;height:34px;flex:0 0 auto;border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.inq-brand-copy{min-width:0}
.inq-title{font-size:15px;font-weight:670;line-height:1.25;margin:0;letter-spacing:.01em;color:var(--dsw-alias-label-primary)}
.inq-subtitle{font-size:11.5px;line-height:1.4;margin:3px 0 0;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.inq-header-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto}
.inq-theme-trigger{color:var(--dsw-alias-label-secondary)}
.inq-theme-trigger[data-active="true"]{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.inq-theme-trigger[aria-expanded="true"]{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent)}
.inq-organize-trigger{position:relative}
.inq-count-badge{position:absolute;top:1px;right:0;min-width:14px;height:14px;padding:0 3px;border-radius:999px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:9px;font-weight:700;line-height:14px;text-align:center;pointer-events:none}
.inq-theme-pop{position:absolute;top:54px;right:12px;z-index:12;width:300px;max-width:calc(100% - 16px);max-height:calc(100% - 68px);overflow:auto;padding:13px 13px 11px;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-overlay);box-shadow:0 18px 46px color-mix(in srgb,var(--dsw-alias-state-idle-primary) 42%,transparent),0 2px 8px color-mix(in srgb,var(--dsw-alias-state-idle-primary) 20%,transparent);animation:inq-rise .18s ease-out}
.inq-theme-pop-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
.inq-theme-title{margin:4px 0 0;font-size:15px;font-weight:670;line-height:1.35;color:var(--dsw-alias-label-primary)}
.inq-theme-sub{margin:5px 0 11px;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.inq-appearance-block{margin:0 0 11px}
.inq-appearance-label{font-size:11px;line-height:1.4;font-weight:620;color:var(--dsw-alias-label-secondary)}
.inq-appearance-hint{margin-top:2px;font-size:10.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.inq-mode-switch{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin-top:5px;padding:3px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 55%,transparent)}
.inq-mode-option{appearance:none;-webkit-appearance:none;min-width:0;min-height:25px;padding:3px 4px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10.5px;line-height:1.3;white-space:nowrap;cursor:pointer;transition:background .15s ease,color .15s ease}
.inq-mode-option:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.inq-mode-option[aria-pressed="true"]{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:620}
.inq-highlight-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px;padding:8px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 42%,transparent)}
.inq-highlight-copy{min-width:0}
.inq-switch{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;gap:5px;flex:0 0 auto;padding:2px;border:0;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10px;line-height:1;cursor:pointer}
.inq-switch-track{position:relative;display:inline-block;width:28px;height:16px;flex:0 0 auto;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 22%,transparent);transition:background .15s ease,border-color .15s ease}
.inq-switch-thumb{position:absolute;top:2px;left:2px;width:10px;height:10px;border-radius:50%;background:var(--dsw-alias-label-primary);transition:transform .15s ease}
.inq-switch[aria-checked="true"]{color:var(--dsw-alias-label-primary)}
.inq-switch[aria-checked="true"] .inq-switch-track{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary)}
.inq-switch[aria-checked="true"] .inq-switch-thumb{background:var(--dsw-alias-bg-base);transform:translateX(12px)}
.inq-switch-state{min-width:13px;text-align:left}
.inq-theme-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
.inq-theme-option{appearance:none;-webkit-appearance:none;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;padding:9px 3px 7px;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;line-height:1.3;cursor:pointer;transition:background .15s ease,border-color .15s ease,color .15s ease}
.inq-theme-option:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.inq-theme-option-active{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent);color:var(--dsw-alias-label-primary)}
.inq-theme-swatch{display:block;width:32px;height:32px;flex:0 0 auto;border-radius:50%;background:linear-gradient(135deg,var(--swatch-a) 0 50%,var(--swatch-b) 50% 100%);border:1px solid color-mix(in srgb,var(--swatch-a) 45%,var(--dsw-alias-border-l2));transition:box-shadow .15s ease,transform .15s ease}
.inq-theme-option:hover .inq-theme-swatch{transform:scale(1.05)}
.inq-theme-option-active .inq-theme-swatch{box-shadow:0 0 0 2px var(--dsw-alias-bg-overlay),0 0 0 4px var(--dsw-alias-brand-primary)}
.inq-theme-option-label{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;font-weight:560}
.inq-theme-foot{margin:10px 0 0;color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.5}
.inq-select{height:30px;max-width:185px;min-width:74px;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.2;text-overflow:ellipsis;cursor:pointer}
.inq-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:0 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12.5px;font-weight:520;line-height:1.2;white-space:nowrap;cursor:pointer;transition:border-color .15s ease,background .15s ease,color .15s ease,transform .15s ease}
.inq-btn:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1))}
.inq-btn:active:not(:disabled){transform:translateY(1px)}
.inq-btn-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:620}
.inq-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 86%,var(--dsw-alias-label-primary));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 86%,var(--dsw-alias-label-primary))}
.inq-btn-header{height:30px;min-height:30px;padding:0 10px;border-radius:8px;font-size:12px}
.inq-btn-small{min-height:28px;padding:0 9px;font-size:12px}
.inq-icon-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;flex:0 0 auto;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background .15s ease,color .15s ease}
.inq-icon-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent);color:var(--dsw-alias-label-primary)}
.inq-body{display:flex;flex:1;min-height:0;min-width:0}
.inq-side{flex:0 0 280px;width:280px;min-height:0;display:flex;flex-direction:column;border-right:1px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 62%,var(--dsw-alias-bg-layer-1))}
.inq-side-head{flex:0 0 auto;padding:15px 16px 7px;display:flex;flex-direction:column;gap:5px}
.inq-eyebrow{font-size:10.5px;font-weight:680;letter-spacing:.09em;text-transform:uppercase;color:var(--dsw-alias-label-secondary);line-height:1.3}
.inq-side-sub{margin:0;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.inq-tree-scroll{flex:1;min-height:0;overflow:auto;padding:5px 10px 18px 12px;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent}
.inq-branch-tree,.inq-children{list-style:none;margin:0;padding:0}
.inq-tree-li{position:relative}
.inq-tree-row{display:flex;align-items:flex-start;gap:1px;min-width:0}
.inq-tree-row .inq-tree-node{width:auto;flex:1 1 auto;min-width:0}
.inq-node-more{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:25px;height:28px;margin-top:1px;padding:0;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;opacity:.68;transition:background .15s ease,color .15s ease,opacity .15s ease}
.inq-node-more:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent);color:var(--dsw-alias-label-primary);opacity:1}
.inq-node-more:focus-visible{opacity:1}
.inq-children{margin:3px 0 1px 10px;padding-left:13px;border-left:1px solid var(--dsw-alias-border-l2);display:flex;flex-direction:column;gap:3px}
.inq-tree-node{appearance:none;-webkit-appearance:none;display:flex;align-items:flex-start;gap:7px;width:100%;padding:7px 8px;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--dsw-alias-label-secondary);text-align:left;cursor:pointer;line-height:1.45;transition:background .15s ease,border-color .15s ease,color .15s ease}
.inq-tree-node:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.inq-tree-node-active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1));color:var(--dsw-alias-label-primary)}
.inq-node-dot{width:7px;height:7px;flex:0 0 auto;margin-top:4px;border-radius:50%;background:var(--dsw-alias-border-l2);transition:background .15s ease,box-shadow .15s ease}
.inq-tree-node-active .inq-node-dot{background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent)}
.inq-node-text{min-width:0;flex:1;display:flex;flex-direction:column;gap:1px}
.inq-node-kicker{font-size:10.5px;line-height:1.4;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.9}
.inq-node-title{font-size:12.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.inq-side-foot{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:10px 16px;border-top:1px solid var(--dsw-alias-border-l1);font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.inq-side-archived{appearance:none;-webkit-appearance:none;margin-left:auto;padding:2px 5px;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:11px;line-height:1.4;cursor:pointer}
.inq-side-archived:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent)}
.inq-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base)}
.inq-reader{flex:1;min-height:0;overflow:auto;scroll-behavior:smooth;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent}
.inq-reader-scroll{padding:19px 25px 32px}
.inq-crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:2px 3px;margin:0 0 17px;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.inq-crumb{appearance:none;-webkit-appearance:none;max-width:170px;padding:2px 5px;border:0;border-radius:5px;background:transparent;color:inherit;font:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.inq-crumb:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)}
.inq-crumb-current{color:var(--dsw-alias-label-primary);font-weight:620}
.inq-crumb-sep{opacity:.48;padding:0 1px}
.inq-node-heading{margin:0 0 14px}
.inq-context{display:inline-flex;align-items:center;gap:5px;padding:3px 8px 3px 7px;border-radius:999px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);font-size:11px;font-weight:650;line-height:1.35}
.inq-question{margin:10px 0 0;font-size:clamp(19px,2.2vw,23px);line-height:1.38;font-weight:670;letter-spacing:-.012em;overflow-wrap:anywhere;text-wrap:balance;color:var(--dsw-alias-label-primary)}
.inq-question-line{display:block}
.inq-question-line+.inq-question-line{margin-top:3px}
.inq-answer{font-size:14.5px;line-height:1.88;letter-spacing:.006em;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--dsw-alias-label-primary)}
.inq-math-inline{display:inline;padding:0 1px;white-space:normal}
.inq-math-inline .katex{font-size:1.08em;color:inherit}
.inq-math-display{margin:12px 0;padding:9px 12px;overflow-x:auto;overflow-y:hidden;text-align:center;white-space:normal;border:1px solid color-mix(in srgb,var(--dsw-alias-border-l1) 72%,transparent);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 42%,var(--dsw-alias-bg-base));scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent}
.inq-math-display .katex-display{margin:0}
.inq-math-display .katex{font-size:1.13em;color:inherit}
.inq-math-source{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.93em;overflow-wrap:anywhere;white-space:pre-wrap}
.inq-math-source-display{display:block;margin:10px 0;padding:9px 11px;white-space:pre-wrap;overflow-x:auto}
.inq-code-block{margin:12px 0;border:1px solid color-mix(in srgb,var(--dsw-alias-border-l1) 68%,var(--dsw-alias-border-l2));border-radius:11px;overflow:hidden;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 56%,var(--dsw-alias-bg-base));white-space:normal}
.inq-code-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:25px;padding:4px 11px;border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.4;letter-spacing:.05em;text-transform:uppercase}
.inq-code-lang{font-weight:660}
.inq-code-pre{margin:0;padding:11px 12px 12px;overflow-x:auto;border:0;border-radius:0;background:transparent;color:var(--dsw-alias-label-primary);font-family:var(--ds-font-family-code,ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",monospace);font-size:12px;line-height:1.62;white-space:pre;tab-size:2;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent}
.inq-code-pre code{display:block;font:inherit;white-space:inherit;background:transparent}
${CODE_SYNTAX_CSS}
.inq-term{appearance:none;-webkit-appearance:none;display:inline;margin:0 1px;padding:1px 5px 2px;border:0;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary);font:inherit;font-weight:640;line-height:inherit;text-decoration:underline;text-decoration-style:dotted;text-decoration-thickness:1px;text-underline-offset:2px;white-space:normal;cursor:pointer;box-decoration-break:clone;-webkit-box-decoration-break:clone;transition:background .15s ease,box-shadow .15s ease}
.inq-term:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 21%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 27%,transparent)}
.inq-term:disabled{cursor:wait;opacity:.78}
.inq-term-hint{display:flex;align-items:flex-start;gap:6px;margin-top:15px;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.inq-term-hint svg{margin-top:2px;color:var(--dsw-alias-brand-primary);opacity:.85}
.inq-composer{margin-top:22px;padding:15px 15px 14px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 34%,var(--dsw-alias-border-l1));border-radius:14px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 68%,var(--dsw-alias-bg-layer-1));animation:inq-rise .2s ease-out;scroll-margin:18px}
.inq-composer-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.inq-composer-title{margin:4px 0 0;font-size:15.5px;font-weight:670;line-height:1.48;letter-spacing:-.005em;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.inq-composer-sub{margin:4px 0 12px;font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary)}
.inq-options{display:flex;flex-direction:column;gap:7px}
.inq-option{appearance:none;-webkit-appearance:none;display:flex;align-items:flex-start;gap:10px;width:100%;padding:10px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;font-weight:500;line-height:1.55;text-align:left;cursor:pointer;transition:border-color .15s ease,background .15s ease,box-shadow .15s ease}
.inq-option:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 56%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,var(--dsw-alias-bg-layer-1))}
.inq-option[aria-checked="true"]{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1));box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,transparent)}
.inq-check{width:17px;height:17px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;margin-top:1px;border:1.5px solid var(--dsw-alias-border-l2);border-radius:5px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-bg-base);transition:background .15s ease,border-color .15s ease}
.inq-option[aria-checked="true"] .inq-check,.inq-other-checked .inq-check{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.inq-option-text{min-width:0;flex:1;overflow-wrap:anywhere}
.inq-custom-list{display:flex;flex-direction:column;gap:7px;margin-top:8px}
.inq-other{display:flex;align-items:center;gap:9px;width:100%;margin:0;padding:8px 11px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 75%,transparent);cursor:text;transition:border-color .15s ease,box-shadow .15s ease}
.inq-other:focus-within,.inq-other-checked{border-color:var(--dsw-alias-brand-primary);border-style:solid}
.inq-other:focus-within{box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 19%,transparent)}
.inq-other input{flex:1;min-width:0;padding:4px 0;border:0;outline:0;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.5}
.inq-other input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.82}
.inq-other-label{flex:0 0 auto;font-size:10.5px;font-weight:600;color:var(--dsw-alias-label-secondary);padding:2px 6px;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 10%,transparent)}
.inq-other-remove{appearance:none;-webkit-appearance:none;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background .15s ease,color .15s ease}
.inq-other-remove:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);color:var(--dsw-alias-state-error-primary)}
.inq-add-other{appearance:none;-webkit-appearance:none;display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:34px;margin-top:7px;padding:0 10px;border:1px dashed var(--dsw-alias-border-l2);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 45%,transparent);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:520;line-height:1.3;cursor:pointer;transition:border-color .15s ease,background .15s ease,color .15s ease}
.inq-add-other:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 48%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.inq-composer-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:13px}
.inq-selection-count{margin-right:auto;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.inq-composer-loading{display:flex;align-items:center;gap:9px;min-height:77px;padding:6px 2px 2px;font-size:12.5px;color:var(--dsw-alias-label-secondary)}
.inq-inline-error{margin-top:10px;padding:8px 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 32%,transparent);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.55}
.inq-error{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 14px;padding:10px 11px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 32%,transparent);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.55}
.inq-error-text{min-width:0;flex:1;overflow-wrap:anywhere}
.inq-generating{display:flex;align-items:flex-start;gap:8px;margin-top:11px;padding:9px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.55}
.inq-generating>span:last-child{display:flex;flex-direction:column;gap:1px}
.inq-generating strong{font-weight:620}
.inq-generating-sub{color:var(--dsw-alias-label-secondary);font-size:11.5px}
.inq-spinner{display:inline-block;flex:0 0 auto;border:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 25%,transparent);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:inq-spin .78s linear infinite}
.inq-branches-here{margin-top:24px;padding-top:15px;border-top:1px solid var(--dsw-alias-border-l1)}
.inq-branches-title{display:flex;align-items:center;gap:6px;margin-bottom:8px;font-size:11.5px;font-weight:620;color:var(--dsw-alias-label-secondary)}
.inq-branch-links{display:flex;flex-direction:column;gap:6px}
.inq-branch-link{appearance:none;-webkit-appearance:none;display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1.5;text-align:left;cursor:pointer;transition:border-color .15s ease,background .15s ease}
.inq-branch-link:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 48%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent)}
.inq-branch-link-term{flex:0 0 auto;max-width:115px;padding:1px 6px;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);color:var(--dsw-alias-brand-primary);font-size:11px;font-weight:620;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.inq-branch-link-q{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.inq-center-state{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;padding:28px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.65}
.inq-center-state p{margin:0;max-width:420px}
.inq-center-state h2{margin:2px 0 0;color:var(--dsw-alias-label-primary);font-size:20px;font-weight:660}
.inq-center-error .inq-state-art{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 11%,transparent)}
.inq-onboarding{width:100%;max-width:595px;margin:0 auto;padding:38px 30px 34px;display:flex;flex-direction:column;align-items:center;text-align:center}
.inq-onboarding-art{width:66px;height:66px;display:flex;align-items:center;justify-content:center;margin-bottom:16px;border-radius:20px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 25%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent);color:var(--dsw-alias-brand-primary);box-shadow:0 9px 26px color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.inq-onboarding-title{margin:0 0 9px;font-size:26px;line-height:1.25;letter-spacing:-.02em;font-weight:690;color:var(--dsw-alias-label-primary)}
.inq-onboarding-body{margin:0 0 22px;max-width:480px;font-size:13.5px;line-height:1.76;color:var(--dsw-alias-label-secondary)}
.inq-question-form{width:100%;text-align:left}
.inq-input-label{display:block;margin:0 0 7px 2px;font-size:12px;font-weight:600;line-height:1.5;color:var(--dsw-alias-label-primary)}
.inq-question-box{border:1px solid var(--dsw-alias-border-l2);border-radius:13px;background:var(--dsw-alias-bg-layer-1);overflow:hidden;transition:border-color .15s ease,box-shadow .15s ease}
.inq-question-box:focus-within{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.inq-question-box textarea{display:block;width:100%;min-height:90px;resize:none;padding:14px 15px 4px;border:0;outline:0;background:transparent;color:var(--dsw-alias-label-primary);font-size:15px;line-height:1.65}
.inq-question-box textarea::placeholder{color:var(--dsw-alias-label-secondary);opacity:.82}
.inq-question-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 9px 9px 15px}
.inq-char-count{font-size:10.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.inq-suggestions{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px;margin-top:14px}
.inq-suggest-label{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-right:1px}
.inq-suggestion{appearance:none;-webkit-appearance:none;padding:4px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;line-height:1.45;cursor:pointer;transition:border-color .15s ease,color .15s ease,background .15s ease}
.inq-suggestion:hover{color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 46%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent)}
.inq-text-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;gap:5px;margin-top:18px;padding:4px 6px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.inq-text-btn:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent)}
.inq-onboarding .inq-error{width:100%;margin:14px 0 0;text-align:left}
.inq-root-loading{width:100%;max-width:590px;margin:0 auto;padding:64px 30px 30px;display:flex;flex-direction:column;align-items:center;text-align:center}
.inq-growing-art{width:72px;height:72px;display:flex;align-items:center;justify-content:center;margin-bottom:18px;border-radius:22px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent);animation:inq-breathe 1.8s ease-in-out infinite}
.inq-loading-question{margin:10px 0 11px;font-size:23px;line-height:1.42;letter-spacing:-.015em;font-weight:670;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;text-wrap:balance}
.inq-loading-hint{display:flex;align-items:flex-start;justify-content:center;gap:7px;margin:0 0 25px;max-width:430px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.65}
.inq-loading-hint .inq-spinner{margin-top:2px}
.inq-skeleton{width:100%;display:flex;flex-direction:column;gap:9px;align-items:flex-start;opacity:.7}
.inq-skeleton span{display:block;height:10px;border-radius:99px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 16%,transparent);animation:inq-pulse 1.6s ease-in-out infinite}
.inq-skeleton .inq-skeleton-gap{margin-top:8px}
.inq-body-onboarding .inq-side{display:none}
.inq-overlay{position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;padding:18px;background:color-mix(in srgb,var(--dsw-alias-state-idle-primary) 58%,transparent);animation:inq-fade .14s ease-out}
.inq-overlay-confirm{z-index:46;background:color-mix(in srgb,var(--dsw-alias-state-idle-primary) 72%,transparent)}
.inq-dialog{width:min(450px,100%);max-height:calc(100% - 12px);overflow:auto;padding:18px;border:1px solid var(--dsw-alias-border-l2);border-radius:16px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 20px 55px color-mix(in srgb,var(--dsw-alias-state-idle-primary) 55%,transparent),0 2px 8px color-mix(in srgb,var(--dsw-alias-state-idle-primary) 24%,transparent);animation:inq-rise .18s ease-out}
.inq-dialog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
.inq-dialog-title{margin:0;font-size:16.5px;line-height:1.4;font-weight:670;color:var(--dsw-alias-label-primary)}
.inq-dialog-sub{margin:8px 0 0;font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.inq-dialog-target{margin:10px 0 0;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 70%,transparent);font-size:12px;line-height:1.6;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.inq-dialog-actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:16px}
.inq-dialog-actions-left{justify-content:flex-start;margin-top:10px}
.inq-dialog-actions-end{margin-top:14px}
.inq-manage-section{margin-top:15px;padding-top:13px;border-top:1px solid var(--dsw-alias-border-l1)}
.inq-manage-first{margin-top:16px}
.inq-manage-section-title{margin:0 0 6px;font-size:10.5px;line-height:1.4;font-weight:660;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
.inq-manage-tree-title{margin:0;font-size:13px;line-height:1.55;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.inq-archive-group+.inq-archive-group{margin-top:11px}
.inq-archive-list{display:flex;flex-direction:column;gap:6px}
.inq-archive-item{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:8px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 52%,transparent)}
.inq-archive-item-copy{min-width:0;display:flex;flex-direction:column;gap:2px}
.inq-archive-item-title{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.inq-archive-item-meta{font-size:10.5px;line-height:1.4;color:var(--dsw-alias-label-secondary)}
.inq-archive-item-actions{display:flex;align-items:center;flex:0 0 auto;gap:4px}
.inq-manage-empty{margin:14px 0 0;padding-top:13px;border-top:1px solid var(--dsw-alias-border-l1);font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.inq-manage-note{margin:13px 0 0;font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.inq-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 38%,var(--dsw-alias-border-l1));background:transparent}
.inq-btn-danger:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 70%,var(--dsw-alias-border-l1));background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent);color:var(--dsw-alias-state-error-primary)}
.inq-btn-danger-solid{background:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-base);font-weight:620}
.inq-btn-danger-solid:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 85%,var(--dsw-alias-label-primary));border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 85%,var(--dsw-alias-label-primary));color:var(--dsw-alias-bg-base)}
@keyframes inq-rise{from{opacity:0;transform:translateY(7px) scale(.994)}to{opacity:1;transform:none}}
@keyframes inq-fade{from{opacity:0}to{opacity:1}}
@keyframes inq-spin{to{transform:rotate(360deg)}}
@keyframes inq-breathe{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.045);opacity:1}}
@keyframes inq-pulse{0%,100%{opacity:.5}50%{opacity:1}}
@container inq-panel (max-width:720px){
  .inq-body{flex-direction:column}
  .inq-side{flex:0 0 auto;width:100%;max-height:36%;min-height:0;border-right:0;border-bottom:1px solid var(--dsw-alias-border-l1)}
  .inq-side-head{padding:11px 16px 5px}
  .inq-side-sub{display:none}
  .inq-tree-scroll{flex:1;min-height:0;padding:2px 12px 8px 12px;max-height:140px}
  .inq-side-foot{display:none}
  .inq-reader-scroll{padding:18px 22px 28px}
  .inq-onboarding{padding:28px 20px 26px}
  .inq-onboarding-title{font-size:23px}
  .inq-root-loading{padding:42px 16px 24px}
}
@container inq-panel (max-width:640px){
  .inq-header{padding:10px 12px;gap:8px}
  .inq-subtitle{display:none}
  .inq-select{max-width:150px}
  .inq-reader-scroll{padding:16px 16px 24px}
  .inq-onboarding{padding:26px 16px 24px}
}
@container inq-panel (max-width:500px){
  .inq-header{gap:6px;padding:9px 10px}
  .inq-header-actions{gap:6px}
  .inq-brand{gap:7px}
  .inq-brand-mark{width:30px;height:30px;border-radius:9px}
  .inq-title{font-size:14px}
  .inq-select{max-width:120px}
  .inq-btn-header{font-size:0;gap:0;width:30px;padding:0}
  .inq-btn-header svg{width:15px;height:15px}
  .inq-question{font-size:21px}
  .inq-reader-scroll{padding:14px 13px 22px}
  .inq-theme-pop{top:48px;right:8px}
}
@container inq-panel (max-width:420px){
  .inq-header{gap:5px;padding:8px 8px}
  .inq-brand{gap:5px}
  .inq-brand-copy{display:none}
  .inq-header-actions{gap:5px}
  .inq-select{max-width:112px;min-width:58px}
  .inq-theme-pop{top:44px;right:6px}
}
@media (prefers-reduced-motion:reduce){
  .inq-panel,.inq-composer,.inq-spinner,.inq-growing-art,.inq-skeleton span{animation:none}
  .inq-reader{scroll-behavior:auto}
}
`;

    return {
      inject: ["slots", "locale", "sidebarRight", "sidebarRightTabs"],
      apply(ctx) {
        const tabT = ctx.locale.bind(NS);
        const openTree = () => {
          try {
            ctx.sidebarRight.openTab(TAB_KIND);
          } catch (error) {
            console.error("[inquiry-tree] could not open sidebar tab", error);
          }
        };
        ctx.effect(
          () => ctx.locale.register(NS, { zh, en }),
          "inquiry-tree: dictionaries",
        );
        ctx.effect(
          () =>
            ctx.sidebarRightTabs.register({
              id: TAB_ID,
              kind: TAB_KIND,
              title: () => tabT("launcher"),
              guide: [
                {
                  id: "open",
                  order: 35,
                  title: () => tabT("launcher"),
                  description: () => tabT("guideDescription"),
                },
              ],
            }),
          "inquiry-tree: sidebar tab type",
        );
        ctx.effect(
          () =>
            ctx.slots.inject("sidebar.right.pane.tab", () =>
              ctx.slots.register(
                {
                  name: "sidebar.right.pane.tab",
                  key: TAB_ID,
                  locale: NS,
                },
                InquiryPanel,
              ),
            ),
          "inquiry-tree: sidebar tab body",
        );
        ctx.effect(
          () =>
            ctx.slots.inject("conversation.composer.dock", () =>
              ctx.slots.register(
                {
                  name: "conversation.composer.dock",
                  id: "inquiry-tree-launcher",
                  order: 20,
                  locale: NS,
                },
                (props) =>
                  h(InquiryLauncher, {
                    ...props,
                    onOpen: openTree,
                  }),
              ),
            ),
          "inquiry-tree: launcher",
        );
        ctx.effect(
          () =>
            ctx.slots.inject("conversation.hero.options", () =>
              ctx.slots.register(
                {
                  name: "conversation.hero.options",
                  id: "inquiry-tree-hero-launcher",
                  order: 20,
                  locale: NS,
                },
                (props) =>
                  h(InquiryHeroLauncher, {
                    ...props,
                    onOpen: openTree,
                  }),
              ),
            ),
          "inquiry-tree: new-session launcher",
        );
      },
    };
  },
});
