// ==========================
// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Kayang.YangP
//
// kayang.ganchart.js — 纯 JavaScript 甘特图插件
// Pure JavaScript Gantt Chart Plugin
//
// Author: Kayang.YangP
// Built: 2026/3/20
// Version: 1.1.0.1
// Target: 甘特图插件
// 功能：1、task模式--显示和编辑任务数据，2、event模式--显示和编辑事件记录，如考勤数据；
// 特点：task模式时：1.支持多层任务管理;2.支持大页面导出pdf
// 限制：目前不支持触摸屏操作
// ==========================
'use strict';
const SVG_NS = "http://www.w3.org/2000/svg";
const HIDE_DELAY_MS = 1000;
const DRAG_DELAY_MS = 300;

const defaultColors = {
    Weekend: "#E4F6F8",
    Holiday: "#FFE8F0",
    weekendOn: "#D4F2F4",
    workdayOff: "#F2F4D4",
    Today: "red",
    Selected: "#bce4fa",
    MarkLine: "#3498db",
    Alternate: "#f8f8fa",
    DayLine: "#f2f8f8",
    TickLine: "#d0d0d0",
    RefLine: "#222",
    TaskSummary: "#3498db"
};

const defaultTaskOptions = {
    showName: true,
    showAssignee: false,
    showType: false,
    showTip: true,
    showProgress: true,
    minInterval: 30,
    markInterval: 120,
    allowOverlap: false,
    enableParallel:false,
    showLag: true,
    canAdd: true,
    canEdit: true,
    canDelete: true,
    skipTime: {
        enabled: false,
        period: "22:00-6:00",
        holidays: false,
        start: "22:00",
        end: "6:00"
    },
    series: [],
    assignees: []
};

const defaultItemOptions = {
    canAdd: false,
    canEdit: true,
    canDelete: true,
    fields: [{ id: "name", title: "名称", width: 120 }]
};

const defaultOptions = {
    title: {
        show: false, text: "", showSavePdf: false, showSaveJson: false, showOpenJson: false,
        newProject: { show: false, serviceUrl: "", itemTypes: [] }
    },
    legend: { show: false },
    type: "event",
    readOnly: false,
    timeView: "day",
    zoomView: 0,
    specialDays: { holidays: [], weekendOns: [], workdayOffs: [] },
    task: defaultTaskOptions,
    item: defaultItemOptions,
    colors: defaultColors,
    locale: {}
};

const defaultLocale = {
    view_day: '日视图', view_week: '周视图', view_month: '月视图', view_year: '年视图',
    zoom_small: '小', zoom_medium: '中', zoom_large: '大', zoom_xlarge: '特大',
    btn_today: '今天', btn_refresh: '刷新', btn_newPlan: '新计划',
    btn_open: '打开...', btn_save: '提交', btn_saveAs: '另存...', btn_exportPdf: '导出...',
    col_projectName: '项目名称',
    menu_edit: '编辑', menu_add: '增加', menu_addFolder: '增加汇总',
    menu_delete: '删除', menu_cancel: '取消', menu_addRef: '增加前置连接', menu_delRef: '取消前置连接',
    ed_name: '名称', ed_type: '类型', ed_desc: '说明',
    ed_assignee: '主管', ed_milestone: '里程碑', ed_progress: '进度',
    ed_confirm: '确认', ed_cancel: '取消',
    dlg_createTitle: '创建新项目计划', dlg_projectType: '项目类型',
    dlg_startDate: '预计开始', dlg_endDate: '预计结束', dlg_desc: '说明', dlg_descHint: '可选说明',
    dlg_ok: '确定', dlg_cancel: '取消',
    msg_selectProject: '请选择项目类型并填写预计开始/结束日期。',
    msg_endBeforeStart: '预计结束日期不能早于开始日期。',
    msg_loadTemplateFail: '加载项目模板失败：', msg_noServiceUrl: 'newProject.serviceUrl 未配置。',
    msg_serviceFail: '服务调用失败:', msg_jsonParseFail: 'JSON 解析失败：', msg_fileReadFail: '文件读取失败',
    ser_milestone: '里程碑', ser_summary: '汇总任务',
    new_taskName: '新任务', new_summaryName: '新汇总任务',
    pdf_exporting: '正在导出PDF，请稍候...',
    pdf_canceling: '导出已经取消...',
    defaultField: '名称',
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    date_year: '年', date_month: '月', date_day: '日',
    tip_start: '开始', tip_end: '结束', tip_duration: '跨度', tip_progress: '进度', tip_desc: '说明',
    err_loadScript: '加载脚本失败'
};

        class ganChart {
            constructor(containerId, options, items) {
                this.container = typeof containerId == 'string' ? document.getElementById(containerId) : containerId;
                // 统一规范 options，后续代码直接使用 options 变量
                options = this._normalizeOptions(options);
                this.options = options;
                this.tasker = null;
                this.tasksvger = null;

                this.selectedTaskId = null;
                this.rowHeight = 40;

                //month,week,day
                this.currentView = 'day';
                this.zoomView = 0;
                //month:5,10
                //week:12,15
                //day:3,5,10
                this.pixelsPerDay = 72;
                this.viewSpan = 32; // 视图跨度 (天数或周数)
                this.minMinutes = 30;
                //任务数据中最早和最晚时间
                this.startDate = new Date();
                this.endDate = new Date();
                this.rows = 0;

                //用于refresh后恢复位置
                this.currentRow = 0;  //行
                this.currentTime = new Date();  //时间|列
                this.currentLeft = 0;  //任务左边
                this.currentTop = 0;    //任务顶部
                this.selectedTask = { srcid: 0, ref: "S", addRefLink: false, tempPath: null };
                this.hideTimeout = null;
                //假期集合：m/d/yyyy
                this.holidays = []; // new Set(); // 存储节假日日期
                //周末调休上班集
                this.weekendOns = [];
                //工作日调休假集
                this.workdayOffs = [];
                // _normalizeOptions() 已合并所有默认值，此处仅做派生计算
                this.options.type = this.options.type.toLowerCase();

                // 提取视图参数
                this.currentView = this.options.timeView.toLowerCase();
                this.zoomView = parseInt(this.options.zoomView);

                // 提取特殊日期到实例变量
                this.holidays = this.options.specialDays.holidays;
                this.weekendOns = this.options.specialDays.weekendOns;
                this.workdayOffs = this.options.specialDays.workdayOffs;

                // event 模式下不显示进度
                if (this.options.type === "event") {
                    this.options.task.showProgress = false;
                }

                // 构建 assignee 映射表
                this.assignees_map = {};
                this.options.task.assignees.forEach(item => {
                    this.assignees_map[item.id] = item.title;
                });

                // 解析 skipTime 时间段
                if (this.options.task.skipTime.enabled) {
                    const [skipTime1, skipTime2] = this.options.task.skipTime.period.split('-').map(String);
                    this.options.task.skipTime.start = skipTime1;
                    this.options.task.skipTime.end = skipTime2;
                } else {
                    this.options.task.skipTime.start = "22:00";
                    this.options.task.skipTime.end = "6:00";
                }

                // 计算列表宽度 & 补全字段默认宽度
                this.maxListWidth = 0;
                this.options.item.fields.forEach(fld => {
                    if (!fld.width) fld.width = 90;
                    this.maxListWidth += fld.width + 1;
                });

                //找出Id,Name字段，方便调用
                this.field_Id = {};
                this.field_Name = {};
                this.options.item.fields.forEach((fld, index) => {
                    fld.index = index;
                    switch (fld.id) {
                        case "id":
                            this.field_Id = fld;
                            break;
                        case "name":
                            this.field_Name = fld;
                            break;
                        case "start":
                            this.field_Start = fld;
                            break;
                        case "end":
                            this.field_End = fld;
                            break;
                    }
                });

                this.colorPalettes = ['#FCCE10', '#E87C25', '#B5C334', '#FE8463', '#9BCA63', '#FAD860', '#F3A43B', '#60C0DD', '#D7504B', '#C6E579', '#F4E001', '#F0805A', '#26C0C0', '#C1232B', '#27727B'];

                // 本地化文本：this.locale 已由 _normalizeOptions 合并完成
                this.locale = this.options.locale;

                // 将默认字段名本地化（仅当用户未自定义 fields 时生效）
                const defaultFld = this.options.item.fields[0];
                if (defaultFld && defaultFld.id === 'name' && defaultFld.title === defaultLocale.defaultField) {
                    defaultFld.title = this.locale.defaultField;
                }

                // 时间间隔对齐（_normalizeOptions 已保证默认值）
                this.minInterval = Math.floor((this.options.task.minInterval + 7) / 15) * 15;
                this.markInterval = Math.floor((this.options.task.markInterval + 29) / 60) * 60;
//缓存初始数据，便于识别变动。有几种方案：1是加载到bar的dataset属性，2是增加全局缓存，通过对比可以获取变动；3是不做处理，每次都返回所有数据，可以在后端比较处理。具体还有待研究
//this.cacheData_map={};

                this._buildLayout();
                this._buildTaskEditor();

                //图例分类（小类）
                this.default_type = "";
                this.series_map = {};
                this.options.task.series.forEach((s, index) => {
                    if (index === 0) this.default_type = s.type;
                    s.index = index;

                    if (!("canDrag" in s)) s.canDrag = false;
                    if (!("canDragStart" in s)) s.canDragStart = false;
                    if (!("canDragEnd" in s)) s.canDragEnd = false;


                    if (!("bgColor" in s)) s.bgColor = this.colorPalettes[index];
                    if (!("color" in s)) s.color = this._getFontColor(s.bgColor); // "#202020";

                    this.series_map[s.type] = s;
                });

                if (!this.series_map["_Z"]) {
                    const ms = { type: "_Z", title: this.locale.ser_milestone, bgColor: "red", canDrag: true, canDragEnd: false, canDragStart: false };
                    ms.index = this.options.task.series.length;
                    this.series_map["_Z"] = ms;
                    this.options.task.series.push(ms);
                }
                if (!this.series_map["_S"]) {
                    const ms = { type: "_S", title: this.locale.ser_summary, bgColor: "#3498db", color: "#fff", canDrag: false, canDragEnd: false, canDragStart: false };
                    ms.index = this.options.task.series.length;
                    this.series_map["_S"] = ms;
                    this.options.task.series.push(ms);
                }

                this.categoriesCount = this.options.task.enableParallel? 2:1; // Object.keys(this.categories_indexes).length;
                this.container.querySelector(".gheader .title").innerHTML = this.options.title.text;

                if (items) this.loadData(items);
            }
            // ==========================
            // 销毁实例，释放所有资源
            // ==========================
            destroy() {
                // 解除所有已绑定的事件
                try { this._unbindEvents(); } catch (e) { /* ignore */ }
                // 1. Cancel any active drag/resize operation
                if (this._activeDragCleanup) {
                    this._activeDragCleanup();
                    this._activeDragCleanup = null;
                }

                // 2. Remove document-level keydown listener
                if (this._keydownHandler) {
                    document.removeEventListener('keydown', this._keydownHandler);
                    this._keydownHandler = null;
                }

                // 3. Clear all timers
                if (this.hideTimeout) {
                    clearTimeout(this.hideTimeout);
                    this.hideTimeout = null;
                }
                if (this.dragTimer) {
                    clearTimeout(this.dragTimer);
                    this.dragTimer = null;
                }

                // 4. Remove body-level DOM elements created by #buildTaskEditor
                const taskEditor = document.body.querySelector('._gan_editor');
                if (taskEditor) taskEditor.remove();
                const popmenus = document.body.querySelector('._gan_popmenus');
                if (popmenus) popmenus.remove();

                const newProjDialog = document.body.querySelector('._gan_newproject_dialog');
                if (newProjDialog) newProjDialog.remove();

                if (this._wheelHandler && this.container) {
                    const taskList = this.container.querySelector('#taskList');
                    if (taskList) taskList.removeEventListener('wheel', this._wheelHandler);
                    this._wheelHandler = null;
                }

                // 5. Remove any lingering drag preview clone
                if (this.dragPreview) {
                    if (this.dragPreview.parentNode) this.dragPreview.remove();
                    this.dragPreview = null;
                }
                this.draggedRow = null;
                this.dropTarget = null;

                // 6. Clear container DOM
                this.container.innerHTML = '';

                // 7. Null out major references to help garbage collection
                this.tasker = null;
                this.tasksvger = null;
                this.items = null;
                this.tree = null;
                this.container = null;
                this.options = null;
                this.selectedTask = null;
                this.series_map = null;
                //this.categories_indexes = null;
                this.assignees_map = null;
            }

            // 规范化 options，合并默认值
            _normalizeOptions(options) {
                options = options || {};
                const o = Object.assign({}, defaultOptions, options);
                o.task = Object.assign({}, defaultTaskOptions, options.task || {});
                o.item = Object.assign({}, defaultItemOptions, options.item || {});
                o.specialDays = Object.assign({}, defaultOptions.specialDays, options.specialDays || {});
                o.title.newProject = Object.assign({}, defaultOptions.newProject, options.title.newProject || {});
                
                o.colors = Object.assign({}, defaultColors, options.colors || {});
                o.locale = Object.assign({}, defaultLocale, options.locale || {});
                return o;
            }

            // 解除在 bindEvents 中绑定的可移除事件
            _unbindEvents() {
                if (!this.container) return;
                if (this._viewSelectHandler) {
                    const viewEl = this.container.querySelector('#viewSelect');
                    if (viewEl) viewEl.removeEventListener('change', this._viewSelectHandler);
                    this._viewSelectHandler = null;
                }
                if (this._zoomSelectHandler) {
                    const zoomEl = this.container.querySelector('#zoomSelect');
                    if (zoomEl) zoomEl.removeEventListener('change', this._zoomSelectHandler);
                    this._zoomSelectHandler = null;
                }
                if (this._controlsClickHandler) {
                    const controlsEl = this.container.querySelector('.controls');
                    if (controlsEl) controlsEl.removeEventListener('click', this._controlsClickHandler);
                    this._controlsClickHandler = null;
                }
                if (this._taskerClickHandler) {
                    if (this.tasker) this.tasker.removeEventListener('click', this._taskerClickHandler);
                    this._taskerClickHandler = null;
                }
                if (this._taskerContextHandler) {
                    if (this.tasker) this.tasker.removeEventListener('contextmenu', this._taskerContextHandler);
                    this._taskerContextHandler = null;
                }
                if (this._taskerMousemoveHandler) {
                    if (this.tasker) this.tasker.removeEventListener('mousemove', this._taskerMousemoveHandler);
                    this._taskerMousemoveHandler = null;
                }
                if (this._gan_popmenus) {
                    try {
                        this._gan_popmenus.removeEventListener('mouseleave', this._popmenusMouseleaveHandler);
                        this._gan_popmenus.removeEventListener('mouseover', this._popmenusMouseoverHandler);
                        this._gan_popmenus.removeEventListener('click', this._popmenusClickHandler);
                    } catch (e) { }
                    this._popmenusMouseleaveHandler = null;
                    this._popmenusMouseoverHandler = null;
                    this._popmenusClickHandler = null;
                    this._gan_popmenus = null;
                }
                // remove teditor handlers
                const teditorEl = document.body ? document.body.querySelector('._gan_editor') : null;
                if (teditorEl) {
                    if (this._teditorMouseleaveHandler) { teditorEl.removeEventListener('mouseleave', this._teditorMouseleaveHandler); this._teditorMouseleaveHandler = null; }
                    if (this._teditorMouseoverHandler) { teditorEl.removeEventListener('mouseover', this._teditorMouseoverHandler); this._teditorMouseoverHandler = null; }
                    if (this._teditorProgressHandler) { const fld = teditorEl.querySelector('#fldprogress'); if (fld) fld.removeEventListener('input', this._teditorProgressHandler); this._teditorProgressHandler = null; }
                    if (this._teditorMilestoneHandler) { const fldm = teditorEl.querySelector('#fldmilestone'); if (fldm) fldm.removeEventListener('click', this._teditorMilestoneHandler); this._teditorMilestoneHandler = null; }
                    if (this._fldtypeChangeHandler) { const fldt = teditorEl.querySelector('#fldtype'); if (fldt) fldt.removeEventListener('change', this._fldtypeChangeHandler); this._fldtypeChangeHandler = null; }
                    if (this._teditorToolsClickHandler) { const tools = teditorEl.querySelector('.tools'); if (tools) tools.removeEventListener('click', this._teditorToolsClickHandler); this._teditorToolsClickHandler = null; }
                }
                if (this._wheelHandler) {
                    const taskList = this.$taskList || (this.container ? this.container.querySelector('#taskList') : null);
                    if (taskList) taskList.removeEventListener('wheel', this._wheelHandler);
                    this._wheelHandler = null;
                }
                if (this._taskBarerScrollHandler) {
                    if (this.$taskBarer) this.$taskBarer.removeEventListener('scroll', this._taskBarerScrollHandler);
                    this._taskBarerScrollHandler = null;
                }
                if (this._taskListContextHandler) {
                    if (this.$taskList) this.$taskList.removeEventListener('contextmenu', this._taskListContextHandler);
                    this._taskListContextHandler = null;
                }
                if (this._taskListScrollHandler) {
                    if (this.$taskList) this.$taskList.removeEventListener('scroll', this._taskListScrollHandler);
                    this._taskListScrollHandler = null;
                }
                if (this._splitbarMouseDownHandler) {
                    const splitBarEl = this.container ? this.container.querySelector('#splitbar') : null;
                    if (splitBarEl) splitBarEl.removeEventListener('mousedown', this._splitbarMouseDownHandler);
                    this._splitbarMouseDownHandler = null;
                }
                if (this._perBarHandlers && this._perBarHandlers.length) {
                    try {
                        this._perBarHandlers.forEach(({ el, type, handler }) => { if (el) el.removeEventListener(type, handler); });
                    } catch (e) { }
                    this._perBarHandlers = null;
                }
                if (this._perRowHandlers && this._perRowHandlers.length) {
                    try {
                        this._perRowHandlers.forEach(({ el, type, handler }) => { if (el) el.removeEventListener(type, handler); });
                    } catch (e) { }
                    this._perRowHandlers = null;
                }
                if (this._dynamicHandlers && this._dynamicHandlers.length) {
                    try {
                        this._dynamicHandlers.forEach(({ el, type, handler }) => { if (el) el.removeEventListener(type, handler); });
                    } catch (e) { }
                    this._dynamicHandlers = null;
                }
                if (this._registeredDocumentHandlers) {
                    try {
                        this._registeredDocumentHandlers.forEach(([type, handler]) => { document.removeEventListener(type, handler); });
                    } catch (e) { }
                    this._registeredDocumentHandlers = null;
                }
                if (this._keydownHandler) {
                    document.removeEventListener('keydown', this._keydownHandler);
                    this._keydownHandler = null;
                }
            }

            //创建布局元素
            _buildLayout() {
                const L = this.locale;
                this.container.innerHTML = `
                    <div class="gheader" >
                        <div class="title"></div><div class="legender"></div> <div class="date-range" id="dateRange"></div>
                        <div class="controls">
                            <select id="viewSelect">
                                <option value="day" selected="selected">${L.view_day}</option><option value="week">${L.view_week}</option><option value="month">${L.view_month}</option><option value="year">${L.view_year}</option>
                            </select>
                            <select id="zoomSelect">
                                <option value="-1">${L.zoom_small}</option><option value="0" selected="selected">${L.zoom_medium}</option><option value="1">${L.zoom_large}</option><option value="2">${L.zoom_xlarge}</option>
                            </select>
                            <button id="toToday">${L.btn_today}</button>
                            <button id="refresh">${L.btn_refresh}</button>
                            <button id="createNew">${L.btn_newPlan}</button>
                            <button id="saveData">${L.btn_save}</button>
                            <button id="openJson">${L.btn_open}</button>
                            <button id="saveFile" style="margin-right:3px;">${L.btn_saveAs}</button>
                            <button id="exportPdf" style="margin-right:13px;">${L.btn_exportPdf}</button>
                        </div>
                    </div >
                    <div class="gbody">
                        <div class="task-list">
                            <div class="task-header"><table class="task-grid"><tr class="row"><td>${L.col_projectName}</td><td></td></tr></table></div>
                            <div class="task-body" id="taskList"><div id="tasktable"><table class="task-grid"><colgroup></colgroup><tbody></tbody></table></div></div>
                        </div>
                        <div class="split-bar" id="splitbar"></div>
                        <div class="time-container">
                            <div class="time-header" id="timeHeader"></div>
                            <div class="task-barser" id="taskBarer"><div class="task-bars" id="taskBars"></div></div>
                        </div>
                    </div>
                `;
                // 缓存常用 DOM 节点
                this.$title = this.container.querySelector('.title');
                this.$legender = this.container.querySelector('.legender');
                this.$dateRange = this.container.querySelector('#dateRange');
                this.$taskList = this.container.querySelector('#taskList');
                this.$taskHeader = this.container.querySelector('.task-header');
                this.$taskBarer = this.container.querySelector('#taskBarer');
                this.$taskBars = this.container.querySelector('#taskBars');
                this.$timeHeader = this.container.querySelector('#timeHeader');

                const headrow = this.container.querySelector(".gbody .task-list .row");
                const headcols = this.container.querySelector(".gbody .task-body .task-grid colgroup");

                let tds = "<td class='op'></td>";
                let cols = "<col class='op'></col>";
                const colcount = this.options.item.fields.length;
                this.options.item.fields.forEach((fld, index) => {
                    if (index === colcount - 1) {
                        tds += `<td id="${fld.id}" style="min-width:${fld.width}px;">${fld.title}</td>`;
                        cols += `<col style="min-width:${fld.width}px;">`;
                    }
                    else {
                        tds += `<td id="${fld.id}" style="min-width:${fld.width}px;width:${fld.width}px">${fld.title}</td>`;
                        cols += `<col style="min-width:${fld.width}px;width:${fld.width}px">`;
                    }
                });
                headrow.innerHTML = tds;
                headcols.innerHTML = cols;

                const splitBar = this.container.querySelector("#splitbar");
                const taskList = splitBar.previousElementSibling; // 左侧div
                const timeContainer = splitBar.nextElementSibling; // 右侧div
                this._splitbarMouseDownHandler = (e) => {
                    e.preventDefault();
                    const startX = e.clientX;
                    const startLeftWidth = taskList.offsetWidth;
                    const maxwidth = taskList.querySelector("#taskList #tasktable .task-grid").offsetWidth + 1;
                    function onMouseMove(ev) {
                        const dx = ev.clientX - startX;
                        const newLeftWidth = startLeftWidth + dx;
                        const minWidth = 90;
                        const maxWidth = maxwidth;
                        const width = Math.max(minWidth, Math.min(newLeftWidth, maxWidth));
                        taskList.style.width = width + 'px';
                        timeContainer.style.width = "calc(100% - " + (width + 5) + "px)";
                    }
                    function onMouseUp() {
                        document.removeEventListener('mousemove', onMouseMove);
                        document.removeEventListener('mouseup', onMouseUp);
                    }
                    document.addEventListener('mousemove', onMouseMove);
                    document.addEventListener('mouseup', onMouseUp);
                    if (!this._registeredDocumentHandlers) this._registeredDocumentHandlers = [];
                    this._registeredDocumentHandlers.push(['mousemove', onMouseMove]);
                    this._registeredDocumentHandlers.push(['mouseup', onMouseUp]);
                };
                splitBar.addEventListener('mousedown', this._splitbarMouseDownHandler);

                this.container.querySelector(".gheader .controls #viewSelect").value = this.currentView;
                this.container.querySelector(".gheader .controls #zoomSelect").value = this.zoomView;
                this._changeZoomView(this.zoomView);
                if (!this.options.title.show) {
                    this.container.querySelector(".gheader").style.display = "none";
                }
                if (!this.options.title.showSavePdf) {
                    this.container.querySelector(".gheader").querySelector("#exportPdf").style.display = "none";
                }
                else {
                    this.container.querySelector(".gheader").querySelector("#exportPdf").style.display = "block";
                }
                if (!this.options.title.showSaveJson) {
                    this.container.querySelector(".gheader").querySelector("#saveFile").style.display = "none";
                }
                else {
                    this.container.querySelector(".gheader").querySelector("#saveFile").style.display = "block";
                }

                if (!this.options.title.showOpenJson) {
                    this.container.querySelector(".gheader #openJson").style.display = "none";
                }
                else {
                    this.container.querySelector(".gheader #openJson").style.display = "inline-block";
                }

                if (typeof this.options.onItemAdd === "function" || typeof this.options.onItemEdit === "function") {
                    this.container.querySelector(".gheader #saveData").style.display = "block";
                }
                else {
                    this.container.querySelector(".gheader #saveData").style.display = "none";
                }
                const createNewBtn = this.container.querySelector(".gheader #createNew");
                if (createNewBtn) {
                    if (this.options.title.newProject.show && this.options.title.newProject.serviceUrl && Array.isArray(this.options.title.newProject.itemTypes) && this.options.title.newProject.itemTypes.length > 0) {
                        createNewBtn.style.display = "inline-block";
                    }
                    else {
                        createNewBtn.style.display = "none";
                    }
                }

                this.tasker = this.container.querySelector("#taskBars");

                //仅执行一次，放置重复创建事件！
                this._bindEvents();
            }

            //将弹出菜单和任务编辑器放body层
            _buildTaskEditor() {
                const L = this.locale;
                //弹出编辑菜单，放在body
                const popmenus = document.createElement('div');
                popmenus.classList.add("_gan_popmenus");
                popmenus.innerHTML = `<div class='menu-item' id='tbedit' enabled='0'>${L.menu_edit}</div><div class='menu-item' id='tbadd' enabled='0'>${L.menu_add}</div><div class='menu-item' id='tbaddfolder' enabled='0'>${L.menu_addFolder}</div><div class='menu-divider'></div><div class='menu-item' id='tbdelete'  enabled='0' style='color:red;'>${L.menu_delete}</div><div class='menu-item' id='tbcancel' enabled='0'>${L.menu_cancel}</div><div class='menu-divider'></div><div class='menu-item' id='tbaddref' enabled='1'>${L.menu_addRef}</div><div class='menu-item' id='tbdelref' enabled='1'>${L.menu_delRef}</div>`;
                popmenus.style.display = "none";
                document.body.appendChild(popmenus);

                this._gan_popmenus = popmenus;
                this._popmenusMouseleaveHandler = (e) => {
                    this.hideTimeout = setTimeout(() => { e.target.style.display = "none"; }, HIDE_DELAY_MS);
                };
                this._popmenusMouseoverHandler = (e) => { if (this.hideTimeout) clearTimeout(this.hideTimeout); };
                this._popmenusClickHandler = (e) => {
                    e.stopPropagation();
                    const popmenus = e.target.closest("._gan_popmenus");
                    const source = popmenus.dataset.source;

                    if (source === "bar") {
                        switch (e.target.id) {
                            case 'tbedit':
                                { this._editItem(e); }
                                break;
                            case 'tbdelete':
                                {
                                    const enabled = e.target.getAttribute("enabled");
                                    if (enabled === "0") break;
                                    const bar = this.tasker.querySelector(".bar.selected");
                                    if (bar) {
                                        const istatus = parseInt(bar.dataset.status);
                                        if (istatus === 2 || istatus === 9) {
                                            this._resetSelected();
                                            this._deleteLinks(bar);
                                            bar.remove();
                                        }
                                        else {
                                            bar.dataset.status = 9;
                                        }
                                    }
                                }
                                break;

                            case 'tbadd':
                                {
                                    const teditor = this._gan_editor;
                                    if (!teditor) return;

                                    let id = 0;
                                    if (this.options.type === "event")
                                        id = Math.floor(Math.random() * 1000000);
                                    else
                                        id = this.container.querySelector("#taskList #tasktable tr.selected").getAttribute("id");
                                    const istart = this._adjustByOffTime(new Date(parseInt(popmenus.dataset.start)), "end").getTime();  // parseInt(popmenus.dataset.start);
                                    const irow = parseInt(popmenus.dataset.row);
                                    const icol = parseInt(popmenus.dataset.col);

                                    //这里要获取项目名称name
                                    let title ="";
                                    const selected=this.container.querySelector("#taskList #tasktable tr.selected");
                                    if (selected)
                                        title = selected.querySelectorAll("td")[this.field_Name.index].textContent;

                                    const bar = this._addBar(id, title, irow, icol, istart);
                                    this._renderBar(bar);
                                    this._renderBarSelected(bar, 0, 0);
                                    
                                    teditor.querySelector("#fldtype").value = bar.dataset.type;
                                    teditor.querySelector("#fldtext").value = bar.dataset.text;
                                    if (this.options.type === "task") {
                                        teditor.querySelector("#fldprogress").value = bar.dataset.progress
                                        teditor.querySelector("label").textContent = bar.dataset.progress + "%";
                                    }

                                    teditor.querySelector("#flddesc").value = bar.dataset.desc + "";
                                    teditor.dataset.barid = id;
                                    teditor.style.display = "block";

                                    const x = e.clientX;
                                    const y = e.clientY;
                                    if (x + teditor.offsetWidth + 3 > document.body.clientWidth)
                                        teditor.style.left = `${x - teditor.offsetWidth + 3}px`;
                                    else
                                        teditor.style.left = `${x - 3}px`;

                                    if (y + teditor.offsetHeight + 3 > document.body.clientHeight)
                                        teditor.style.top = `${y - teditor.offsetHeight + 3}px`;
                                    else
                                        teditor.style.top = `${y - 3}px`;
                                }
                                break;

                            case 'tbcancel':
                                {
                                    const enabled = e.target.getAttribute("enabled");
                                    if (enabled === "0") break;
                                    const bar = this.tasker.querySelector(".bar.selected");
                                    if (bar) {
                                        const istatus = parseInt(bar.dataset.status);
                                        if (istatus === 9) {
                                            bar.dataset.status = 1;
                                        }
                                    }
                                }
                                break;

                            case 'tbaddref':
                                {
                                    //开始画连接线
                                    this.selectedTask.addRefLink = true;

                                    // 创建临时线 (这里仍用斜线作为交互提示)
                                    const tempPath = document.createElementNS(SVG_NS, 'path');
                                    tempPath.classList.add('dependency-path');
                                    tempPath.setAttribute('stroke', 'red');
                                    tempPath.setAttribute('stroke-dasharray', '2,1'); // 虚线
                                    tempPath.setAttribute('pointer-events', 'none');

                                    this.tasksvger.appendChild(tempPath);
                                    this.selectedTask.tempPath = tempPath;

                                    const bar = this.tasker.querySelector(".bar.selected");

                                    const x1 = this.selectedTask.ref === "S" ? bar.offsetLeft : bar.offsetLeft + bar.offsetWidth;
                                    const y1 = bar.offsetTop;

                                    this._updateTempPath(x1, y1, x1, y1);

                                }
                                break;
                            case 'tbdelref':
                                {
                                    const bar = this.tasker.querySelector(".bar.selected");
                                    const taskid = bar.dataset.id;
                                    //删除连接
                                    this.tasksvger.querySelectorAll("path.reflink[srcid='" + taskid + "']").forEach(path => {
                                        //删除标签
                                        const reftype = path.getAttribute("type");
                                        const refid = path.getAttribute("refid");
                                        const labid = "#" + reftype + taskid + "T" + refid;
                                        const label = this.tasksvger.querySelector(labid);
                                        if (label) label.remove();
                                        path.remove();
                                    });

                                }
                                break;
                        }
                    }
                    else if (source === "row") {
                        const taskLister = this.container.querySelector("#taskList");
                        switch (e.target.id) {
                            case 'tbedit':
                                {
                                    if (this.options.type === "task") {
                                        this._editItem(e);
                                    }
                                    else {
                                        if (typeof this.options.onItemEdit === "function") {
                                            const orow = taskLister.querySelector("tr.selected");
                                            if (!orow) break;

                                            const task = [];
                                            task.name = orow.querySelectorAll("td")[1].textContent;
                                            this.options.onItemEdit(task);
                                            //console.log("ex task:", task);
                                            if (!task.cancel) {
                                                this.options.item.fields.forEach((fld, index) => {
                                                    if (fld.id in task) {
                                                        orow.querySelectorAll("td")[index].textContent = task[fld.id];
                                                    }
                                                });
                                                orow.setAttribute("status", 1);
                                            }
                                        }
                                    }
                                }
                                break;

                            case 'tbdelete':
                                {
                                    const orow = taskLister.querySelector("tr.selected");
                                    if (!orow) break;
                                    const istatus = parseInt(orow.getAttribute("status"));
                                    let irow = parseInt(orow.getAttribute("row"));
                                    if (istatus === 2 || istatus === 9) {
                                        //新加项目时，任务和项目都删除
                                        this._resetSelected();
                                        this.tasker.querySelectorAll(".bar[data-row='" + irow + "']").forEach(bar => {
                                            if (bar.classList.contains("selected")) this._resetSelected();
                                            bar.remove()
                                        });
                                        //删除项目
                                        orow.remove();

                                        if (irow >= this.rows - 1) irow--;
                                        this.rows--;
                                        //选择下一行
                                        this._selectRow(irow);

                                        //删除项目行时需要重新加载，以便重新生成row
                                        this.refresh();
                                    }
                                    else {
                                        //如果status=0/1时，置删除标记
                                        this.tasker.querySelectorAll(".bar[data-row='" + irow + "']").forEach(bar => {
                                            bar.dataset.status = 9;
                                        });
                                        orow.setAttribute("status", 9);
                                    }
                                    this.rows = taskLister.querySelectorAll("#tasktable tr[row]").length;
                                }
                                break;
                            case 'tbadd':
                                {
                                    this._addItems(false);
                                }
                                break;
                            case 'tbaddfolder':
                                {
                                    this._addItems(true);
                                }
                                break;
                            case 'tbcancel':
                                {
                                    const orow = taskLister.querySelector("tr.selected");
                                    if (!orow) break;
                                    const istatus = parseInt(orow.getAttribute("status"));
                                    const irow = parseInt(orow.getAttribute("row"));
                                    if (istatus === 9) {
                                        this.tasker.querySelectorAll(".bar[data-row='" + irow + "']").forEach(bar => {
                                            bar.dataset.status = 1;
                                        });
                                        orow.setAttribute("status", 1);
                                    }
                                }
                                break;
                        }

                    }
                    if (this.hideTimeout) {
                        clearTimeout(this.hideTimeout);
                    }
                    popmenus.style.display = "none";
                };

                // 绑定 popmenus 事件
                this._gan_popmenus.addEventListener('mouseleave', this._popmenusMouseleaveHandler);
                this._gan_popmenus.addEventListener('mouseover', this._popmenusMouseoverHandler);
                this._gan_popmenus.addEventListener('click', this._popmenusClickHandler);

                // 创建新项目计划对话框
                const newProjectDialog = document.createElement('div');
                newProjectDialog.classList.add("_gan_newproject_dialog");
                newProjectDialog.style.display = "none";
                newProjectDialog.innerHTML = `
                    <div class="newproject-overlay">
                        <div class="newproject-content">
                            <div class="newproject-header">${L.dlg_createTitle}</div>
                            <div class="newproject-body">
                                <div class="field"><label>${L.dlg_projectType}</label><select id="newProjectType"></select></div>
                                <div class="field"><label>${L.dlg_startDate}</label><input type="date" id="newProjectStart" /></div>
                                <div class="field"><label>${L.dlg_endDate}</label><input type="date" id="newProjectEnd" /></div>
                                <div class="field"><label>${L.dlg_desc}</label><textarea id="newProjectDesc" placeholder="${L.dlg_descHint}"></textarea></div>
                            </div>
                            <div class="newproject-actions">
                                <button id="cmdNewProjectOk">${L.dlg_ok}</button>
                                <button id="cmdNewProjectCancel">${L.dlg_cancel}</button>
                            </div>
                        </div>
                    </div>`;
                document.body.appendChild(newProjectDialog);
                newProjectDialog.style.cssText = "position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 99999; display: none;";
                const overlay = newProjectDialog.querySelector('.newproject-overlay');
                if (overlay) {
                    overlay.style.cssText = 'position: absolute; inset: 0; background: rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center;';
                }
                const content = newProjectDialog.querySelector('.newproject-content');
                if (content) {
                    content.style.cssText = 'width: 380px; padding: 18px; background: #fff; border-radius: 8px; box-shadow: 0 16px 40px rgba(0,0,0,0.18); font-size: 14px;';
                }
                newProjectDialog.querySelectorAll('.newproject-body .field').forEach(field => {
                    field.style.cssText = 'margin-bottom: 12px; display: flex; flex-direction: column; gap: 6px;';
                });
                newProjectDialog.querySelectorAll('.newproject-body label').forEach(label => {
                    label.style.cssText = 'font-weight: 600; font-size: 13px;';
                });
                newProjectDialog.querySelectorAll('.newproject-body input, .newproject-body select, .newproject-body textarea').forEach(el => {
                    el.style.cssText = 'width: 100%; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px; font-size: 14px; box-sizing: border-box;';
                });
                const actions = newProjectDialog.querySelector('.newproject-actions');
                if (actions) {
                    actions.style.cssText = 'display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px;';
                }
                this._newProjectDialog = newProjectDialog;
                this._newProjectOkHandler = (e) => { e.stopPropagation(); this._submitCreateNewProject(); };
                this._newProjectCancelHandler = (e) => { e.stopPropagation(); this._hideCreateNewDialog(); };
                newProjectDialog.querySelector('#cmdNewProjectOk').addEventListener('click', this._newProjectOkHandler);
                newProjectDialog.querySelector('#cmdNewProjectCancel').addEventListener('click', this._newProjectCancelHandler);

                //任务编辑窗口
                const teditor = document.createElement('div');
                teditor.classList.add("_gan_editor");
                let taskstr = "";
                if (this.options.type === "task") {
                    const assignees = this.options.task.assignees
                        .map(item => `<option value='${item.id}'>${item.title}</option>`)
                        .join('');
                    taskstr += `<li id="fldassigneer"><div class="title">${L.ed_assignee}：</div><div class="val"><select id="fldassignee">${assignees}</select></div></li>`;
                    taskstr += `<li id="fldmilestoner"><div class="title">${L.ed_milestone}：</div><div class="val"><input type="checkbox" id="fldmilestone" /></div></li>`;
                    taskstr += `<li id="fldprogresser"><div class="title">${L.ed_progress}：</div><div class="val"><input type="range" id="fldprogress" /><label>0%</label></div></li>`;
                }
                teditor.innerHTML = `<ul><li><div class="title">${L.ed_name}：</div><div class="val"><input type="text" id="fldtext" /></div></li>
                                <li id="fldtyper"><div class="title">${L.ed_type}：</div><div class="val"><select id="fldtype"></select></div></li>${taskstr}
                                <li><div class="title">${L.ed_desc}：</div><div class="val"><textarea resize="none" id="flddesc"></textarea></div></li>
                                <li><div class="title"></div><div class="tools"><input type="button" value="${L.ed_confirm}" id="cmdok"/><input type="button" value="${L.ed_cancel}" id="cmdcancel"/></div></li></ul>`;

                teditor.style.display = "none";
                if (this.options.type === "task") {
                    const fldProgress = teditor.querySelector("#fldprogress");
                    const fldMilestone = teditor.querySelector("#fldmilestone");
                    this._teditorProgressHandler = (e) => { e.stopPropagation(); fldProgress.closest("li").querySelector("label").textContent = fldProgress.value + "%"; };
                    fldProgress.addEventListener("input", this._teditorProgressHandler);

                    this._teditorMilestoneHandler = (e) => {
                        e.stopPropagation();
                        if (e.target.checked) {
                            teditor.querySelector("#fldprogress").closest("li").style.display = "none";
                            teditor.querySelector("#fldtyper select").value = "_Z";
                            teditor.querySelector("#fldtyper select").setAttribute("disabled", "disabled");
                            teditor.querySelector("#fldtyper").style.display = "none";

                        }
                        else {
                            teditor.querySelector("#fldprogresser").style.display = "flex";
                            teditor.querySelector("#fldtyper select").value = "";
                            teditor.querySelector("#fldtyper select").removeAttribute("disabled");
                            teditor.querySelector("#fldtyper").style.display = "flex";
                        }
                    };
                    fldMilestone.addEventListener("click", this._teditorMilestoneHandler);
                }
                this._gan_editor = teditor;

                this._teditorMouseleaveHandler = (e) => { if (e.relatedTarget === null) return; this.hideTimeout = setTimeout(() => { e.target.style.display = "none"; }, HIDE_DELAY_MS); };
                this._teditorMouseoverHandler = (e) => { if (this.hideTimeout) clearTimeout(this.hideTimeout); };
                teditor.addEventListener("mouseleave", this._teditorMouseleaveHandler);
                teditor.addEventListener("mouseover", this._teditorMouseoverHandler);

                const fldtype = teditor.querySelector("#fldtype");
                const optypes = this.options.task.series
                    .map(series => series.type === "_S" || series.type === "_Z"
                        ? `<option value='${series.type}' style='display:none'>${series.title}</option>`
                        : `<option value='${series.type}'>${series.title}</option>`)
                    .join('');
                fldtype.innerHTML = optypes;
                this._fldtypeChangeHandler = (e) => {
                    if (this.options.type !== "task") return false;

                    if (e.target.value === "_Z") {
                        teditor.querySelector("#fldmilestone").checked = true;
                        teditor.querySelector("#fldprogress").closest("li").style.display = "none";
                    }
                    else {
                        teditor.querySelector("#fldmilestone").checked = false;
                        teditor.querySelector("#fldprogresser").style.display = "flex";
                    }
                };
                fldtype.addEventListener("change", this._fldtypeChangeHandler);

                this._teditorToolsClickHandler = (e) => {
                    e.stopPropagation();
                    const editor = this._gan_editor;
                    if (!editor) return;

                    const barid = editor.getAttribute("data-barid");
                    const bar = this.tasker.querySelector(".bar[data-id='" + barid + "']");
                    if (!bar) return false;

                    const istatus = parseInt(bar.dataset.status);
                    switch (e.target.id) {
                        case "cmdok":
                            {
                                const text = editor.querySelector("#fldtext").value;
                                let type = editor.querySelector("#fldtype").value;

                                let assignee = "";
                                let milestone = 0;
                                let tprogress = 0;

                                if (this.options.type === "task") {
                                    assignee = editor.querySelector("#fldassignee").value;
                                    milestone = editor.querySelector("#fldmilestone").checked ? 1 : 0;
                                    tprogress = editor.querySelector("#fldprogress").value;
                                    if (milestone === 1) type = '_Z';
                                }

                                const tdesc = editor.querySelector("#flddesc").value;

                                //处理更新
                                bar.dataset.text = text;
                                bar.dataset.type = type;
                                bar.dataset.assignee = assignee;
                                bar.dataset.progress = tprogress;
                                bar.dataset.milestone = milestone;
                                if (milestone === 1) {
                                    bar.dataset.end = bar.dataset.start;
                                }

                                bar.dataset.desc = tdesc;
                                //const changed=this._isChanged(bar);
                                //如果是新增任务，则不做修改标记，只有存储重载以后status变为0以后的修改才可
                                if (istatus !== 2) bar.dataset.status = 1; //changed?1:0;

                                this._renderBar(bar);
                                if (this.options.type === "task") this._updateItem(bar);
                                this._renderBarSelected(bar, 0, 0);
                                if (this.options.type === "task") this._refreshLinks(this.tasksvger, bar);
                            }
                            break;

                        case "cmdcancel":
                            {
                                //如果是新加，直接删除
                                if (istatus === 2 && this.options.type === "event") {
                                    this._resetSelected();
                                    bar.remove();
                                }
                            }
                            break;
                    }
                    if (this.hideTimeout) {
                        clearTimeout(this.hideTimeout);
                    }
                    editor.style.display = "none";
                };
                document.body.appendChild(teditor);
                teditor.querySelector(".tools").addEventListener("click", this._teditorToolsClickHandler);
            }

            _isChanged(bar) {
                return bar.dataset.start!=bar.dataset.start0 || bar.dataset.end!=bar.dataset.end0 
                        || bar.dataset.progress!=bar.dataset.progress0 || bar.dataset.desc!=bar.dataset.desc0 
                        || bar.dataset.text!=bar.dataset.text0 || bar.dataset.milestone!=bar.dataset.milestone0
                        || bar.dataset.type0 != bar.dataset.type || bar.dataset.assignee0 != bar.dataset.assignee;
            }
            //弹出菜单：编辑项目
            _editItem(e) {
                const popmenus = e.target.closest("._gan_popmenus");
                const row = popmenus.getAttribute("data-row");

                if (!row) return;

                const col = popmenus.getAttribute("data-col");
                const barid = popmenus.getAttribute("data-barid");

                const bar = this.tasker.querySelector(".bar[data-id='" + barid + "']");
                const teditor = this._gan_editor;

                if (!bar || !teditor) return;

                //如果编辑任务没变
                if (teditor.dataset.barid !== bar.dataset.id) {
                    const fldmilestoner = teditor.querySelector("#fldmilestoner");
                    const fldprogresser = teditor.querySelector("#fldprogresser");
                    //转为ISO时间，这是input日期控件需要的格式
                    if (bar.dataset.type === "_S") {
                        if (fldmilestoner) fldmilestoner.style.display = "none";
                        if (fldprogresser) fldprogresser.style.display = "none";
                        teditor.querySelector("#fldtyper select").setAttribute("disabled", "disabled");
                    }
                    else {
                        if (fldmilestoner) fldmilestoner.style.display = "flex";
                        if (fldprogresser) fldprogresser.style.display = "flex";
                        teditor.querySelector("#fldtyper select").removeAttribute("disabled");
                    }

                    teditor.querySelector("#fldtype").value = bar.dataset.type;

                    teditor.querySelector("#fldtext").value = bar.dataset.text;
                    if (this.options.type === "task") {
                        if (fldmilestoner) fldmilestoner.querySelector("#fldmilestone").checked = bar.dataset.milestone === "1";
                        if (fldprogresser) fldprogresser.querySelector("#fldprogress").value = bar.dataset.progress;

                        teditor.querySelector("label").textContent = bar.dataset.progress + "%";
                        teditor.querySelector("#fldassignee").value = bar.dataset.assignee;
                    }
                    teditor.querySelector("#flddesc").value = bar.dataset.desc + "";
                }
                teditor.dataset.barid = barid; // bar.dataset.id;
                teditor.dataset.row = row;
                teditor.dataset.col = col;

                const x = popmenus.getBoundingClientRect().left;  
                const y = popmenus.getBoundingClientRect().top;  
                if (x + teditor.offsetWidth + 3 > document.body.clientWidth)
                    teditor.style.left = `${x - teditor.offsetWidth + 3}px`;
                else
                    teditor.style.left = `${x - 3}px`;

                if (y + teditor.offsetHeight + 45 > document.body.clientHeight)
                    teditor.style.top = `${y - teditor.offsetHeight + 45}px`;
                else
                    teditor.style.top = `${y - 45}px`;
                teditor.style.display = "block";
            }

            _showCreateNewDialog() {
                if (!this._newProjectDialog) return;
                const select = this._newProjectDialog.querySelector('#newProjectType');
                const startInput = this._newProjectDialog.querySelector('#newProjectStart');
                const endInput = this._newProjectDialog.querySelector('#newProjectEnd');
                select.innerHTML = '';
                this.options.title.newProject.itemTypes.forEach(type => {
                    const option = document.createElement('option');
                    option.value = type.id;
                    option.textContent = type.title || type.id;
                    select.appendChild(option);
                });
                const today = new Date();
                startInput.value = today.toISOString().slice(0, 10);
                const endDate = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
                endInput.value = endDate.toISOString().slice(0, 10);
                this._newProjectDialog.style.display = 'block';
            }

            _hideCreateNewDialog() {
                if (this._newProjectDialog) {
                    this._newProjectDialog.style.display = 'none';
                }
            }

            async _submitCreateNewProject() {
                const select = this._newProjectDialog.querySelector('#newProjectType');
                const startInput = this._newProjectDialog.querySelector('#newProjectStart');
                const endInput = this._newProjectDialog.querySelector('#newProjectEnd');
                const descInput = this._newProjectDialog.querySelector('#newProjectDesc');
                const projectTypeId = select.value;
                const startDate = startInput.value;
                const endDate = endInput.value;
                if (!projectTypeId || !startDate || !endDate) {
                    alert(this.locale.msg_selectProject);
                    return;
                }
                if (new Date(startDate) > new Date(endDate)) {
                    alert(this.locale.msg_endBeforeStart);
                    return;
                }
                this._hideCreateNewDialog();
                try {
                    const template = await this._fetchNewProjectTemplate({
                        projectTypeId,
                        startDate,
                        endDate,
                        desc: descInput.value || ''
                    });
                    if (template) {
                        if (Array.isArray(template.items)) {
                            this.loadData(template.items);
                        }
                        else if (Array.isArray(template)) {
                            this.loadData(template);
                        }
                        else if (template.data) {
                            this.loadData(template.data);
                        }
                        else {
                            console.warn('createNew project template response has no recognizable payload.');
                        }
                    }
                }
                catch (err) {
                    console.error(err);
                    alert(this.locale.msg_loadTemplateFail + (err.message || err));
                }
            }

            async _fetchNewProjectTemplate(payload) {
                if (typeof this.options.onCreateNewProject === 'function') {
                    return await this.options.onCreateNewProject(payload);
                }
                if (!this.options.title.newProject.serviceUrl) {
                    throw new Error(this.locale.msg_noServiceUrl);
                }
                const response = await fetch(this.options.title.newProject.serviceUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (!response.ok) {
                    throw new Error(`${this.locale.msg_serviceFail} ${response.status} ${response.statusText}`);
                }
                return await response.json();
            }

            //淡出菜单：增加项目或汇总
            _addItems(addfolder) {
                const trselected = this.container.querySelector("#taskList #tasktable tbody tr.selected");
                const ilevelprev = trselected ? parseInt(trselected.getAttribute("level")) : 1;
                const isumprev = trselected ? parseInt(trselected.getAttribute("summary")) : 0;
                const iId = trselected ? parseInt(trselected.getAttribute("id")) : 0;
                const ixid = trselected ? parseInt(trselected.getAttribute("xid")) : 0;

                let ilevel = 1;
                let xid = 0;

                //如果当前选择是汇总，则新建项目为其下级，否则同级
                let isummary = addfolder ? 1 : 0;
                if (isumprev === 1) {
                    ilevel = ilevelprev + 1;
                    xid = iId;
                }
                else {
                    ilevel = ilevelprev;
                    xid = ixid;
                }

                let start0 = this.startDate.getTime();
                let end0 = start0 + 7 * 24 * 60 * 60 * 1000;

                if (!trselected) {
                    const lastr = this.container.querySelector("#taskList #tasktable table tbody tr:last-child");
                    if (lastr) {
                        start0 = parseInt(lastr.getAttribute("start"));
                        end0 = parseInt(lastr.getAttribute("end"));
                    }
                }

                const fragment = document.createDocumentFragment();
                //如果是任务模式，则直接增加项目和任务
                if (this.options.type === "task") {
                    const item = {};
                    item.id = Math.floor(Math.random() * 1000000);
                    item.progress = 0;
                    item.status = 1;

                    if (addfolder) {
                        item.type = "_S";
                        item.name = this.locale.new_summaryName;
                        item.xid = xid;
                        item.level = ilevel;
                        item.start = trselected ? parseInt(trselected.getAttribute("start")) : start0;
                        item.end = trselected ? parseInt(trselected.getAttribute("end")) : end0;
                    }
                    else {
                        item.type = this.default_type;
                        item.name = this.locale.new_taskName;
                        item.xid = xid;
                        item.level = ilevel;
                        item.start = trselected ? parseInt(trselected.getAttribute("start")) : start0;
                        item.end = trselected ? parseInt(trselected.getAttribute("end")) : end0;
                    }
                    fragment.appendChild(this._getNewRow(item));
                }
                else {
                    if (typeof this.options.onItemAdd !== "function") return;

                    //初始输入项为数组，也就是可能是多个项目
                    const items = [];
                    //外部增加
                    this.options.onItemAdd(items);

                    let row0 = this.container.querySelectorAll("#taskList #tasktable tbody tr").length;
                    let row = row0;
                    items.forEach(task => {
                        const tr = document.createElement('tr');
                        tr.className = 'row';
                        tr.setAttribute('row', '999');
                        tr.id = ("id" in task) ? task.id : "0";
                        tr.setAttribute('xid', xid);
                        tr.setAttribute('level', ilevel);
                        tr.setAttribute('start', '');
                        tr.setAttribute('end', '');
                        tr.setAttribute('status', '2');

                        const tdOp = document.createElement('td');
                        tdOp.className = 'op';
                        tr.appendChild(tdOp);

                        this.options.item.fields.forEach((fld, index) => {
                            const val = task.hasOwnProperty(fld.id) ? task[fld.id] : "";
                            let valstr = val;
                            switch (fld.id) {
                                case "assignee": {
                                    const found = this._findItemByStr(this.options.task.assignees, val);
                                    valstr = found ? found.title : val;
                                    break;
                                }
                                case "type": {
                                    const found = this._findItemByStr(this.options.task.series, val);
                                    valstr = found ? found.title : val;
                                    break;
                                }
                                case "start":
                                case "end":
                                    break;
                                default:
                                    break;
                            }
                            const td = document.createElement('td');
                            td.setAttribute('val', val);
                            td.textContent = valstr;
                            if (index === 0 && ilevel > 1) {
                                td.className = 'indent' + ilevel;
                            }
                            tr.appendChild(td);
                        });
                        fragment.appendChild(tr);
                        row++;
                    });
                    this.rows = row;

                }
                if (trselected) {
                    trselected.after(fragment);
                }
                else {
                    this.container.querySelector("#taskList #tasktable tbody").appendChild(fragment);
                }
                this.refresh();
            }

            //根据项目生成项目行（返回 DOM <tr> 元素）
            _getNewRow(item) {
                const ilevel = item.level;
                const tr = document.createElement('tr');
                tr.className = 'row';
                tr.setAttribute('row', '999'); // placeholder，refresh 时重新编号
                tr.id = ("id" in item) ? item.id : "0";
                tr.setAttribute('xid', item.xid);
                tr.setAttribute('level', item.level);
                tr.setAttribute('summary', item.type === '_S' ? 1 : 0);
                tr.setAttribute('start', item.start);
                tr.setAttribute('end', item.end);
                tr.setAttribute('status', '2');

                const tdOp = document.createElement('td');
                tdOp.className = 'op';
                tr.appendChild(tdOp);

                this.options.item.fields.forEach((fld, index) => {
                    const val = item.hasOwnProperty(fld.id) ? item[fld.id] : "";
                    let valstr = val;
                    switch (fld.id) {
                        case "assignee": {
                            const found = this._findItemByStr(this.options.task.assignees, val);
                            valstr = found ? found.title : val;
                            break;
                        }
                        case "type": {
                            const found = this._findItemByStr(this.options.task.series, val);
                            valstr = found ? found.title : val;
                            break;
                        }
                        case "start":
                        case "end":
                            if (val) {
                                valstr = this._getDateString(new Date(parseInt(val)));
                            }
                            break;
                        default:
                            break;
                    }
                    const td = document.createElement('td');
                    td.setAttribute('val', val);
                    td.textContent = valstr;
                    if (index === 0 && ilevel > 1) {
                        td.className = 'indent' + ilevel;
                    }
                    tr.appendChild(td);
                });
                return tr;
            }

            //根据最小间隔参数返回日期格式化串
            _getDateString(date) {
                if (this.options.task.minInterval >= 1440) {
                    return date.toLocaleDateString('zh-CN');
                }
                else {
                    return date.toLocaleString('zh-CN');
                }
            }

            //删除任务条的上下连接
            _deleteLinks(bar) {
                const taskid = bar.dataset.id;
                //删除主动连接
                this.tasksvger.querySelectorAll("path.reflink[srcid='" + taskid + "']").forEach(path => {
                    //删除标签
                    const reftype = path.getAttribute("type");
                    const refid = path.getAttribute("refid");
                    const labid = "#" + reftype + taskid + "T" + refid;
                    const label = this.tasksvger.querySelector(labid);
                    if (label) label.remove();
                    path.remove();
                });
                //删除被动连接
                this.tasksvger.querySelectorAll("path.reflink[refid='" + taskid + "']").forEach(path => {
                    //删除标签
                    const reftype = path.getAttribute("type");
                    const srcid = path.getAttribute("srcid");
                    const labid = "#" + reftype + srcid + "T" + taskid;
                    const label = this.tasksvger.querySelector(labid);
                    if (label) label.remove();
                    path.remove();
                });

            }

            //调整临时线的位置
            _updateTempPath(x1, y1, x2, y2) {
                // 简单的临时线，用于交互反馈
                const pathData = `M${x1},${y1} L${x2},${y2}`;
                this.selectedTask.tempPath.setAttribute('d', pathData);
                this.selectedTask.tempPath.setAttribute('data-x1', x1);
                this.selectedTask.tempPath.setAttribute('data-y1', y1);
            }

            //事件绑定放在buildLayout中，因为remove Event很麻烦，放在布局重建时可以省去这个麻烦
            _bindEvents() {
                const viewEl = this.container.querySelector('#viewSelect');
                if (viewEl) {
                    this._viewSelectHandler = (e) => { this._viewTo(e.target.value); };
                    viewEl.addEventListener('change', this._viewSelectHandler);
                }
                const zoomEl = this.container.querySelector('#zoomSelect');
                if (zoomEl) {
                    this._zoomSelectHandler = (e) => { this._zoomTo(e.target.value); };
                    zoomEl.addEventListener('change', this._zoomSelectHandler);
                }
                const controlsEl = this.container.querySelector('.controls');
                if (controlsEl) {
                    this._controlsClickHandler = (e) => {
                        switch (e.target.id) {
                            case "toToday":
                                this._toToday();
                                break;
                            case "saveData":
                                this.saveData();
                                if (typeof this.options.onSave === 'function') {
                                    this.options.onSave(this.items);
                                }
                                break;
                            case "exportPdf":
                                this.exportPdf();
                                break;
                            case "saveFile":
                                this.saveFile();
                                break;
                            case "openJson":
                                this._openFile();
                                break;
                            case "refresh":
                                this.refresh();
                                break;
                            case "createNew":
                                this._showCreateNewDialog();
                                break;
                        }
                    };
                    controlsEl.addEventListener('click', this._controlsClickHandler);
                }

                //点击任务区
                this.tasker.addEventListener('click', (e) => {

                    let row = 0;
                    if (e.target.tagName === "svg" || e.target.tagName === "line") {
                        row = Math.floor(e.offsetY / this.rowHeight);
                        this._resetSelected();

                        //点击bar时不能选择列
                        let col = (Math.floor(e.offsetX / this.pixelsPerDay) + 0.5) * this.pixelsPerDay;
                        this._selectCol(col);

                    }
                    else if (e.target.classList.contains("bar") || e.target.closest(".bar") !== null) {
                        this._gan_editor.style.display = "none";
                        const bar = e.target.classList.contains("bar") ? e.target : e.target.closest(".bar");
                        row = parseInt(bar.dataset.row);

                        //this.selectedTask.ref：在bar上弹出菜单时已经给定F/S
                        if (this.selectedTask.addRefLink) {
                            let ref = "F" + this.selectedTask.ref;
                            if (e.offsetX < bar.offsetWidth * 0.5) ref = "S" + this.selectedTask.ref;

                            const srcid = this.selectedTask.src.dataset.id;
                            const refid = bar.dataset.id;

                            if (srcid !== refid) {
                                //不管ref任务是S还是F，只能依赖一次
                                const path = this.tasksvger.querySelector(".reflink[srcid='" + srcid + "'][refid='" + refid + "']");
                                if (!path) {
                                    this._drawLink(this.tasksvger, this.selectedTask.src, bar, ref);
                                    this._drawLinkLabel(this.tasksvger, this.selectedTask.src, bar, ref);
                                }
                            }
                        }

                        //出发外部定义事件
                        if (typeof this.options.onTaskClick === "function") {
                            const rowEl = this.container.querySelector("tr[row='" + row + "']");
                            if (!rowEl) return;
                            const itemId = rowEl.getAttribute("id");

                            const task = { itemId: itemId, taskId: bar.dataset.id, row: bar.dataset.row, type: bar.dataset.type, status: bar.dataset.status, start: bar.dataset.start, end: bar.dataset.end };
                            const data = [];
                            this.tasksvger.querySelectorAll(".reflink[srcid='" + itemId + "']").forEach(link => {
                                data.push({ taskId: link.getAttribute("refid"), type: link.getAttribute("type") });
                            });
                            task.data = data;
                            this.options.onTaskClick(task);
                        }
                    }

                    //选择行
                    this._selectRow(row);

                    //删除临时线
                    this.selectedTask.addRefLink = false;
                    if (this.selectedTask.tempPath) this.selectedTask.tempPath.remove();

                });

                this.tasker.addEventListener('contextmenu', (e) => {
                    e.preventDefault(); // 【关键】阻止浏览器默认右键菜单

                    //任务区点击时选择任务列表行
                    if (e.button !== 2) return;

                    const row1 = Math.floor((e.offsetY) / this.rowHeight);

                    if (row1 > this.rows - 1) return false;

                    this._showPopmenus(e);

                });
                this.tasker.addEventListener('mousemove', (e) => {
                    //e.preventDefault();
                    //如果启动画线
                    if (this.selectedTask.addRefLink) {
                        const rect = this.tasksvger.getBoundingClientRect();
                        const x2 = e.clientX - rect.x; // e.offsetX; // - timelineRect.left;
                        const y2 = e.clientY - rect.y; // e.offsetY; // - timelineRect.top;

                        this._updateTempPath(
                            parseFloat(this.selectedTask.tempPath.getAttribute('data-x1')),
                            parseFloat(this.selectedTask.tempPath.getAttribute('data-y1')),
                            x2, y2
                        );
                    }
                });

                //点击时间刻度区
                this.container.querySelector('#timeHeader').addEventListener('click', (e) => {
                    const clickedObj = e.target;
                    //当存在day时
                    if (clickedObj.classList.contains("day")) {
                        const timeselected = this.container.querySelector('#timeHeader').querySelector(".selected");
                        if (timeselected) timeselected.classList.remove("selected");

                        clickedObj.classList.add("selected");
                        const colindex = parseInt(clickedObj.getAttribute("col"));
                        const x1 = colindex * this.pixelsPerDay + this.pixelsPerDay / 2;
                        this._selectCol(x1);
                    }
                    else if (e.target.tagName === "svg" || (e.target.parentElement && e.target.parentElement.tagName === "svg")) {
                        //任务区画竖直线
                        let xleft = e.offsetX;
                        //24*4表示精确到1/24/4分钟：15分钟
                        xleft = this._trunPosition(xleft);
                        this._drawTimeLine(xleft);
                    }
                });

                // 同步滚动任务区与列表区（使用缓存与可解绑处理器）
                this._taskBarerScrollHandler = (e) => {
                    if (this.$timeHeader) this.$timeHeader.scrollLeft = e.target.scrollLeft;
                    if (this.$taskList) this.$taskList.scrollTop = e.target.scrollTop;
                    this.currentLeft = e.target.scrollLeft;
                    this.currentTop = e.target.scrollTop;
                };
                if (this.$taskBarer) this.$taskBarer.addEventListener('scroll', this._taskBarerScrollHandler);

                this._taskListContextHandler = (e) => {
                    e.preventDefault();
                    if (!this.options.item.canAdd && !this.options.item.canDelete && !this.options.item.canEdit) return;
                    this._showPopmenus(e);
                };
                this._taskListClickHandler=(e)=>{
                    e.preventDefault();
                    this._gan_popmenus.style.display="none";
                };
                if (this.$taskList) this.$taskList.addEventListener('click', this._taskListClickHandler);

                if (this.$taskList) this.$taskList.addEventListener('contextmenu', this._taskListContextHandler);

                this._taskListScrollHandler = (e) => { if (this.$taskHeader) this.$taskHeader.scrollLeft = e.target.scrollLeft; };
                if (this.$taskList) this.$taskList.addEventListener('scroll', this._taskListScrollHandler);

                const taskList = this.$taskList || this.container.querySelector('#taskList');
                this._wheelHandler = (e) => {
                    e.preventDefault();
                    let delta = e.deltaY;
                    if (e.deltaMode === 1) {
                        delta *= 16;
                    } else if (e.deltaMode === 2) {
                        delta *= taskList.clientHeight;
                    }
                    taskList.scrollTop += delta;
                    this.container.querySelector('#taskBarer').scrollTop = taskList.scrollTop;
                };
                taskList.addEventListener('wheel', this._wheelHandler);

                //点击时间刻度显示刻度线以后，用键盘可以精细左右移动位置。
                this._keydownHandler = (e) => {
                    const timeliner = this.tasksvger.querySelector(".time-line1");
                    if (timeliner) {
                        let x1 = parseFloat(timeliner.getAttribute("x1"));
                        const p30 = this.pixelsPerDay / (24.0 * 2.0);

                        switch (e.keyCode) {
                            case 39:
                                x1 = x1 + p30;
                                this._drawTimeLine(x1);
                                break;
                            case 37:
                                x1 = x1 - p30;
                                this._drawTimeLine(x1);
                                break;
                        }
                    }
                };
                document.addEventListener("keydown", this._keydownHandler);
            }

            //显示弹出菜单：右键上下文激发
            _showPopmenus(e) {
                const tip = this.container.querySelector(".tip");
                if (tip) tip.style.display = "none";

                const editor = this._gan_editor;
                if (editor) editor.style.display = "none";

                let barid = "";
                let row = 0;
                let col = 0;
                let istart = 0;
                let source = "";

                let showEdit = 0;
                let showDelete = 0;
                let showCancel = 0;
                let showAdd = 0;
                let showAddFolder = 0;
                let showAddRef = 0;
                let showDelRef = 0;

                if (e.target.classList.contains("bar") || e.target.closest(".bar")) {
                    source = "bar";
                    const bar = (e.target.classList.contains("bar")) ? e.target : e.target.closest(".bar");
                    const istatus = parseInt(bar.dataset.status);
                    row = bar.dataset.row;
                    col = bar.dataset.col;
                    barid = bar.dataset.id;

                    //在当前任务后面增加
                    istart = bar.dataset.end;

                    //用于画连接线：开始标记--S
                    if (e.offsetX < bar.offsetWidth * 0.5)
                        this.selectedTask = { src: bar, ref: "S" };
                    else
                        this.selectedTask = { src: bar, ref: "F" };

                    showEdit = this.options.task.canEdit ? 1 : 0;

                    if (this.options.type==="event")
                        showDelete = this.options.task.canDelete ? 1 : 0;

                    if (this.options.type === "task") {
                        //要允许多连接
                        const refpath = this.tasksvger.querySelector("path.reflink[srcid='" + bar.dataset.id + "']");
                        if (refpath) {
                            showAddRef = 1;
                            showDelRef = 1;
                        }
                        else {
                            showAddRef = 1;
                        }
                    }
                    else {
                        showAdd = this.options.task.canAdd ? 1 : 0;
                        if (istatus === 9) {
                            showCancel = 1;
                        }
                    }
                }
                else if (e.target.tagName === "TD") {
                    source = "row";
                    row = e.target.parentElement.getAttribute("row");
                    barid=e.target.parentElement.getAttribute("id");
                    
                    this._selectRow(row);
                    const istatus = parseInt(e.target.parentElement.getAttribute("status"));
                    if ((this.options.item.canEdit || istatus === 2) && this.options.type === "task") {
                        showEdit = 1;
                    }
                    if (this.options.item.canDelete || istatus === 2) {
                        showDelete = 1;
                    }
                    if (istatus === 9) {
                        showCancel = 1;
                    }
                    showAdd = 1;
                    if (this.options.type === "task") showAddFolder = 1;
                }
                else if (e.target.id === "taskList" || e.target.id ==="tasktable") {  //tasktable
                    source = "row";
                    row = -1;

                    this._resetSelected();

                    showAdd = 1;
                    if (this.options.type === "task") showAddFolder = 1;
                }
                else if (this.options.type==="event" ) {

                    showAdd = 1;
                    row = Math.floor(e.offsetY / this.rowHeight);
                    col = (e.offsetY % this.rowHeight) > this.rowHeight * 0.5 ? 1 : 0;

                    istart = ganChart.Utils.getDateFromPosition(e.offsetX, this.startDate, this.pixelsPerDay).getTime();
                    if (e.target.closest(".svger"))
                        source = "bar";
                    else
                        source = "row";
                }

                const customMenu = this._gan_popmenus;
                customMenu.querySelector("#tbedit").setAttribute("enabled", showEdit);
                customMenu.querySelector("#tbadd").setAttribute("enabled", showAdd);
                customMenu.querySelector("#tbaddfolder").setAttribute("enabled", showAddFolder);

                customMenu.querySelector("#tbdelete").setAttribute("enabled", showDelete);
                customMenu.querySelector("#tbcancel").setAttribute("enabled", showCancel);
                customMenu.querySelector("#tbaddref").setAttribute("enabled", showAddRef);
                customMenu.querySelector("#tbdelref").setAttribute("enabled", showDelRef);
                customMenu.style.display = 'block';
                if (e.clientX + customMenu.offsetWidth > document.body.clientWidth)
                    customMenu.style.left = `${e.clientX - customMenu.offsetWidth + 1}px`;
                else
                    customMenu.style.left = `${e.clientX - 3}px`;

                if (e.clientY + customMenu.offsetHeight > document.body.clientHeight)
                    customMenu.style.top = `${e.clientY - customMenu.offsetHeight + 1}px`;
                else
                    customMenu.style.top = `${e.clientY - 3}px`;

                if (customMenu.querySelectorAll(".menu-item[enabled='1']").length === 0) {
                     customMenu.style.display = "none";
                    this._resetSelected();
                }
                else {
                    customMenu.dataset.source = source;
                    customMenu.dataset.row = row;
                    customMenu.dataset.col = col;
                    customMenu.dataset.barid = barid;
                    customMenu.dataset.start = istart;
                    if (row >= 0) this._selectRow(row);
                }
            }

            //点击项目时：点亮行，且激发onItemClick
            _clickItem(orow) {
                this._selectRow(parseInt(orow.getAttribute("row")));

                if (typeof this.options.onItemClick === "function") {
                    const item = {};
                    item.itemId = orow.getAttribute("id");
                    item.row = orow.getAttribute("row");
                    const data = [];
                    if (this.options.type === "event") {
                        this.tasker.querySelectorAll(".bar[data-row='" + item.row + "']").forEach(bar => {
                            data.push({ taskId: bar.dataset.id, type: bar.dataset.type, start: bar.dataset.start, end: bar.dataset.end, row: bar.dataset.row, col: bar.dataset.col });
                        });
                        item.data = data;
                    }
                    else {
                        const bar = this.tasker.querySelector(".bar[data-row='" + item.row + "']");
                        if (bar) {
                            item.taskId = bar.dataset.id;
                            item.type = bar.dataset.type;
                            item.start = bar.dataset.start;
                            item.end = bar.dataset.end;
                            item.row = bar.dataset.row;
                            item.col = bar.dataset.col;
                            item.progress = bar.dataset.progress;
                            this.tasker.querySelectorAll(".reflink[srcid='" + item.taskId + "']").forEach(link => {
                                data.push({ taskId: link.getAttribute("refid"), type: link.getAttribute("type") });
                            });
                            item.data = data;
                        }
                    }
                    this.options.onItemClick(item);
                }
            }

            //********************拖放项目事件
            _bindItemEvents() {

                this.table = this.container.querySelector('#taskList #tasktable .task-grid');
                this.tbody = this.table.querySelector('tbody');
                this.draggedRow = null;
                this.dropTarget = null;

                // 为每一行添加鼠标事件监听器
                this.container.querySelector('#taskList #tasktable .task-grid tbody').querySelectorAll('tr').forEach((orow, index) => {
                    const _rowMousedown = (e) => this.handleMouseDown(e, orow);
                    orow.addEventListener('mousedown', _rowMousedown);
                    if (!this._perRowHandlers) this._perRowHandlers = [];
                    this._perRowHandlers.push({ el: orow, type: 'mousedown', handler: _rowMousedown });
                });
            }

            //***********************************
            //以下用于拖放表格行
            handleMouseDown(event, orow) {
                // 只响应左键点击
                if (event.button !== 0) return;

                event.preventDefault(); // 防止默认的文本选择行为

                this.mouseDownX = event.clientX;
                this.mouseDownY = event.clientY;

                this._clickItem(orow);
                //如果是任务模式：滚动到当前任务条可见
                if (this.options.type === "task") {
                    //滚动到可见
                    const istart = parseInt(orow.getAttribute("start")) - 1440 * 60000;
                    const left = ganChart.Utils.getPositionFromDate(new Date(istart), this.startDate) * this.pixelsPerDay;
                    this.container.querySelector("#taskBarer").scrollLeft = left;

                    //选择任务条
                    const row = orow.getAttribute("row");
                    const bar = this.tasker.querySelector(".bar[data-row='" + row + "']");
                    this._renderBarSelected(bar, 0, 0);
                }

                //不是任务模式不处理拖放
                if (this.options.type === "event") return;

                this.draggedRow = orow;

                // 设置0.3秒延时开始拖拽, 防止点击时出现拖拽行内容
                this.dragTimer = setTimeout(() => {
                    this._startDragging(event);
                }, 300);

                const mouseMoveHandler = (e) => this.handleMouseMove(e);
                const mouseUpHandler = (e) => this.handleMouseUp(e);

                // 添加全局事件监听器
                document.addEventListener('mousemove', mouseMoveHandler);
                document.addEventListener('mouseup', () => {
                    document.removeEventListener('mousemove', mouseMoveHandler);
                    document.removeEventListener('mouseup', mouseUpHandler);
                    this._cancelDrag(); //清除
                    this._endDragging();
                    //console.log("mouseup!");
                }, { once: true });
            }

            _startDragging(event) {
                if (this.draggedRow) {
                    this.draggedRow.classList.add('dragging');

                    // 创建拖拽预览（可选）
                    const clone = this.draggedRow.cloneNode(true);
                    clone.style.position = 'fixed';
                    clone.style.pointerEvents = 'none';
                    clone.style.opacity = '0.75';
                    clone.style.zIndex = '9999';
                    clone.style.backgroundColor = '#e6f3ff';
                    clone.style.height = "20px";
                    clone.style.border = "1px solid #a0a0a0";
                    const headCols = this.container.querySelectorAll(".task-list .task-header .task-grid tr td");
                    clone.querySelectorAll("td").forEach((td, index) => {
                        if (index === 0) {
                            td.style.width = "0";
                        }
                        else {
                            td.style.width = headCols[index].offsetWidth + "px";
                        }
                    });
                    document.body.appendChild(clone);
                    this.dragPreview = clone;
                    this._updateDragPreviewPos(event);
                }
            }

            handleMouseMove(event) {
                // 如果鼠标移动距离过大，则取消拖拽
                const moveThreshold = 5; // 像素阈值
                const distance = Math.sqrt(
                    Math.pow(event.clientX - this.mouseDownX, 2) +
                    Math.pow(event.clientY - this.mouseDownY, 2)
                );

                if (distance > moveThreshold) {
                    this._cancelDrag();
                }

                if (this.dragPreview) {
                    this._updateDragPreviewPos(event);
                }
                this._updateDropTarget(event);
            }
            handleMouseUp(event) {

            }
            _cancelDrag() {
                if (this.dragTimer) {
                    clearTimeout(this.dragTimer);
                    this.dragTimer = null;
                }
            }

            _updateDragPreviewPos(event) {
                if (this.dragPreview && event) {
                    this.dragPreview.style.left = event.clientX + 10 + 'px';
                    this.dragPreview.style.top = event.clientY + 5 + 'px';
                }
            }

            _updateDropTarget(event) {
                // 移除之前的拖拽目标高亮
                if (this.dropTarget) {
                    this.dropTarget.classList.remove('drop-target');
                }

                // 查找当前鼠标位置的目标行
                const targetElement = document.elementFromPoint(event.clientX, event.clientY);
                const targetRow = targetElement.closest('tr');

                if (targetRow && targetRow !== this.draggedRow && targetRow.closest('table').classList.contains("task-grid")) {
                    // 判断鼠标位置是在行的上半部分还是下半部分
                    const rect = targetRow.getBoundingClientRect();
                    const isTopHalf = event.clientY < rect.top + rect.height / 2;

                    if (isTopHalf) {
                        // 在目标行上方
                        this.dropTarget = targetRow.previousElementSibling || null;
                    } else {
                        // 在目标行下方
                        this.dropTarget = targetRow;
                    }
                    // 高亮显示目标位置
                    if (this.dropTarget) {
                        this.dropTarget.classList.add('drop-target');
                    }
                } else {
                    this.dropTarget = null;
                }
            }

            _endDragging() {
                if (this.draggedRow) {
                    this.draggedRow.classList.remove('dragging');
                }

                if (this.dropTarget) {
                    this.dropTarget.classList.remove('drop-target');

                    if (this._moveToTarget()) {

                        //仅当放下位置有效时重新显示列表
                        //跨主任务移动时，修改上级任务,
                        const id = this.draggedRow.getAttribute("id");
                        const xid0 = this.draggedRow.getAttribute("xid");
                        const xid = this.dropTarget.getAttribute("xid");
                        this.refresh();
                        if (xid !== "0" && xid0 !== xid) {
                            const orow = this.container.querySelector("#taskList tbody tr[id='" + id + "']");
                            const irow = orow.getAttribute("row");
                            this._syncParentTask(irow);
                        }
                        //这里还需要修改前面所在父任务的信息！
                    }
                }

                if (this.dragPreview) {
                    document.body.removeChild(this.dragPreview);
                    this.dragPreview = null;
                }
                this.draggedRow = null;
                this.dropTarget = null;
            }

            _moveToTarget() {
                if (!this.draggedRow || !this.dropTarget) return false;

                // 获取当前行在tbody中的索引
                const currentIndex = Array.from(this.tbody.children).indexOf(this.draggedRow);
                const targetIndex = Array.from(this.tbody.children).indexOf(this.dropTarget);

                // 计算插入位置
                let insertBeforeElement = this.dropTarget;
                insertBeforeElement = this.dropTarget.nextElementSibling;

                //如果目标任务就是被拖任务的前面，则跳过
                if (insertBeforeElement === this.draggedRow) return false;
                const dragged_xid = parseInt(this.draggedRow.getAttribute("xid"));

                const children = [];
                this._pushChildren(children, this.draggedRow);
                if (this._isChild(children, this.dropTarget)) {
                    return false;
                }

                // 执行移动: 在目标行的下一行前面插入，使用insertBefore，这样可以避免需要index
                if (insertBeforeElement) {
                    //仅仅在同根·同级别下移动
                    let xid = parseInt(insertBeforeElement.getAttribute("xid"));
                    if (dragged_xid !== xid) return;

                    while (children.length > 0) {
                        this.tbody.insertBefore(children.shift(), insertBeforeElement);
                    }
                }
                else {
                    while (children.length > 0) {
                        this.tbody.appendChild(children.shift());
                    }
                }
                if (currentIndex > targetIndex) {
                    this._selectRow(targetIndex + 1);
                }
                else {
                    this._selectRow(targetIndex);
                }

                return true;
            }

            //判断目标行是否在源行集合中，如果在就得终止放下
            _isChild(sources, target) {
                const targetid = target.getAttribute("id");
                for (let i = 0; i < sources.length; i++) {
                    const sourceid = sources[i].getAttribute("id");
                    if (sourceid === targetid) {
                        return true;
                    }
                }
                return false;
            }

            _pushChildren(draggedrows, draggedrow) {
                draggedrows.push(draggedrow);
                const id = draggedrow.getAttribute("id");
                const summary = draggedrow.getAttribute("summary");

                if (summary === "1") {
                    let dragged = draggedrow.nextElementSibling;
                    if (dragged) {
                        let xid = dragged.getAttribute("xid");
                        while (xid && xid === id) {
                            this._pushChildren(draggedrows, dragged);

                            dragged = dragged.nextElementSibling;
                            if (dragged)
                                xid = dragged.getAttribute("xid");
                            else
                                xid = "";
                        }
                    }
                }

            }
            //***********************************

            //点击事件刻度显示事件标记线
            _drawTimeLine(xleft) {
                //xleft = xleft
                const barsvger = this.tasksvger;
                const timeline1 = barsvger.querySelector(".time-line1");
                if (timeline1) {
                    timeline1.setAttribute("x1", xleft);
                    timeline1.setAttribute("x2", xleft);
                }
                else {
                    this._drawLine(barsvger, xleft, 0, xleft, barsvger.getAttribute("height"), 1, this.options.colors.MarkLine, "time-line1", "3 1");
                }

                const timesvger = this.container.querySelector('#timeHeader').querySelector(".time-svger");

                if (timesvger.querySelector(".timemark1")) timesvger.querySelector(".timemark1").remove();
                this._drawInvertedTriangle(timesvger, xleft, 40 - 8, 7, "timemark1");

                if (timesvger.querySelector(".tipmark1")) timesvger.querySelector(".tipmark1").remove();
                //这里需要根据xleft计算出当天位置代表的时间
                const curtime = ganChart.Utils.getDateFromPosition(xleft, this.startDate, this.pixelsPerDay);
                const timestr = ganChart.Utils.formatDisplay(curtime)
                    + " " + this.locale.weekdays[curtime.getDay()]
                    + " " + ganChart.Utils.formatTimeHHmm(curtime) + "  ";
                if (xleft > 110) {
                    this._drawFOLabel(timesvger, { x: xleft - 110, y: 21 }, 100, 20, timestr, "tipmark1");
                }
                else {
                    this._drawFOLabel(timesvger, { x: xleft + 6, y: 21 }, 100, 20, timestr, "tipmark1");
                }
                const tipEl = timesvger.querySelector(".tipmark1");
                if (tipEl) {
                    const _tipClick = (e) => {
                        const barsvger = this.tasksvger;
                        const tl = barsvger.querySelector(".time-line1"); if (tl) tl.remove();
                        const sv = e.target.closest("svg"); if (sv) { const tm = sv.querySelector(".timemark1"); if (tm) tm.remove(); }
                        if (e.target.classList.contains("tipmark1")) e.target.remove(); else { const closest = e.target.closest(".tipmark1"); if (closest) closest.remove(); }
                    };
                    tipEl.addEventListener("click", _tipClick);
                    if (!this._dynamicHandlers) this._dynamicHandlers = [];
                    this._dynamicHandlers.push({ el: tipEl, type: 'click', handler: _tipClick });
                }

                const timeEl = timesvger.querySelector(".timemark1");
                if (timeEl) {
                    const _timeClick = (e) => {
                        const barsvger = this.tasksvger;
                        const tl = barsvger.querySelector(".time-line1"); if (tl) tl.remove();
                        if (e.target.parentElement) { const t = e.target.parentElement.querySelector(".tipmark1"); if (t) t.remove(); }
                        e.target.remove();
                    };
                    timeEl.addEventListener("click", _timeClick);
                    if (!this._dynamicHandlers) this._dynamicHandlers = [];
                    this._dynamicHandlers.push({ el: timeEl, type: 'click', handler: _timeClick });
                }
            }

            //任务变化同步列表
            _updateItem(bar) {
                const id = bar.dataset.id;
                const irow = parseInt(bar.dataset.row);
                const name = bar.dataset.text;
                const istart = parseInt(bar.dataset.start);
                const iend = parseInt(bar.dataset.end);
                const imilestone = parseInt(bar.dataset.milestone);

                const type = bar.dataset.type;
                const series = this.series_map[type];
                const type_title = series ? series.title : type;


                const assignee = bar.dataset.assignee;
                const assignee_title = this.assignees_map[assignee];

                const iprogress = parseInt(bar.dataset.progress);
                const desc = bar.dataset.desc;
                const otr = this.container.querySelector("#taskList #tasktable .task-grid tbody tr[row='" + irow + "']");
                if (!otr) return;

                const path = otr.getAttribute("path");
                const tds = otr.querySelectorAll("td");

                this.options.item.fields.forEach((fld, index) => {
                    const col = index + 1;
                    switch (fld.id) {
                        case "name":
                            tds[col].setAttribute("val", name);
                            tds[col].textContent = path + " " + name;
                            break;
                        case "start":
                            tds[col].setAttribute("val", istart);
                            tds[col].textContent = this._getDateString(new Date(istart));
                            otr.setAttribute("start", istart);
                            this._syncParentTask(irow);
                            break;
                        case "end":
                            tds[col].setAttribute("val", iend);
                            tds[col].textContent = this._getDateString(new Date(iend));
                            otr.setAttribute("end", iend);
                            this._syncParentTask(irow);
                            break;
                        case "type":
                            tds[col].setAttribute("val", type);
                            tds[col].textContent = type_title;
                            break;
                        case "assignee":
                            tds[col].setAttribute("val", assignee);
                            tds[col].textContent = assignee_title;
                            break;
                        case "milestone":
                            tds[col].setAttribute("val", imilestone);
                            if (imilestone === 1)
                                tds[col].textContent = "√";
                            else
                                tds[col].textContent = "";
                            break;
                        case "progress":
                            tds[col].setAttribute("val", iprogress);
                            tds[col].textContent = iprogress + "%";
                            break;
                        case "desc":
                            tds[col].setAttribute("val", desc);
                            tds[col].textContent = desc;
                            break;
                    }
                });
            }


            //同步父任务时间：start,end，父任务不能修改，只能通过子任务改变
            _syncParentTask(irow) {
                const tbody = this.container.querySelector("#taskList #tasktable table tbody");

                const orow = tbody.querySelector("tr[row = '" + irow + "']");
                let xid = orow.getAttribute("xid");

                //从当前行根据xid往上同步所有parents
                const visited = new Set();
                while (xid && xid !== "0") {
                    if (visited.has(xid)) break;
                    visited.add(xid);

                    let minstart = new Date("2049/12/31").getTime();
                    let maxend = 0;
                    tbody.querySelectorAll("tr[xid='" + xid + "']").forEach(o => {
                        const istart = parseInt(o.getAttribute("start"));
                        const iend = parseInt(o.getAttribute("end"));
                        if (istart < minstart) minstart = istart;
                        if (iend > maxend) maxend = iend;
                    });

                    //修改父项目参数：start,end
                    const prow = tbody.querySelector("tr[id = '" + xid + "']");
                    if (!prow) break;

                    const xrow = prow.getAttribute("row");
                    prow.setAttribute("start", minstart);
                    prow.setAttribute("end", maxend);
                    //修改父行显示单元值和内容
                    const pcols = prow.querySelectorAll("td");
                    pcols[this.field_Start.index + 1].textContent = this._getDateString(new Date(minstart));
                    pcols[this.field_Start.index + 1].setAttribute("val", minstart);
                    pcols[this.field_End.index + 1].textContent = this._getDateString(new Date(maxend));
                    pcols[this.field_End.index + 1].setAttribute("val", maxend);

                    //修改父任务条参数
                    const pbar = this.tasker.querySelector(".bar[data-row='" + xrow + "']");
                    if (!pbar) return;
                    pbar.dataset.start = minstart;
                    pbar.dataset.end = maxend;
                    this._renderBar(pbar);
                    if (this.options.type === "task") this._refreshLinks(this.tasksvger, pbar);

                    xid = prow.getAttribute("xid");
                }
            }

            loadData(items) {
                this.currentRow = 0;
                this.currentTime = new Date();

                //数据先格式化成内部格式
                //任务数据有tree格式和list格式，插件内部使用list格式
                if (this.options.type === "task" && items.hasOwnProperty("items")) {
                    this.options.title.text = items.itemName;
                    items.level = 0;
                    items.order = 1;
                    items.path = "";
                    const newitems = [];
                    //从tree格式转换为list格式，item中的属性名称也有变化
                    this._tranItems(items, newitems);
                    items = newitems;

                }

                this._initData(items);
                this._renderLegend();

                this._loadHolidays(); // 加载节假日

                this.render();
            }

            //返回数据：changed--仅仅变化的任务
            getData(changed) {
                if (changed==null) changed=false;

                //先保存
                this.saveData();

                let items = [];
                this.items.forEach((item, index) => {
                    const newitem = JSON.parse(JSON.stringify(item)); // { id: task.id, name: task.name, data: [] };
                    const newdata = [];
                    item.data.forEach(data => {
                        const status = parseInt(data.status);
                        if ((changed && status > 0) || !changed) {
                            if (this.options.type === "event") {
                                newdata.push({
                                    id: data.id,
                                    text: data.text,
                                    type: data.type,
                                    category: data.category,
                                    start: ganChart.Utils.formatFullDate(data.start),
                                    end: ganChart.Utils.formatFullDate(data.end),
                                    progress: data.progress,
                                    status: data.status,
                                    desc: data.desc
                                });
                            }
                            else {
                                newdata.push({
                                    taskId: data.taskId,
                                    type: data.type,
                                    lag: data.lag, //仅仅参考，显示图形时不需要
                                    status: data.status
                                });
                            }
                        }
                    });
                    newitem.data = newdata;
                    if (changed) {
                        if (parseInt(item.status) > 0) {
                            items.push(newitem);
                        }
                    }
                    else {
                        items.push(newitem);
                    }
                });
                return items;
            }

            //在刷新前需要将bar.dataset数据保存到items中
            saveData() {
                const items = [];
                const barer = this.tasker; // this.container.querySelector('#taskBars');
                const svger = this.tasksvger; // barer.querySelector("svg");
                this.container.querySelectorAll("#taskList #tasktable tbody tr").forEach((orow, index) => {
                    const item = {};
                    item.id = orow.getAttribute("id");
                    item.xid = orow.getAttribute("xid");

                    item.row = index;  //重新编号！
                    orow.querySelectorAll("td").forEach((td, index) => {
                        //index=0为op列
                        if (index === 0) return;
                        const fld = this.options.item.fields[index - 1];
                        switch (fld.id) {
                            case "start":
                            case "end":
                                item[fld.id] = parseInt(td.getAttribute("val"));
                                break;
                            default:
                                item[fld.id] = td.getAttribute("val");
                                break;
                        }
                    });
                    item.status = orow.getAttribute("status");
                    item.level = orow.getAttribute("level");
                    item.summary = orow.getAttribute("summary");

                    //任务引用的行
                    const row = orow.getAttribute("row");
                    const bars = barer.querySelectorAll(".bar[data-row='" + row + "']");
                    item.data = [];
                    if (this.options.type === "event") {
                        bars.forEach(bar => {
                            const id = bar.dataset.id;
                            const text = bar.dataset.text;
                            const start = new Date(parseInt(bar.dataset.start));
                            const end = new Date(parseInt(bar.dataset.end));
                            const type = bar.dataset.type;
                            const col = parseInt(bar.dataset.col);
                            //const catEntry = (col !== undefined && this.options.task.categories[col]);
                            const category = (col === undefined || col ===0)? "X":"Y"; // catEntry ? catEntry.type : "X";

                            const status = parseInt(bar.dataset.status);
                            const progress = parseInt(bar.dataset.progress);
                            const desc = bar.dataset.desc;
                            item.data.push({ id: id, text: text, type: type, category: category, col: col, start: start, end: end, progress: progress, desc: desc, status: status });
                        });
                    }
                    else {
                        const bar = barer.querySelector(".bar[data-row='" + row + "']");
                        if (bar) {
                            item.id = bar.dataset.id;
                            item.type = bar.dataset.type;
                            item.category = "X";
                            item.col = 0;
                            item.text = bar.dataset.text;
                            item.assignee = bar.dataset.assignee;
                            item.start = new Date(parseInt(bar.dataset.start));
                            item.end = new Date(parseInt(bar.dataset.end));
                            item.milestone = bar.dataset.milestone;
                            item.progress = parseInt(bar.dataset.progress);

                            item.desc = bar.dataset.desc;
                            item.status = parseInt(bar.dataset.status);
                            item.items = []; //子项目
                            item.data = [];  //参照连接
                            svger.querySelectorAll("path[srcid='" + item.id + "']").forEach(link => {
                                const refid = link.getAttribute("refid");
                                const reftype = link.getAttribute("type");
                                const refbar = this.tasker.querySelector(".bar[data-id='" + refid + "']");
                                const lag = this._getDeltaDays(bar, refbar, reftype);
                                item.data.push({ taskId: refid, type: reftype, lag: lag });
                            });
                            //console.log(item);
                        }
                    }
                    items.push(item);
                });

                //生成tree.path
                const root = { id: "0", xid: "0", name: this.options.title.text, level: 0, items: [] };
                const nodes = this._mapArrayToTree(items, root);
                root.items = nodes;
                //更新items中元素的path
                this._updateNodePath(nodes, items);
                this.tree = root;
                this.items = items;
            }

            getTreeData() {
                this.saveData();
                return this.tree;
            }

            // 按需加载导出 PDF 所需的外部库（html2canvas, jsPDF）
            async _ensurePdfLibsLoaded() {
                const script = document.currentScript || document.querySelector('script[src*="kayang.ganchart.js"]');
                const baseUrl = script ? new URL('.', script.src).href : '';
                const jspdfUrl = (this.options ?.cdn ?.jspdf) || `${baseUrl}jspdf.umd.min.js`;
                const html2canvasUrl = (this.options ?.cdn ?.html2canvas) || `${baseUrl}html2canvas.min.js`;

                const toLoad = [];
                if (typeof html2canvas === 'undefined') {
                    toLoad.push(html2canvasUrl);
                }
                if (typeof window.jspdf === 'undefined') {
                    toLoad.push(jspdfUrl);
                }
                if (toLoad.length === 0) return;
                try {
                    await Promise.all(toLoad.map(src => ganChart.Utils.loadScript(src)));
                }
                catch (e) {
                    throw new Error('Failed to load PDF export libraries: ' + e.message);
                }
                if (typeof html2canvas === 'undefined' || typeof window.jspdf === 'undefined') {
                    throw new Error('exportPdf requires html2canvas and jsPDF. Failed to load them.');
                }
            }

            //导出pdf
            //导出分taskList和taskBarer两个区，每个区都可能存在左右和上下滚动
            async exportPdf() {
                // 按需懒加载外部依赖，减少初始包体积
                await this._ensurePdfLibsLoaded();

                //top=50,包含了标题
                const margin = { left: 30, top: 50, right: 30, bottom: 30 };          //offsetWidth;

                const container = this.container.querySelector(".time-container"); // container.querySelector('.task-area'); // 你的任务区域选择器
                //内容
                const taskArea = container.querySelector(".svger");

                //滚动区
                const taskBarer = container.querySelector("#taskBarer");
                const lstcontainer = this.container.querySelector(".task-list");

                const lstWidth = lstcontainer.clientWidth;
                const originalWidth = taskArea.clientWidth;
                const originalHeight = taskArea.clientHeight; //.offsetHeight;

                // 计算需要多少个片段
                const segmentWidth = taskBarer.clientWidth; // 1000; // 每个片段的宽度
                const rowHeight = taskBarer.clientHeight;

                //滚动容器
                let totalWidth = originalWidth; // taskBarer.scrollWidth;
                let totalHeight = originalHeight; // taskBarer.scrollHeight;
                const hasScroll_X = totalWidth > taskBarer.clientWidth;

                const segmentsCount = Math.ceil(totalWidth / segmentWidth);
                const rowcount = Math.ceil(totalHeight / rowHeight);

                const mask = document.createElement('div');
                const maskrect = this.container.getBoundingClientRect();
                mask.style.cssText = `position: fixed; top: ${maskrect.top}px; left: ${maskrect.left}px; width: ${maskrect.width}px; height: ${maskrect.height}px; background: rgba(255, 255, 255, 0.6); z-index: 9999; cursor: wait; display: flex; justify-content: center; align-items: center;font-size: 16px; color: #333;`;
                mask.textContent = this.locale.pdf_exporting + ' (ESC ' + this.locale.btn_cancel + ')';
                this.container.appendChild(mask);

                // ESC 取消导出标志
                this._cancelPdf = false;
                const onKeyDown = (e) => {
                    if (e.key === 'Escape' || e.keyCode === 27) {
                        this._cancelPdf = true;
                        mask.textContent = this.locale.pdf_canceling;
                    }
                };
                document.addEventListener('keydown', onKeyDown);

                try {
                    this._resetSelected();
                    //每一个行单元存放segments[]
                    const rows = [];
                    for (let row = 0; row < rowcount; row++) {
                        if (this._cancelPdf) break;

                        let top = row * rowHeight;
                        let y = 0;
                        let height = rowHeight;

                        if (row === 0) {
                            y = 0;
                            height = rowHeight + 40;
                        }
                        else {
                            if (originalHeight - top < rowHeight) {
                                y = rowHeight - (originalHeight - top) + 40;
                                height = rowHeight - y;
                            }
                            else {
                                y = 40;
                                height = rowHeight;
                            }
                        }

                        // 恢复原始状态
                        taskBarer.scrollLeft = 0;
                        taskBarer.scrollTop = top;
                        // 等待DOM更新
                        await new Promise(resolve => setTimeout(resolve, 100));
                        if (this._cancelPdf) break;

                        const segments = [];
                        let canvas = await html2canvas(lstcontainer, {
                            x: 0, y: y, width: lstcontainer.clientWidth, height: height,
                            scale: 2.0
                        });

                        segments.push(canvas);
                        totalWidth += lstcontainer.clientWidth;

                        for (let i = 0; i < segmentsCount; i++) {
                            if (this._cancelPdf) break;

                            const left = i * segmentWidth;
                            let x = 0;
                            let width = segmentWidth;
                            if (hasScroll_X && (originalWidth - left < segmentWidth)) {
                                x = segmentWidth - (originalWidth - left);
                                width = segmentWidth - x;
                            }
                            else if (originalWidth < segmentWidth) {
                                width = originalWidth;
                            }

                            // 临时设置可见区域
                            taskBarer.scrollLeft = left;
                            taskBarer.scrollTop = top;
                            // 等待DOM更新
                            await new Promise(resolve => setTimeout(resolve, 100));
                            if (this._cancelPdf) break;

                            const canvas = await html2canvas(container, {
                                x: x,
                                y: y,
                                width: width,
                                height: height, //originalHeight,
                                scale: 2.0
                                ,onclone: (clonedDoc) => {
                                    clonedDoc.querySelectorAll('.diamond').forEach(el => {
                                        el.style.transform = 'rotate(45deg)';
                                    });
                                }
                            });

                            segments.push(canvas);
                        }
                        if (!this._cancelPdf) rows.push(segments);
                    }

                    // 如果被取消则跳过 PDF 生成
                    if (!this._cancelPdf) {
                        const savedLeft = this.currentLeft;
                        const savedTop = this.currentTop;
                        // ... 导出逻辑 ...
                        taskBarer.scrollLeft = 0;
                        taskBarer.scrollTop = 0;
                        // 延迟恢复用户位置
                        setTimeout(() => {
                            taskBarer.scrollLeft = savedLeft;
                            taskBarer.scrollTop = savedTop;
                        }, 50);

                        // 使用 jsPDF 拼接图片
                        const pdfWidth = originalWidth + lstWidth + margin.left + margin.right;
                        const pdfHeight = originalHeight + margin.top + margin.bottom;
                        const { jsPDF } = window.jspdf;
                        const pdf = new jsPDF({
                            orientation: 'landscape',
                            unit: 'px',
                            format: [pdfWidth, pdfHeight]
                        });

                        // 先绘制标题（留出顶部边距）：使用显示标题图像，否则会有汉字乱码问题
                        const titler = this.container.querySelector(".title");
                        const titleWidth = titler.clientWidth;
                        const titleHeight = titler.clientHeight;
                        const canvasTitle = await html2canvas(titler, {x: 0,y: 0,width: titleWidth,height: titleHeight,scale: 2.0});
                        pdf.addImage(canvasTitle.toDataURL('image/jpeg', 1.0), 'jpeg', margin.left + 0, margin.top - 25, titleWidth, titleHeight);

                        pdf.setFontSize(20);
                        const datestr = new Date().toLocaleDateString() + " " + new Date().toLocaleTimeString();
                        pdf.text(datestr, pdfWidth-200, margin.top - 6, { align: 'left' });

                        let currentY = 0;
                        rows.forEach((segs, rindex) => {
                            let imgHeight = 0;
                            let currentX = 0;
                            segs.forEach((segment, index) => {
                                const imgWidth = segment.width * 0.5;
                                imgHeight = segment.height * 0.5;
                                const imgData = segment.toDataURL('image/jpeg', 1.0);
                                pdf.addImage(
                                    imgData,
                                    'jpeg',
                                    margin.left + currentX,
                                    margin.top + currentY,
                                    imgWidth,
                                    imgHeight
                                );
                                currentX += imgWidth;
                            });
                            currentY += imgHeight;
                        });

                        pdf.setDrawColor(150, 150, 150); // 灰色边框
                        pdf.setLineWidth(0.5);
                        // 距离页面边缘留出 10mm 的边距画一个大框
                        pdf.rect(margin.left, margin.top, pdfWidth - margin.right - margin.left, pdfHeight - margin.bottom - margin.top);

                        const pdfname = this.options.title.text + ".pdf";
                        pdf.save(pdfname);
                    }
                }
                finally {
                    document.removeEventListener('keydown', onKeyDown);
                    this._cancelPdf = false;
                    if (mask.parentNode) mask.parentNode.removeChild(mask);
                }
            }

            //导出json数据
            saveFile() {
                const fileName = this.options.title.text + ".json";
                // 1. 创建 Blob 对象
                const blob = new Blob([JSON.stringify(this.getData(), null, 4)], { type: "text/json" });

                // 2. 生成临时 URL
                const url = URL.createObjectURL(blob);

                // 3. 创建隐藏的 a 标签并触发下载
                const link = document.createElement('a');
                link.href = url;
                link.download = fileName; // 指定下载的文件名
                link.style.display = 'none';
                document.body.appendChild(link);
                link.click();

                // 4. 善后：移除标签并释放内存 URL
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            }

            //打开本地 JSON 文件并加载数据
            _openFile() {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json,application/json';
                input.style.display = 'none';
                document.body.appendChild(input);

                input.addEventListener('change', (e) => {
                    const file = input.files[0];
                    if (!file) {
                        document.body.removeChild(input);
                        return;
                    }
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        try {
                            const data = JSON.parse(e.target.result);
                            // 支持两种数据格式：直接的数组 或 包含 items 属性的对象
                            const items = Array.isArray(data) ? data : (data.items || data.data || data);
                            this.loadData(items);
                        } catch (err) {
                            alert(this.locale.msg_jsonParseFail + err.message);
                        }
                        document.body.removeChild(input);
                    };
                    reader.onerror = () => {
                        alert(this.locale.msg_fileReadFail);
                        document.body.removeChild(input);
                    };
                    reader.readAsText(file);
                    this.fileName=file.name;
                });

                // 用户取消选择时也要清理
                input.addEventListener('cancel', () => {
                    document.body.removeChild(input);
                });
                // 兼容：点击取消也会触发 window focus 变化；用 window focus 兜底清理
                const onFocus = () => {
                    window.removeEventListener('focus', onFocus);
                    setTimeout(() => {
                        if (input.parentNode) document.body.removeChild(input);
                    }, 300);
                };
                window.addEventListener('focus', onFocus);

                input.click();
            }

            //将数据按id,xid关系生成tree结构
            _mapArrayToTree(items, root) {
                // 1. 创建一个 Map 映射表，用于通过 id 快速查找节点（O(1) 时间复杂度）
                const map = {};
                const tree = [];

                map[root.id] = root;
                // 第一次遍历：初始化 map，并为每个节点预先创建好空的 children 数组
                items.forEach(item => {
                    map[item.id] = { ...item, items: [] };
                });

                // 第二次遍历：建立父子关系
                items.forEach(item => {
                    const currentNode = map[item.id]; // 当前节点
                    
                    // 如果 xid 等于根节点标识（如 0），说明它是顶级节点，直接放入结果数组
                    if (item.xid === "0") {
                        tree.push(currentNode);
                    } else {
                        // 否则，去 map 里找它的父节点
                        const parentNode = map[item.xid];
                        // 如果父节点存在，将当前节点推入父节点的 children 中
                        if (parentNode) {
                            parentNode.items.push(currentNode);
                        }
                    }
                });
                this._generatePath(tree);
                return tree;
            }

            //产生章节编号path
            _generatePath(nodes, parentPath = []) {
                nodes.forEach((node, index) => {
                    // 当前节点的序号 = 当前索引 + 1
                    const currentNumber = String(index + 1);
                    // 拼接生成当前节点的完整 path
                    node.path = [...parentPath, currentNumber].join('.');

                    // 如果有子节点，递归处理下一层，并把当前路径传下去
                    if (node.items && node.items.length > 0) {
                        this._generatePath(node.items, [...parentPath, currentNumber]);
                    }
                });
            }

            // 深度优先遍历（递归版）
            _updateNodePath(nodes, items) {
                nodes.forEach(node => {
                    // 1. 先处理当前节点（比如打印、收集数据）
                    const row = parseInt( node.row);
                    items[row].path = node.path;
                    // 2. 如果有子节点，就递归调用自己
                    if (node.items && node.items.length > 0) {
                        this._updateNodePath(node.items, items);
                    }
                });
            }

            refresh() {
                this.saveData();
                this._initData(this.items);
                this.render();
            }

            //创建图例，因为跟数据相关，要放在tranData后面执行
            _renderLegend() {
                const legendContainer = this.container.querySelector(".legender");
                legendContainer.innerHTML = "";

                if (!this.options.legend || this.options.legend.show !== true) return false;
                if (this.options.task.series.length < 2) return false;

                //创建图例：每1个系列1个
                this.options.task.series.forEach((oneseries, seriesIndex) => {
                    if (!oneseries.hasOwnProperty("init")) return;

                    // Legend item
                    const legendItem = document.createElement("li");
                    legendItem.classList.add("legend-item");
                    legendItem.dataset.id = oneseries.type;
                    // Color box
                    const colorBox = document.createElement("div");
                    colorBox.classList.add("legend-box");
                    colorBox.style.backgroundColor = oneseries.bgColor;
                    legendItem.appendChild(colorBox);

                    // Label
                    const label = document.createElement("span");
                    label.textContent = oneseries.title;
                    legendItem.appendChild(label);

                    const _legendClick = (e) => {
                        e.stopPropagation();
                        const item = e.target.closest(".legend-item");

                        if (!item || !item.classList.contains("legend-item")) return false;
                        const type = item.dataset.id;
                        item.classList.toggle("legend-hidden");
                        const isVisible = !item.classList.contains("legend-hidden");
                        const svger = this.tasksvger;
                        const bars = this.tasker.querySelectorAll(".bar");
                        bars.forEach(bar => {
                            if (bar.dataset.type === type) {
                                bar.classList.toggle("hidden", !isVisible);
                                const taskid = bar.dataset.id;
                                svger.querySelectorAll("path.reflink[srcid='" + taskid + "'],path.reflink[refid='" + taskid + "']").forEach(link => { link.classList.toggle("hidden", !isVisible); });
                                svger.querySelectorAll("foreignObject[srcid='" + taskid + "'],foreignObject[refid='" + taskid + "']").forEach(link => { link.classList.toggle("hidden", !isVisible); });
                            }
                        });
                    };
                    legendItem.addEventListener('click', _legendClick);
                    if (!this._dynamicHandlers) this._dynamicHandlers = [];
                    this._dynamicHandlers.push({ el: legendItem, type: 'click', handler: _legendClick });
                    legendContainer.appendChild(legendItem);
                });
            };

            //加载假期、调休等特别日集，由服务端返回
            _loadHolidays() {
                //统一日期格式：m/d/yyyy
                //this.holidays = ['3/3/2026', '3/8/2026'];
                let hdays = [];
                this.holidays.forEach(date => {
                    date = ganChart.Utils.formatDate(date);
                    hdays.push(date);
                });
                this.holidays = hdays;
                ////周末调休上班
                hdays = [];
                this.weekendOns.forEach(date => {
                    date = ganChart.Utils.formatDate(date);
                    hdays.push(date);
                });
                this.weekendOns = hdays;
                ////工作日调休假
                hdays = [];
                this.workdayOffs.forEach(date => {
                    date = ganChart.Utils.formatDate(date);
                    hdays.push(date);
                });
                this.workdayOffs = hdays;
            }

            _initData(items) {
                //初始化开始和结束日期
                let startdate0 = ganChart.Utils.dateTruncate(new Date(), "month");
                let enddate0 = ganChart.Utils.dateTruncateEnd(new Date(), "month");
                let max_col = 0;
                let iseed = 100;

                items.forEach(item => {
                    if (this.options.type === "event") {
                        if (!item.hasOwnProperty("data")) item.data = [];
                        item.data.forEach(task => {
                            if (!task.hasOwnProperty("type") || !this.series_map[task.type]) task.type = this.default_type;

                            const series = this.series_map[task.type];
                            this.options.task.series[series.index].init = true;

                            if (!task.hasOwnProperty("id")) task.id = "ID_" + iseed++;

                            const dstart = new Date(task.start);
                            const dend = ganChart.Utils.setToEndOfDay(task.end);

                            //剪裁到最小分钟值
                            task.start = new Date(this._roundDownTominInterval(dstart.getTime()));
                            task.end = new Date(this._roundDownTominInterval(dend.getTime()));

                            if (task.start < startdate0) {
                                startdate0 = task.start;
                            }
                            if (task.end > enddate0) {
                                enddate0 = task.end;
                            }

                            if (!task.hasOwnProperty("text")) task.text = "";

                            //默认分配：X
                            let col = 0;
                            if (!task.hasOwnProperty("category")) {
                                task.category = "X";
                            }

                            const cat = task.category;
                            if (cat.toLowerCase()==='y') col = 1;
                            if (col > max_col) max_col = col;
                            task.col = col; //根据category转换为col，便于后面的render，保存时转为category
                        });
                    }
                    else {
                        if (!item.hasOwnProperty("type") || item.type == null || item.type === '') 
                            item.type = this.default_type;
                        if (!this.series_map[item.type]) {
                            item.type = Object.keys(this.series_map).find(k => k !== '_S' && k !== '_Z') || '_S';
                        }
                        
                        const series = this.series_map[item.type];
                        this.options.task.series[series.index].init = true;

                        if (!item.hasOwnProperty("milestone")) item.milestone = 0;
                        if (String(item.milestone) === "true" || item.milestone === "1") {
                            item.milestone = 1;
                            item.type = "_Z";
                            item.end = item.start || new Date;
                        }
                        else {
                            item.milestone = 0;
                        }

                        if (!item.hasOwnProperty("assignee")) item.assignee = "";
                        if (!item.hasOwnProperty("progress")) item.progress = 0;

                        let assignee = item.assignee;
                        const assitem = this._findItemByStr(this.options.task.assignees, assignee);
                        if (assitem) {
                            item.assignee = assitem.id;
                        }

                        if (item.hasOwnProperty("start") && item.start) {
                            const dstart = new Date(item.start);
                            const dend = ganChart.Utils.setToEndOfDay(item.end);

                            //剪裁到最小分钟值
                            item.start = new Date(this._roundDownTominInterval(dstart.getTime()));
                            item.end = new Date(this._roundDownTominInterval(dend.getTime()));

                            if (item.start < startdate0) {
                                startdate0 = item.start;
                            }
                            if (item.end > enddate0) {
                                enddate0 = item.end;
                            }
                        }
                        
                        item.text = item.name;
                        item.col = 0;
                    }
                });
                
                if (max_col>0) 
                    this.categoriesCount=2;
                else 
                    this.categoriesCount = this.options.task.enableParallel?2:1;
            
                this.rows = items.length;
                this.items = items;

                this.minDate = startdate0;
                this.maxDate = enddate0;
                this._initViewSpan();
            }

            //将tree结构项目转为list,便于显示和处理
            _tranItems(root, items) {
                const rootid = root.hasOwnProperty("itemId") ? root.itemId : 0;
                const path = root.path;
                let level = root.level;
                let order = 1;

                let tostart = new Date("2049/1/1");
                let toend = new Date("2000/1/1");
                let minstart = tostart;
                let maxend = toend;
                if (root.hasOwnProperty("items")) {
                    root.items.forEach(item => {
                        const rawId = item.hasOwnProperty("itemId") ? item.itemId : item.id;
                        const id = isNaN(parseInt(rawId)) ? rawId : parseInt(rawId);

                        let name = item.hasOwnProperty("itemName") ? item.itemName : (item.name || "");

                        //startDate,endDate为日期格式
                        const start = item.hasOwnProperty("startDate") ? new Date(item.startDate) : new Date();
                        const end = item.hasOwnProperty("endDate") ? new Date(item.endDate) : toend;
                        if (start < minstart) minstart = start;
                        if (end > maxend) maxend = end;

                        item.level = level + 1;
                        item.path = this._getItemPath(item.level, path, order);
                        order++;

                        const milestone = item.hasOwnProperty("milestone") ? item.milestone : 0;

                        //如果有子任务则该任务总是为汇总任务
                        let summary = item.hasOwnProperty("summary") ? item.summary : 0;
                        if (item.hasOwnProperty("items")) summary = 1;
                        item.summary = summary;
                        if (summary === 1) item.type = '_S';
                        const type = item.hasOwnProperty("type") ? item.type : this.default_type;
                        let data = item.hasOwnProperty("data") ? item.data : [];

                        //收录根任务
                        items.push({ id: id, xid: rootid, name: name, start: start, end: end, index: items.length, level: item.level, path: item.path, type: type, summary: summary, milestone: milestone,data:data });

                        //收录子任务
                        if (item.hasOwnProperty("items")) {
                            this._tranItems(item, items);
                        }
                    });
                    //根据子任务修改汇总任务的开始和结束日期
                    const newroot = items.find(it => it.id === rootid);
                    if (newroot) {
                        newroot.start = minstart;
                        newroot.end = maxend;
                    }
                }
            }

            //返回项目的章节号
            _getItemPath(level, path, order) {
                if (level === 1) {
                    return order;
                }
                else {
                    return path + "." + order;
                }
            }

            //从小数组获取id，str可能是id，也可能是title
            _findItemByStr(array, str) {
                return array.find(item => item.id === str || item.title === str);
            }

            //重新计算视图下的开始、结束日期
            _initViewSpan() {
                switch (this.currentView) {
                    case 'year':
                        {
                            this.startDate = ganChart.Utils.dateTruncate(this.minDate, 'year');
                            this.endDate = ganChart.Utils.addDays(  ganChart.Utils.dateTruncateEnd(this.maxDate, 'year'),31);
                        }
                        break;
                    case 'month':
                        {
                            this.startDate = ganChart.Utils.dateTruncate(this.minDate, 'month');
                            this.endDate = ganChart.Utils.dateTruncateEnd(this.maxDate, 'month');
                        }
                        break;

                    case 'week':
                        {
                            this.startDate = ganChart.Utils.dateTruncate(this.minDate, 'week');
                            this.endDate = ganChart.Utils.dateTruncateEnd(this.maxDate, 'week');
                        }
                        break;
                    case 'day':
                    default:
                        {
                            this.startDate = ganChart.Utils.addDays(ganChart.Utils.formatDate(this.minDate), 0);
                            this.endDate = ganChart.Utils.addDays(ganChart.Utils.formatDate(this.maxDate), 0);
                        }
                        break;
                }

                const days = ganChart.Utils.dateDiffInDays(this.startDate, this.endDate);
                this.viewSpan = Math.floor(days);
            }

            render() {
                //清除定时器：显示编辑器
                if (this.hideTimeout) {
                    clearTimeout(this.hideTimeout);
                }
                this.tasker.innerHTML = "";
                this._renderTitle();
                this._renderItems();
                this._renderTimeHeader();
                this._renderBars();
                this._renderBacks();

                if (this.options.type === "task") this._renderLinks();

                this._toSelected();

                this._adjustLayout();
            }

            //调整布局等大小
            _adjustLayout() {
                if (!this.options.title.show) {
                    this.container.querySelector(".gbody").style.height = "calc(100% - 0px)";
                }
                const tasktable = this.container.querySelector("#tasktable");
                const listheight = (this.items.length + 1) * this.rowHeight;

                tasktable.style.height = listheight + "px";

                //#taskList高度由items.length决定，不会变化
                const taskLister = this.container.querySelector("#taskList");
                const taskListerheight = taskLister.offsetHeight;

                //task grid
                const taskbarer = this.container.querySelector("#taskBarer");

                //task svg高度由 taskheight决定
                //#taskLister是task-grid的容器，显示实际高度为listHeight=(items.length+1)*this.rowHeight
                //#taskList是#taskLister的滚动容器，高度为    height: calc(100% - 40px);
                //当#taskList出现竖直滚动(hidden)时 任务.svger的高度与#taskLister一致，否则与#taskList一致(有横向滚动时-9)
                const tasksvger = this.tasksvger; // taskbarer.querySelector(".svger");
                if (taskLister.scrollHeight > taskLister.clientHeight) {
                    tasksvger.setAttribute("height", listheight);
                }
                else {
                    tasksvger.setAttribute("height", taskListerheight - 19);
                }

                //同步列宽
                const headCols = this.container.querySelector(".gbody .task-header .task-grid tr").querySelectorAll("td");
                const firstRow = this.container.querySelector("#tasktable .task-grid tbody tr");
                if (!firstRow) return; // 空数据，无需同步列宽
                firstRow.querySelectorAll("td").forEach((td, index) => {
                    headCols[index].style.width = td.offsetWidth + "px";
                    headCols[index].style.minWidth = td.offsetWidth + "px";
                });


                //如果任务区有滚动，时间刻度容器宽度-16px，放置任务区滚动时上下对不齐
                if (taskbarer.scrollHeight > taskbarer.clientHeight) {
                    this.container.querySelector("#timeHeader").style.width = "calc(100% - 16px)";
                }
                else {
                    this.container.querySelector("#timeHeader").style.width = "";
                }

                if (taskbarer.scrollWidth > taskbarer.clientWidth) {
                    this.container.querySelector("#taskList").style.height = "calc(100% - 40px - 16px)";
                }
                else {
                    this.container.querySelector("#taskList").style.width = "";
                }
                
            }

            //显示标题和本次数据所覆盖的日期范围
            _renderTitle() {
                if (this.options.type === "task") {
                    this.container.querySelector(".gheader .title").innerHTML = this.options.title.text + "(" + ganChart.Utils.formatDate(this.minDate) + "-" + ganChart.Utils.formatDate(this.maxDate) + ")";
                    this.container.querySelector('#dateRange').textContent = ganChart.Utils.formatDate(this.startDate) + "-" + ganChart.Utils.formatDate(this.endDate);
                }
                else {
                    this.container.querySelector(".gheader .title").innerHTML = this.options.title.text;
                    this.container.querySelector('#dateRange').textContent = ganChart.Utils.formatDate(this.startDate) + "-" + ganChart.Utils.formatDate(this.endDate);
                }
            }

            //渲染任务列表
            _renderItems() {
                const list = this.container.querySelector('#tasktable .task-grid tbody');
                const fragment = document.createDocumentFragment();
                this.items.forEach((item, index) => {
                    const status = ("status" in item) ? item.status : 0;
                    const level = item.hasOwnProperty("level") ? item.level : 1;
                    const xid = item.hasOwnProperty("xid") ? item.xid : 0;
                    const start = item.hasOwnProperty("start") ? new Date(item.start).getTime() : "";
                    const end = item.hasOwnProperty("end") ? new Date(item.end).getTime() : "";
                    const path = item.hasOwnProperty("path") ? item.path : "";
                    const summary = item.hasOwnProperty("summary") ? parseInt(item.summary) : 0;

                    const tr = document.createElement('tr');
                    tr.className = 'row';
                    tr.setAttribute('row', index);
                    tr.id = item.id;
                    tr.setAttribute('xid', xid);
                    tr.setAttribute('status', status);
                    tr.setAttribute('level', level);
                    tr.setAttribute('summary', summary);
                    tr.setAttribute('start', start);
                    tr.setAttribute('end', end);
                    tr.setAttribute('path', path);

                    const tdOp = document.createElement('td');
                    tdOp.className = 'op';
                    tr.appendChild(tdOp);

                    this.options.item.fields.forEach((fld, colindex) => {
                        let val = (fld.id in item) ? item[fld.id] : "";
                        let valstr = val;

                        switch (fld.id) {
                            case "name":
                                if (this.options.type === "task") valstr = item.path + " " + val;
                                break;
                            case "assignee":
                                if (val)
                                    valstr = this.assignees_map[val];
                                break;
                            case "type":
                                if (val)
                                    valstr = this.series_map[val] ? this.series_map[val].title : val;
                                break;
                            case "progress":
                                valstr = val + "%";
                                break;
                            case "milestone":
                                if (val === 1)
                                    valstr = "√";
                                else
                                    valstr = "";
                                break;
                            case "start":
                            case "end":
                                if (val) {
                                    valstr = this._getDateString(val);
                                    val = val.getTime();
                                }
                                break;

                            default:
                                const dtid = ("dtid" in fld) ? parseInt(fld.dtid) : 401;
                                if (dtid > 100 && dtid < 200) {
                                    valstr = val.toLocaleString('zh-CN');
                                    val = val.getTime();
                                }
                                break;
                        }
                        const td = document.createElement('td');
                        td.setAttribute('val', val);
                        td.textContent = valstr;
                        if (colindex === 0 && item.level > 1) {
                            td.className = 'indent' + level;
                        }
                        tr.appendChild(td);
                    });
                    fragment.appendChild(tr);
                });
                list.replaceChildren(fragment);
                this._bindItemEvents();
            }

            //增加一个任务
            _addBar(id, name, irow, icol, istart) {
    
                if (this.categoriesCount<2) icol=0;

                const bars = this.tasker; 
                const bar = document.createElement('div');
                bar.dataset.id = id; 
                bar.dataset.row = irow;
                bar.dataset.col = icol;
                bar.dataset.type = this.default_type;
                bar.dataset.text = name;
                bar.dataset.start = istart;
                let iInterval = 24 * 60 * 60 * 1000;
                switch (this.currentView) {
                    case "week":
                        iInterval = iInterval * 5;
                        break;
                    case "month":
                        iInterval = iInterval * 15;
                        break;
                    case "year":
                        iInterval = iInterval * 60;
                        break;
                }
                const dend = new Date(istart + iInterval);
                bar.dataset.end = this._adjustByOffTime(dend, "end").getTime();

                bar.dataset.assignee = "";
                bar.dataset.milestone = 0;
                bar.dataset.progress = 0;
                bar.dataset.desc = "";

                //bar.dataset.text0 = "";
                //bar.dataset.type0 = bar.dataset.type;
                //bar.dataset.assignee0 = bar.dataset.assignee;
                //bar.dataset.start0 = bar.dataset.start;
                //bar.dataset.end0 = bar.dataset.end;
                //bar.dataset.progress0 = bar.dataset.progress;
                //bar.dataset.milestone0 = bar.dataset.milestone;
                //bar.dataset.desc0 = bar.dataset.desc;
                bar.dataset.status = 2;
                bar.className = `bar`;
                bar.innerHTML = "<span></span>";
                switch (this.categoriesCount) {
                    case 2:
                        {
                            bar.style.top = `${irow * this.rowHeight + 7.5}px`;
                        }
                        break;
                    default:
                        {
                            bar.style.top = `${irow * this.rowHeight + 12.5}px`;
                            bar.classList.add(`big-bar`);
                        }
                        break;
                }

                const _barMouseDownHandler = (e) => {
                    const svg = this.tasksvger;
                    svg.parentElement.querySelectorAll(".selected").forEach(el => el.classList.remove("selected"));
                    const targetBar = e.target.classList.contains("bar") ? e.target : e.target.closest(".bar");
                    this._renderBarSelected(targetBar, targetBar.offsetLeft + e.offsetX, e.button);
                    const lseries = this.series_map[targetBar.dataset.type];
                    const canDrag = (lseries) ? lseries.canDrag : false;
                    if (canDrag) this._initMove(e, targetBar);
                };
                bar.addEventListener('mousedown', _barMouseDownHandler);
                if (!this._perBarHandlers) this._perBarHandlers = [];
                this._perBarHandlers.push({ el: bar, type: 'mousedown', handler: _barMouseDownHandler });

                bars.appendChild(bar);

                return bar;
            }

            //渲染所有任务
            _renderBars() {
                const fragment = document.createDocumentFragment();
                this.items.forEach((item, index) => {
                    if (this.options.type === "event") {
                        item.data.forEach(task => {
                            fragment.appendChild(this._buildBar(task, index));
                        });
                    }
                    else {
                        if (item.hasOwnProperty("start") && item.start && item.hasOwnProperty("end") && item.end) {
                            fragment.appendChild(this._buildBar(item, index));
                        }
                    }
                });
                this.tasker.appendChild(fragment);
            }

            //创建任务条
            _buildBar(task, index) {
                const startDiff = ganChart.Utils.getPositionFromDate(task.start, this.startDate);
                const duration = ganChart.Utils.dateDiffInDays(task.start, task.end); //+ 1
                const width = ganChart.Utils.getWidthFromDays(duration, this.currentView, this.pixelsPerDay);
                const series = this._getSeries(task.type);

                const bar = document.createElement('div');
                bar.dataset.id = task.id;
                if ("pid" in task) bar.dataset.pid = task.pid;

                bar.dataset.row = index;
                bar.dataset.col = task.col;

                bar.dataset.text = task.text;  //task.name
                bar.dataset.assignee = "assignee" in task ? task.assignee : "";
                bar.dataset.type = task.type;

                bar.dataset.start = task.start.getTime();
                bar.dataset.end = task.end.getTime();
                bar.dataset.progress = task.progress;
                bar.dataset.milestone = "milestone" in task ? task.milestone : 0;
                bar.dataset.desc = ("desc" in task) ? task.desc : "";
                //bar.dataset.text0 = task.text;
                //bar.dataset.type0 = bar.dataset.type;
                //bar.dataset.assignee0 = bar.dataset.assignee;
                //bar.dataset.start0 = bar.dataset.start;
                //bar.dataset.end0 = bar.dataset.end;
                //bar.dataset.progress0 = bar.dataset.progress;
                //bar.dataset.milestone0=bar.dataset.milestone;
                //bar.dataset.desc0 = bar.dataset.desc;
                bar.dataset.status = ("status" in task) ? task.status : 0;
                bar.className = `bar`;
                if (bar.dataset.milestone === "1") {
                    bar.className = `bar diamond`;
                }
                else {
                    bar.innerHTML = "<span></span>";
                }

                const _barMouseDownHandler2 = (e) => {
                    const svg = this.tasksvger;
                    svg.parentElement.querySelectorAll(".selected").forEach(el => el.classList.remove("selected"));
                    const targetBar = e.target.classList.contains("bar") ? e.target : e.target.closest(".bar");
                    this._renderBarSelected(targetBar, targetBar.offsetLeft + e.offsetX, e.button);
                    const lseries = this.series_map[targetBar.dataset.type];
                    const lcanDrag = (lseries) ? lseries.canDrag : false;
                    if (lcanDrag) this._initMove(e, targetBar);
                };
                bar.addEventListener('mousedown', _barMouseDownHandler2);
                if (!this._perBarHandlers) this._perBarHandlers = [];
                this._perBarHandlers.push({ el: bar, type: 'mousedown', handler: _barMouseDownHandler2 });
                this._renderBar(bar);
                return bar;
            }

            //渲染任务连接
            _renderLinks() {
                const bars = this.tasker;
                const svg = this.tasksvger;
                this.items.forEach(item => {
                    const sourceId = item.id;
                    if (item.data && item.data.length > 0) {
                        const sourceBar = bars.querySelector(".bar[data-id='" + sourceId + "']");
                        if (sourceBar) {
                            item.data.forEach(targetItem => {
                                const targetId = targetItem.taskId;
                                const targetBar = bars.querySelector(".bar[data-id='" + targetId + "']");
                                if (targetBar) {
                                    this._drawLink(svg, sourceBar, targetBar, targetItem.type);
                                    this._drawLinkLabel(svg, sourceBar, targetBar, targetItem.type);
                                }
                            });
                        }
                    }
                });
            }

            //画参照线：refBar:   参考任务，refType:  参考类型，FS,FF,SS,SF. S-Start,F-Finish
            _drawLink(svg, bar, refbar, reftype) {
                const type = refbar.dataset.type;
                //连接线使用参照任务的颜色
                const pos = this._getLinkPoints(bar, refbar, reftype);
                const path = document.createElementNS(SVG_NS, "path");
                path.classList.add("reflink");
                path.setAttribute('d', pos.d);
                path.setAttribute('srcid', bar.dataset.id);
                path.setAttribute('refid', refbar.dataset.id);
                path.setAttribute('type', reftype);
                path.setAttribute('stroke', this.options.colors.RefLine); // "#A8A8A8");
                path.setAttribute("stroke-width", 0.5);
                path.setAttribute("stroke-dasharray", "1 1");
                path.setAttribute("fill", "none");
                svg.appendChild(path);
            }

            //返回连接线路径点
            _getLinkPoints(bar, refbar, reftype) {

                let x1, y1, x2, y2;
                let d = "";
                let lab_x = 0, lab_y = 0;

                switch (reftype) {
                    case "FF":
                        {
                            x1 = refbar.offsetLeft + refbar.offsetWidth;   //收右边
                            if (refbar.classList.contains("diamond")) {
                                x1 = refbar.offsetLeft + refbar.offsetWidth * 0.5;
                            }
                            //这是source
                            x2 = bar.offsetLeft + bar.offsetWidth;      //最左边
                            if (bar.classList.contains("diamond")) {
                                x2 = bar.offsetLeft + bar.offsetWidth * 0.5;
                            }
                            y1 = refbar.offsetTop;
                            y2 = bar.offsetTop; // + 7;  //中间
                            if (y1 < y2) {
                                y1 = refbar.offsetTop + refbar.offsetHeight; // - 3; //收下沿，假定bar在下面
                                if (x2 - x1 > 15) {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3 - 3} L ${x1 + 3} ${y2 - 8 - 3} L ${x2 - 3} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                    lab_x = x2 - 3;
                                    lab_y = y2 - 10;
                                }
                                else if (x2 - x1 < -15) {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3 - 3} L ${x1 - 3} ${y2 - 8 - 3} L ${x2 + 3} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                    lab_x = x2 + 3;
                                    lab_y = y2 - 10;
                                }
                                else {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                    lab_x = x2 - 3;
                                    lab_y = y2 - 10;
                                }
                            }
                            else {
                                y2 = bar.offsetTop + bar.offsetHeight;
                                if (x2 - x1 > 15) {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3 + 3} L ${x1 + 3} ${y2 + 8 + 3} L ${x2 - 3} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                    lab_x = x2 - 3;
                                    lab_y = y2 + 10;
                                }
                                else if (x2 - x1 < -15) {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3 + 3} L ${x1 - 3} ${y2 + 8 + 3} L ${x2 + 3} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                    lab_x = x2 - 3;
                                    lab_y = y2 + 10;
                                }
                                else {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                    lab_x = x2 - 3;
                                    lab_y = y2 + 10;
                                }
                            }
                        }
                        break;

                    case "SF":
                        {
                            x1 = refbar.offsetLeft;   //收右边
                            if (refbar.classList.contains("diamond")) {
                                x1 = refbar.offsetLeft + refbar.offsetWidth * 0.5;
                            }
                            //这是source
                            x2 = bar.offsetLeft + bar.offsetWidth;      //最左边
                            if (bar.classList.contains("diamond")) {
                                x2 = bar.offsetLeft + bar.offsetWidth * 0.5;
                            }
                            y1 = refbar.offsetTop;
                            y2 = bar.offsetTop;
                            if (y1 < y2) {
                                y1 = refbar.offsetTop + refbar.offsetHeight;
                                if (x2 - x1 > 15) {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3 - 3}  L ${x1 + 3} ${y2 - 8 - 3} L ${x2 - 3} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                    lab_x = x2 + 3;
                                    lab_y = y2 - 10;
                                }
                                else if (x2 - x1 < -15) {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3 - 3}  L ${x1 - 3} ${y2 - 8 - 3} L ${x2 + 3} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                    lab_x = x2 + 3;
                                    lab_y = y2 - 10;
                                }
                                else {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                    lab_x = x2 + 3;
                                    lab_y = y2 - 10;
                                }
                            }
                            else {
                                y2 = bar.offsetTop + bar.offsetHeight;
                                if (x2 - x1 > 15) {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3 + 3}  L ${x1 + 3} ${y2 + 8 + 3} L ${x2 - 3} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                    lab_x = x2 + 3;
                                    lab_y = y2 + 10;
                                }
                                else if (x2 - x1 < -15) {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3 + 3}  L ${x1 - 3} ${y2 + 8 + 3} L ${x2 + 3} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                    lab_x = x2 + 3;
                                    lab_y = y2 + 10;
                                }
                                else {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                    lab_x = x2 + 3;
                                    lab_y = y2 + 10;
                                }
                            }
                        }
                        break;

                    case "SS":
                        {
                            //左下角出发
                            x1 = refbar.offsetLeft;   //
                            if (refbar.classList.contains("diamond")) {
                                x1 = refbar.offsetLeft + refbar.offsetWidth * 0.5;
                            }
                            //左上角结束
                            x2 = bar.offsetLeft;      //最左边
                            if (bar.classList.contains("diamond")) {
                                x2 = bar.offsetLeft + bar.offsetWidth * 0.5;
                            }
                            y1 = refbar.offsetTop;
                            y2 = bar.offsetTop;
                            if (y1 < y2) {
                                y1 = refbar.offsetTop + refbar.offsetHeight; // - 3; //收下沿，假定bar在下面
                                if (x2 - x1 > 15) {  //参照在前
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 3 + 6} L ${x1 + 3} ${y2 + 6} L ${x2 - 5} ${y2 + 6}`;
                                    lab_x = x1 + 3;
                                    lab_y = y2 - 6 - 2;
                                }
                                else if (x2 - x1 < -15) {  //参照在后
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3 - 3} L ${x1 - 3} ${y2 - 8 - 3} L ${x2 + 3} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                    lab_x = x1 - 3;
                                    lab_y = y2 - 10;
                                }
                                else {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                    lab_x = x1 + 3;
                                    lab_y = y2 - 2;
                                }
                            }
                            else {
                                y2 = bar.offsetTop + bar.offsetHeight;
                                if (x2 - x1 > 15) {  //参照在前
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 3 - 6} L ${x1 + 3} ${y2 - 6} L ${x2 - 5} ${y2 - 6}`;
                                    lab_x = x1 + 3;
                                    lab_y = y2 + 6 + 2;
                                }
                                else if (x2 - x1 < -15) {  //参照在后
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3 + 3} L ${x1 - 3} ${y2 + 8 + 3} L ${x2 + 3} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                    lab_x = x1 + 3;
                                    lab_y = y2 + 10;
                                }
                                else {
                                    d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                    lab_x = x1 + 3;
                                    lab_y = y2 + 2;
                                }
                            }
                        }
                        break;

                    case "FS":
                    default:
                        {
                            x1 = refbar.offsetLeft + refbar.offsetWidth;   //收右边
                            if (refbar.classList.contains("diamond")) {
                                x1 = refbar.offsetLeft + refbar.offsetWidth * 0.5;
                            }
                            x2 = bar.offsetLeft;      //最左边
                            //这是source
                            const isMilestone = bar.classList.contains("diamond");
                            y1 = refbar.offsetTop; // - 3; //收下沿，假定bar在下面
                            y2 = bar.offsetTop; // + 7;  //中间
                            if (y1 < y2) {
                                y1 = refbar.offsetTop + refbar.offsetHeight; // - 3; //收下沿，假定bar在下面
                                if (isMilestone) {
                                    const delta_w = bar.offsetWidth * 0.5 * 1.414;
                                    const delta_h = bar.offsetHeight * 0.5 * 1.414;
                                    //中心点，便于处理
                                    x2 = bar.offsetLeft + delta_w - 3;
                                    y2 = bar.offsetTop + delta_h - 3 - 1;

                                    if (x2 - x1 > 15) {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 - 3} L ${x1 + 3} ${y2} L ${x2 - delta_w - 5} ${y2}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 - 6 - 2;
                                    }
                                    else if (x2 - x1 < -15) {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 - delta_h - 8 - 3 - 3} L ${x1 - 3} ${y2 - delta_h - 8 - 3} L ${x2 + 3} ${y2 - delta_h - 8 - 3} L ${x2} ${y2 - delta_h - 8} L ${x2} ${y2 - delta_h - 5}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 - 8 - 2;
                                    }
                                    else {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 - delta_h - 8 - 3} L ${x2} ${y2 - delta_h - 8} L ${x2} ${y2 - delta_h - 5}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 - 8 - 2;
                                    }
                                }
                                else {
                                    if (x2 - x1 > 15) {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 - 3 + 6} L ${x1 + 3} ${y2 + 6} L ${x2 - 5} ${y2 + 6}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 - 6 - 2;
                                    }
                                    else if (x2 - x1 < -15) {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3 - 3} L ${x1 - 3} ${y2 - 8 - 3} L ${x2 + 3} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 - 8 - 2;
                                    }
                                    else {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 - 8 - 3} L ${x2} ${y2 - 8} L ${x2} ${y2 - 5}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 - 8 - 2;
                                    }
                                }
                            }
                            else {
                                //源在下
                                y2 = bar.offsetTop + bar.offsetHeight;
                                if (isMilestone) {
                                    const delta_w = bar.offsetWidth * 0.5 * 1.414;
                                    const delta_h = bar.offsetHeight * 0.5 * 1.414;
                                    //中心点，便于处理
                                    x2 = bar.offsetLeft + delta_w - 3;
                                    y2 = bar.offsetTop + delta_h - 3 + 1;

                                    if (x2 - x1 > 15) {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 + 3} L ${x1 + 3} ${y2} L ${x2 - delta_w - 5} ${y2}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 + 6 + 2;
                                    }
                                    else if (x2 - x1 < -15) {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 + delta_h + 8 + 3 + 3} L ${x1 - 3} ${y2 + delta_h + 8 + 3} L ${x2 + 3} ${y2 + delta_h + 8 + 3} L ${x2} ${y2 + delta_h + 8} L ${x2} ${y2 + delta_h + 5}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 + 8 + 2;
                                    }
                                    else {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 + delta_h + 8 + 3} L ${x2} ${y2 + delta_h + 8} L ${x2} ${y2 + delta_h + 5}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 + 8 + 2;
                                    }
                                }
                                else {
                                    if (x2 - x1 > 15) {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 + 3 - 6} L ${x1 + 3} ${y2 - 6} L ${x2 - 5} ${y2 - 6}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 + 6 + 2;
                                    }
                                    else if (x2 - x1 < -15) {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3 + 3} L ${x1 - 3} ${y2 + 8 + 3} L ${x2 + 3} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 + 8 + 2;
                                    }
                                    else {
                                        d = `M ${x1} ${y1} L ${x1} ${y2 + 8 + 3} L ${x2} ${y2 + 8} L ${x2} ${y2 + 5}`;
                                        lab_x = x1 + 3;
                                        lab_y = y2 + 8 + 2;
                                    }
                                }
                            }
                        }
                        break;
                }
                return { d: d, lab_x: lab_x, lab_y: lab_y };
            }
            //更新连接线
            _refreshLinks(svg, bar) {
                //bar作为发起方point(x2,y2)
                const id = bar.dataset.id;
                svg.querySelectorAll("path[srcid='" + id + "']").forEach(link => {
                    const refid = link.getAttribute("refid");
                    const reftype = link.getAttribute("type");
                    const refbar = this.tasker.querySelector(".bar[data-id='" + refid + "']");
                    if (refbar) {
                        const pos = this._getLinkPoints(bar, refbar, reftype);
                        link.setAttribute('d', pos.d);
                        this._drawLinkLabel(this.tasksvger, bar, refbar, reftype);
                    }
                });
                //bar作为接收方point(x1,y1)
                svg.querySelectorAll("path[refid='" + id + "']").forEach(link => {
                    const srcid = link.getAttribute("srcid");
                    const reftype = link.getAttribute("type");
                    const srcbar = this.tasker.querySelector(".bar[data-id='" + srcid + "']");
                    if (srcbar) {
                        const pos = this._getLinkPoints(srcbar, bar, reftype);
                        link.setAttribute('d', pos.d);
                        this._drawLinkLabel(this.tasksvger, srcbar, bar, reftype);
                    }
                });
            }
            //画连接线标签
            _drawLinkLabel(svger, bar, refbar, reftype) {
                if (!this.options.task.showLag) return;
                const lab_pos = this._getLinkLabelLeft(bar, refbar, reftype);
                const foid = reftype + bar.dataset.id + "T" + refbar.dataset.id;
                const olabel = this.tasksvger.querySelector("#" + foid);
                if (olabel) olabel.remove();

                const delta_days = this._getDeltaDays(bar, refbar, reftype);
                if (delta_days) {
                    const linklabel = this._drawFOLabel(svger, lab_pos, 90, null, "∆:" + delta_days, "link-label", foid);
                    linklabel.setAttribute("srcid", bar.dataset.id);
                    linklabel.setAttribute("refid", refbar.dataset.id);
                    linklabel.setAttribute("type", reftype);
                }
            }
            //返回连接线标签位置
            _getLinkLabelLeft(bar, refbar, reftype) {
                let x = 0, y = 0;
                switch (reftype) {
                    case "FF":
                        if (bar.offsetLeft + bar.offsetWidth > refbar.offsetLeft + refbar.offsetWidth) {
                            x = bar.offsetLeft + bar.offsetWidth - 85;
                            if (bar.offsetTop > refbar.offsetTop)
                                y = bar.offsetTop - 12 - 8 - 5;
                            else
                                y = bar.offsetTop + bar.offsetHeight + 8 + 2;
                        }
                        else {
                            x = bar.offsetLeft + bar.offsetWidth - 10;
                            if (bar.offsetTop > refbar.offsetTop)
                                y = bar.offsetTop - 12 - 8 - 5;
                            else
                                y = bar.offsetTop + bar.offsetHeight + 8;
                        }
                        break;
                    case "SF":
                        if (bar.offsetLeft + bar.offsetWidth > refbar.offsetLeft) {
                            x = bar.offsetLeft + bar.offsetWidth - 85
                            if (bar.offsetTop > refbar.offsetTop)
                                y = bar.offsetTop - 12 - 8 - 5;
                            else
                                y = bar.offsetTop + bar.offsetHeight + 8;
                        }
                        else {
                            x = bar.offsetLeft + bar.offsetWidth
                            if (bar.offsetTop > refbar.offsetTop)
                                y = bar.offsetTop - 12 - 8 - 5 - 1;
                            else
                                y = bar.offsetTop + bar.offsetHeight + 8;
                        }
                        break;
                    case "SS":
                        if (bar.offsetLeft > refbar.offsetLeft) {
                            x = bar.offsetLeft - 85
                            if (bar.offsetTop > refbar.offsetTop)
                                y = bar.offsetTop + bar.offsetHeight * 0.5 - 12 - 5;
                            else
                                y = bar.offsetTop + bar.offsetHeight * 0.5 + 1;
                        }
                        else {
                            x = bar.offsetLeft + 0
                            if (bar.offsetTop > refbar.offsetTop)
                                y = bar.offsetTop - 12 - 8 - 6;
                            else
                                y = bar.offsetTop + bar.offsetHeight - 3;
                        }
                        break;
                    case "FS":
                    default:
                        if (bar.classList.contains("diamond")) {
                            if (bar.offsetLeft > refbar.offsetLeft + refbar.offsetWidth - 15) {
                                x = bar.offsetLeft - 85 - 5;
                                y = bar.offsetTop + bar.offsetHeight * 0.5 - 12 - 5;
                            }
                            else {
                                x = bar.offsetLeft + 5;
                                y = bar.offsetTop - 12 + 0 - 5;
                            }
                        }
                        else {
                            if (bar.offsetLeft > refbar.offsetLeft + refbar.offsetWidth) {
                                x = bar.offsetLeft - 85;
                                if (bar.offsetTop > refbar.offsetTop)
                                    y = bar.offsetTop + bar.offsetHeight * 0.5 - 12 - 5;
                                else
                                    y = bar.offsetTop + bar.offsetHeight - 12 + 5;
                            }
                            else {
                                x = bar.offsetLeft - 0;
                                if (bar.offsetTop > refbar.offsetTop)
                                    y = bar.offsetTop - 12 - 8 - 5;
                                else
                                    y = bar.offsetTop + bar.offsetHeight - 4;
                            }
                        }
                        break;
                }
                return { x: x, y: y };
            }

            //返回连接线两个任务时间差
            _getDeltaDays(bar, refbar, reftype) {
                let delta;
                switch (reftype) {
                    case "FF":
                        delta = parseInt(bar.dataset.end) - parseInt(refbar.dataset.end);
                        break;
                    case "SF":
                        delta = parseInt(bar.dataset.end) - parseInt(refbar.dataset.start);
                        break;
                    case "SS":
                        delta = parseInt(bar.dataset.start) - parseInt(refbar.dataset.start);
                        break;
                    case "FS":
                    default:
                        delta = parseInt(bar.dataset.start) - parseInt(refbar.dataset.end);
                        break;
                }
                if (delta === 0)
                    return "";
                else
                    return ganChart.Utils.getTickDifference(delta);
            }

            _getSeries(type) {
                return this.series_map[type];
            }

            //显示任务条
            _renderBar(bar) {
                const type = bar.dataset.type;

                const istart = parseInt(bar.dataset.start);
                const iend = parseInt(bar.dataset.end);
                const startDiff = ganChart.Utils.getPositionFromDate(istart, this.startDate);
                const duration = ganChart.Utils.dateDiffInDays(istart, iend); //+ 1
                const series = this.series_map[type];

                const width = ganChart.Utils.getWidthFromDays(duration, this.currentView, this.pixelsPerDay);
                if (width > 15) {
                    bar.style.left = `${startDiff * this.pixelsPerDay}px`;
                    bar.style.width = `${width}px`;
                }
                else if (width > 0) {  //时间线与边界不重合
                    bar.style.left = `${startDiff * this.pixelsPerDay + width / 2 - 10 / 2}px`;
                    bar.style.width = `${15}px`;
                }
                else {
                    bar.style.left = `${startDiff * this.pixelsPerDay + width / 2 - 10 / 2}px`;
                    bar.style.width = `${15}px`;
                }

                if (bar.dataset.milestone === "1") {
                    bar.classList.add("diamond");
                    bar.innerHTML = "";
                }
                else {
                    bar.classList.remove("diamond");
                }

                const icol = parseInt(bar.dataset.col);
                const irow = parseInt(bar.dataset.row);
                switch (this.categoriesCount) {
                    case 2:
                        {
                            if (icol === 0)
                                bar.style.top = `${irow * this.rowHeight + 7.5}px`;
                            else
                                bar.style.top = `${irow * this.rowHeight + 22.5}px`;
                        }
                        break;
                    default:
                        {
                            bar.style.top = `${irow * this.rowHeight + 12.5}px`;
                            bar.classList.add(`big-bar`);
                        }
                        break;
                }

                this._setBarTitle(bar);

                //处理改变大小
                if (series) {
                    bar.style.backgroundColor = series.bgColor;
                    bar.style.color = series.color;

                    let canDragStart = false;
                    let canDragEnd = false;
                    if (!bar.classList.contains("diamond")) {
                        canDragStart = series.canDragStart;
                        canDragEnd = series.canDragEnd;
                    }

                    // 调整手柄
                    if (canDragStart && !bar.querySelector(".resize-start")) {
                        const resizeStart = document.createElement('div');
                        resizeStart.className = 'resize-start';
                        const _resizeStartHandler = (e) => { this._initResize(e, 'start'); };
                        resizeStart.addEventListener('mousedown', _resizeStartHandler);
                        if (!this._dynamicHandlers) this._dynamicHandlers = [];
                        this._dynamicHandlers.push({ el: resizeStart, type: 'mousedown', handler: _resizeStartHandler });
                        bar.appendChild(resizeStart);
                    }
                    if (canDragEnd && !bar.querySelector(".resize-end")) {
                        const resizeEnd = document.createElement('div');
                        resizeEnd.className = 'resize-end';
                        const _resizeEndHandler = (e) => { this._initResize(e, 'end'); };
                        resizeEnd.addEventListener('mousedown', _resizeEndHandler);
                        if (!this._dynamicHandlers) this._dynamicHandlers = [];
                        this._dynamicHandlers.push({ el: resizeEnd, type: 'mousedown', handler: _resizeEndHandler });
                        bar.appendChild(resizeEnd);
                    }

                    // 进度条
                    const ipercent = parseInt(bar.dataset.progress);
                    if (this.options.task.showProgress && !bar.classList.contains("diamond") && !bar.querySelector(".bar-progress")) {
                        const progress = document.createElement('div');
                        progress.classList.add("bar-progress");
                        progress.style.width = `${ipercent}%`;
                        bar.appendChild(progress);
                    }
                    const progress = bar.querySelector(".bar-progress");
                    if (progress && this.options.task.showProgress) {
                        progress.style.width = ipercent + "%";
                    }
                }
            }

            //当点击任务条选择该任务，显示事件刻度线和事件标签
            _renderBarSelected(bar, tipleft, button) {
                const text = bar.dataset.text;
                const istart = parseInt(bar.dataset.start);
                const iend = parseInt(bar.dataset.end);
                const start = new Date(istart);
                const end = new Date(iend);

                const popmenus = this._gan_popmenus;
                if (popmenus) popmenus.style.display = "none";

                const barselected = bar.parentElement.querySelector(".selected");
                if (barselected) barselected.classList.remove("selected");
                bar.classList.add("selected");

                const duration = ganChart.Utils.dateDiffInDays(istart, iend);
                //任务区画选择任务的日期标识线
                const svg = this.tasksvger; 
                let line = svg.querySelector(".start-selected");
                if (line) line.remove();
                line = svg.querySelector(".end-selected");
                if (line) line.remove();

                const xstart = ganChart.Utils.getPositionFromDate(start, this.startDate) * this.pixelsPerDay;
                const xwidth = ganChart.Utils.getWidthFromDays(duration, this.currentView, this.pixelsPerDay);

                this._drawLine(svg, xstart, 0, xstart, bar.offsetTop + 3, 1, "#3498db", "start-selected", "1 1");
                this._drawLine(svg, xstart + xwidth, 0, xstart + xwidth, bar.offsetTop + 3, 1, "#3498db", "end-selected", "1 1");

                if (this.options.task.showTip) {
                    const tasktip = this.container.querySelector(".tip");
                    if (tasktip) {
                        if (button == 0 && tipleft !== 0) {
                            let tasktext = text
                                + "\n" + this.locale.tip_start + "：" + ganChart.Utils.formatFullDate(start)
                                + "\n" + this.locale.tip_end + "：" + ganChart.Utils.formatFullDate(end)
                                + "\n" + this.locale.tip_duration + "：" + ganChart.Utils.getTimeDifference(start, end)
                                + "\n" + this.locale.tip_progress + "：" + bar.dataset.progress + "%"
                                + "\n" + this.locale.tip_desc + "：" + bar.dataset.desc;
                            tasktip.textContent = tasktext;
                            tasktip.style.left = `${tipleft}px`;
                            tasktip.style.top = `${bar.offsetTop + 24}px`;
                            tasktip.style.display = "block";
                        }
                        else {
                            tasktip.style.display = "none";
                        }
                    }
                }

                //日期区显示当前任务的时间
                const hsvg = this.container.querySelector(".time-svger");
                if (!hsvg) return;

                const startlabel = hsvg.querySelector(".tip-start");
                if (startlabel) startlabel.remove();
                const endlabel = hsvg.querySelector(".tip-end");
                if (endlabel) endlabel.remove();

                const headstart = ganChart.Utils.formatDisplay(start)
                    + " " + this.locale.weekdays[start.getDay()]
                    + " " + ganChart.Utils.formatTimeHHmm(start);
                let headend = ganChart.Utils.formatTimeHHmm(end)
                    + " " + ganChart.Utils.formatDisplay(end)
                    + " " + this.locale.weekdays[end.getDay()]
                    + ") ∆=" + ganChart.Utils.getTimeDifference(start, end);
                //diamond只显示end
                if (xwidth > 0) {
                    const xleft = (bar.offsetLeft > 90) ? bar.offsetLeft - 90 : 3;
                    this._drawFOLabel(hsvg, { x: xleft, y: 21 }, 90, null, headstart, "tip-start");
                }
                this._drawFOLabel(hsvg, { x: bar.offsetLeft + bar.offsetWidth, y: 21 }, 150, null, headend, "tip-end");
            }

            //任务条上显示任务标题
            _setBarTitle(bar) {
                let bartitle = "";
                const span = bar.querySelector("span");
                if (bar.classList.contains("diamond")) {
                    if (span) span.remove();
                    return;
                }
                if (this.options.task.showName) bartitle = bar.dataset.text;
                if (this.options.task.showAssignee) {
                    const assignee = bar.dataset.assignee;
                    if (assignee) {
                        const assignee_title = this.assignees_map[bar.dataset.assignee] || bar.dataset.assignee;

                        if (bartitle)
                            bartitle = bartitle + "(" + assignee_title + ")";
                        else
                            bartitle = assignee_title;
                    }
                }
                if (this.options.task.showType) {
                    const series = this.series_map[bar.dataset.type];
                    const type_title = series ? series.title : bar.dataset.type;

                    if (bartitle)
                        bartitle = bartitle + "(" + type_title + ")";
                    else
                        bartitle = type_title;
                }
                if (!span) {
                    bar.appendChild(document.createElement('span'));
                }
                bar.querySelector("span").textContent = bartitle;
            }

            //渲染时间刻度
            _renderTimeHeader() {
                const header = this.container.querySelector('#timeHeader');
                header.innerHTML = '';
                let current = new Date(this.startDate);

                //画刻度线
                const svg = document.createElementNS(SVG_NS, "svg");
                svg.classList.add("time-svger");

                const vbwidth = this.viewSpan * this.pixelsPerDay;
                svg.setAttribute("width", vbwidth);
                svg.setAttribute("height", header.offsetHeight);
                svg.style.position = "absolute";

                const zoomview = parseInt(this.zoomView);

                //render缓存
                const fragment = document.createDocumentFragment();

                switch (this.currentView) {
                    case "year": //此时，startDate应该从当月1日开始，从而显示完整一个月
                        {
                            let days = 0;
                            for (let i = 0; i < this.viewSpan; i++) {

                                //let cell, month, mday, wday;
                                const month = current.getMonth();
                                const mday = current.getDate();
                                //const wday = current.getDay();

                                const month_days = ganChart.Utils.getMonthDays(current);
                                if (month === 0 && mday === 1) {
                                    const cell = document.createElement('div');
                                    cell.className = `year`;
                                    cell.setAttribute("col", i);
                                    cell.textContent = `${current.getFullYear()}${this.locale.date_year}`;

                                    days = 365;
                                    cell.style.width = this.pixelsPerDay * days + "px";
                                    cell.style.maxWidth = this.pixelsPerDay * days + "px";
                                    cell.style.minWidth = this.pixelsPerDay * days + "px";
                                    //header.appendChild(cell);
                                    fragment.appendChild(cell);
                                }

                                if (mday === month_days) {
                                    if (zoomview === -1) {
                                        if ((month + 1) % 3 === 0) {
                                            this._drawLabel(svg, i * this.pixelsPerDay - 5, 32, (month + 1), "#666", "middle");
                                            this._drawLine(svg, (i + 1) * this.pixelsPerDay, 20, (i + 1) * this.pixelsPerDay, 40, 1, "#c0c0c0");
                                        }
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 5, (i) * this.pixelsPerDay, 40, 1, "#888");
                                    }
                                    else if (zoomview === 0) {
                                        this._drawLabel(svg, i * this.pixelsPerDay - this.pixelsPerDay * 15, 32, (month + 1), "#666", "middle");
                                        this._drawLine(svg, (i + 1) * this.pixelsPerDay, 20, (i + 1) * this.pixelsPerDay, 40, 1, "#c0c0c0");
                                    }
                                    else {
                                        this._drawLabel(svg, i * this.pixelsPerDay - this.pixelsPerDay * 15, 32, (month + 1) + `${this.locale.date_month}`, "#666", "middle");
                                        this._drawLine(svg, (i + 1) * this.pixelsPerDay, 20, (i + 1) * this.pixelsPerDay, 40, 1, "#c0c0c0");
                                    }
                                }
                                if (this.zoomView === 2) {

                                }
                                else {
                                    if (mday % 15 === 0 && zoomview >= 0) {
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 5, (i) * this.pixelsPerDay, 40, 1, "#666");
                                    }
                                    if (mday % 5 === 0 && zoomview > 0) {
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 2, (i) * this.pixelsPerDay, 40, 1, "#888");
                                    }
                                }
                                current = ganChart.Utils.addDays(current, 1);
                            }

                            header.appendChild(svg);
                        }
                        break;

                    case "month": //此时，startDate应该从当月1日开始，从而显示完整一个月
                        {
                            let days = 0;
                            for (let i = 0; i < this.viewSpan; i++) {

                                //let cell, month, day;
                                const month = current.getMonth();
                                const day = current.getDate();
                                if (day === 1) {
                                    const cell = document.createElement('div');
                                    cell.className = `month`;
                                    cell.setAttribute("col", i);
                                    cell.textContent = `${current.getFullYear()}${this.locale.date_year}${month + 1}${this.locale.date_month}`;

                                    days = ganChart.Utils.getMonthDays(current);
                                    cell.style.width = this.pixelsPerDay * days + "px";
                                    cell.style.maxWidth = this.pixelsPerDay * days + "px";
                                    cell.style.minWidth = this.pixelsPerDay * days + "px";
                                    fragment.appendChild(cell);
                                }

                                if (zoomview === 2) {
                                    this._drawLabel(svg, i * this.pixelsPerDay + 3, 32, day, "#666", "start");
                                    if (i === 0) {
                                        this._drawLine(svg, 0, 40 - 2, vbwidth, 40 - 2, 3, "#c0c0c0", null, "1 " + (this.pixelsPerDay * 0.5 - 1));
                                        this._drawLine(svg, 0, 40 - 3, vbwidth, 40 - 3, 6, "#606060", null, "1 " + (this.pixelsPerDay - 1));
                                    }
                                }
                                else if (zoomview === 1) {
                                    if (day === 1) {
                                        this._drawLabel(svg, i * this.pixelsPerDay + 3, 32, day, "#666", "start");
                                    }
                                    else if (day == days) {
                                        this._drawLabel(svg, i * this.pixelsPerDay - 2, 32, day, "#666", "start");
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 5, (i) * this.pixelsPerDay, 40, 1, "#000");
                                    }
                                    else if (day % 2 === 0 && day < days - 1) {
                                        this._drawLabel(svg, i * this.pixelsPerDay + 3, 32, day, "#666", "start");
                                    }
                                    if (i === 0) {
                                        this._drawLine(svg, 0, 40 - 2, vbwidth, 40 - 2, 3, "#c0c0c0", null, "1 " + (this.pixelsPerDay * 0.5 - 1));
                                        this._drawLine(svg, 0, 40 - 3, vbwidth, 40 - 3, 6, "#606060", null, "1 " + (this.pixelsPerDay - 1));
                                    }
                                }
                                else {
                                    if (day === 1) {
                                        this._drawLabel(svg, i * this.pixelsPerDay, 32, day, "#666", "start");
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 5, (i) * this.pixelsPerDay, 40, 1, "#000");
                                    }
                                    else if (day == days) {
                                        this._drawLabel(svg, i * this.pixelsPerDay + 2, 32, day, "#666", "end");
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 5, (i) * this.pixelsPerDay, 40, 1, "#000");
                                    }
                                    else if (zoomview === 0 && day % 5 === 0 && day < 30) {
                                        this._drawLabel(svg, i * this.pixelsPerDay, 32, day, "#666", "middle");
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 5, (i) * this.pixelsPerDay, 40, 1, "#000");
                                    }
                                    else if (zoomview === -1 && day % 10 === 0 && day < 30) {
                                        this._drawLabel(svg, i * this.pixelsPerDay, 32, day, "#666", "middle");
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 5, (i) * this.pixelsPerDay, 40, 1, "#000");
                                    }
                                    else {
                                        this._drawLine(svg, (i) * this.pixelsPerDay, 40 - 2, (i) * this.pixelsPerDay, 40, 1, "#666");
                                    }
                                }

                                if (day == days) {
                                    this._drawLine(svg, (i + 1) * this.pixelsPerDay, 20, (i + 1) * this.pixelsPerDay, 40, 1, "#d0d0d0");
                                }
                                current = ganChart.Utils.addDays(current, 1);
                            }

                            header.appendChild(svg);
                        }
                        break;

                    case "week": //此时，startDate应该从当周0日开始，从而显示完整一个星期
                        {
                            let days = 0;
                            for (let i = 0; i < this.viewSpan; i++) {
                                const day = current.getDay();
                                if (day === 1) {
                                    const cell = document.createElement('div');
                                    cell.className = `week`;
                                    cell.setAttribute("col", i);
                                    const weekendate = ganChart.Utils.addDays(current, 6);
                                    const Y = this.locale.date_year, M = this.locale.date_month, D = this.locale.date_day;
                                    if (this.zoomView >= 2)
                                        cell.textContent = `${current.getFullYear()}${Y}${current.getMonth() + 1}${M}${current.getDate()}${D}-${weekendate.getMonth() + 1}${M}${weekendate.getDate()}${D}`;
                                    else if (this.zoomView >= 0)
                                        cell.textContent = `${current.getMonth() + 1}${M}${current.getDate()}${D}-${weekendate.getMonth() + 1}${M}${weekendate.getDate()}${D}`;
                                    else
                                        cell.textContent = `${current.getMonth() + 1}/${current.getDate()}-${weekendate.getMonth() + 1}/${weekendate.getDate()}`;

                                    days = 7; 
                                    cell.style.width = this.pixelsPerDay * days + "px";
                                    cell.style.maxWidth = this.pixelsPerDay * days + "px";
                                    cell.style.minWidth = this.pixelsPerDay * days + "px";
                                    fragment.appendChild(cell);
                                }

                                const daystr = this.locale.weekdays[current.getDay()];
                                if (zoomview >= 0) {
                                    this._drawLabel(svg, i * this.pixelsPerDay + this.pixelsPerDay * 0.5, 31, daystr, "#666", "middle");
                                }
                                else {
                                    if (day % 2 === 1 || day === 0)
                                        this._drawLabel(svg, i * this.pixelsPerDay + 1, 31, daystr, "#666", "start");
                                }
                                current = ganChart.Utils.addDays(current, 1);
                            }


                            if (zoomview >= 0) {
                                this._drawLine(svg, 0, 37, vbwidth, 37, 6, "#666", null, "1 " + (this.pixelsPerDay * 0.5 - 1));
                                this._drawLine(svg, 0, 38, vbwidth, 38, 3, "#c0c0c0", null, "1 " + (this.pixelsPerDay * 0.25 - 1));
                            }
                            else {
                                this._drawLine(svg, 0, 37, vbwidth, 37, 6, "#666", null, "1 " + (this.pixelsPerDay * 0.5 - 1));
                            }
                            this._drawLine(svg, 0, 30, vbwidth, 30, 20, "#c0c0c0", null, "1 " + (this.pixelsPerDay - 1));

                            header.appendChild(svg);
                        }
                        break;

                    default: // day
                        {
                            for (let i = 0; i < this.viewSpan; i++) {
                                const cell = document.createElement('div');
                                cell.className = "day";
                                cell.setAttribute("col", i);

                                if (this.pixelsPerDay > 90) {
                                    cell.textContent = (current.getMonth() + 1) + this.locale.date_month + (current.getDate()) + this.locale.date_day;
                                }
                                else if (this.pixelsPerDay > 48) {
                                    cell.textContent = (current.getMonth() + 1) + this.locale.date_month + (current.getDate()) + this.locale.date_day;
                                }
                                else {
                                    cell.textContent = ganChart.Utils.formatDisplay(current);
                                }
                                cell.style.width = this.pixelsPerDay + "px";
                                cell.style.minWidth = this.pixelsPerDay + "px";

                                const dateStr = ganChart.Utils.formatDate(current);
                                if (this.holidays.includes(dateStr)) {
                                    cell.classList.add('holiday');
                                }
                                else if (ganChart.Utils.isWeekend(dateStr)) {
                                    cell.classList.add('weekend');
                                }

                                if (zoomview >= 0) {
                                    this._drawLabel(svg, i * this.pixelsPerDay + this.pixelsPerDay / 6, 31, "4", "#666", "middle");
                                    if (zoomview >= 1)
                                        this._drawLabel(svg, i * this.pixelsPerDay + this.pixelsPerDay / 3, 31, "8", "#666", "middle");
                                    this._drawLabel(svg, i * this.pixelsPerDay + this.pixelsPerDay / 2, 31, "12", "#666", "middle");
                                    if (zoomview >= 1)
                                        this._drawLabel(svg, i * this.pixelsPerDay + this.pixelsPerDay * 2 / 3, 31, "16", "#666", "middle");
                                    this._drawLabel(svg, i * this.pixelsPerDay + this.pixelsPerDay * 5 / 6, 31, "20", "#666", "middle");
                                }
                                else {
                                    this._drawLabel(svg, i * this.pixelsPerDay + this.pixelsPerDay / 2, 31, "12", "#666", "middle");
                                }

                                current = ganChart.Utils.addDays(current, 1);
                                fragment.appendChild(cell);
                            }

                            //每2小时1个
                            const tipixels = this.pixelsPerDay / 12;

                            if (zoomview >= 1) {
                                //1小时线: Y:24+10,width:12 dashgap:this.pixelsPerDay
                                this._drawLine(svg, 0, 40 - 1, vbwidth, 40 - 1, 3, "#c0c0c0", null, "1 " + (tipixels / 2 - 1));
                                //2小时线: Y:24+10,width:12 dashgap:this.pixelsPerDay
                                this._drawLine(svg, 0, 40 - 2, vbwidth, 40 - 2, 4, "#c0c0c0", null, "1 " + (tipixels - 1));
                                //4小时线: Y:24+10,width:12 dashgap:this.pixelsPerDay
                                this._drawLine(svg, 0, 38, vbwidth, 38, 4, "#333", null, "1 " + (tipixels * 2 - 1));
                            }
                            else if (zoomview === 0) {
                                //2小时线: Y:24+10,width:12 dashgap:this.pixelsPerDay
                                this._drawLine(svg, 0, 40 - 2, vbwidth, 40 - 2, 4, "#c0c0c0", null, "1 " + (tipixels - 1));
                                //4小时线: Y:24+10,width:12 dashgap:this.pixelsPerDay
                                this._drawLine(svg, 0, 38, vbwidth, 38, 4, "#333", null, "1 " + (tipixels * 2 - 1));
                            }
                            else {
                                //4小时线: Y:24+10,width:12 dashgap:this.pixelsPerDay
                                this._drawLine(svg, 0, 38, vbwidth, 38, 4, "#c0c0c0", null, "1 " + (tipixels * 2 - 1));
                            }
                            //12小时线: Y:24+10,width:12 dashgap:this.pixelsPerDay
                            this._drawLine(svg, 0, 37, vbwidth, 37, 6, "#111", null, "1 " + (tipixels * 6 - 1));
                            //24小时线: Y:24+8,width:16 dashgap:this.pixelsPerDay
                            this._drawLine(svg, 0, 30, vbwidth, 30, 20, "#c0c0c0", null, "1 " + (this.pixelsPerDay - 1));
                            header.appendChild(svg);
                        }
                        break;
                }
                header.appendChild(fragment);
            }

            //创建连接线的头尾符
            _createDefs(svg) {
                // 这里定义两个标记符号，绑定在连接线两端
                const defs = document.createElementNS(SVG_NS, "defs");
                //连接线结束：箭头，不支持颜色随连接线变化，这里使用gray
                const marker = document.createElementNS(SVG_NS, "marker");
                marker.setAttribute("id", "endmarker");
                marker.setAttribute("markerWidth", "7");
                marker.setAttribute("markerHeight", "5");
                marker.setAttribute("refX", "0");
                marker.setAttribute("refY", "2.5");
                marker.setAttribute("orient", "auto");

                const path = document.createElementNS(SVG_NS, "path");
                path.setAttribute("d", "M0,0 L0,5 L7,2.5 z");
                path.setAttribute("stroke", "#606060");
                path.setAttribute("stroke-width", "0.5");
                path.setAttribute("fill", "#e0e0e0");
                marker.appendChild(path);
                defs.appendChild(marker);

                //连接线开始：圆圈，不支持颜色随连接线变化，这里使用gray
                const cmarker = document.createElementNS(SVG_NS, "marker");
                cmarker.setAttribute("id", "startmarker");
                cmarker.setAttribute("markerWidth", "7");
                cmarker.setAttribute("markerHeight", "7");
                cmarker.setAttribute("refX", "4");
                cmarker.setAttribute("refY", "4");
                cmarker.setAttribute("orient", "auto");

                const circle = document.createElementNS(SVG_NS, "circle");
                circle.setAttribute("cx", "4");
                circle.setAttribute("cy", "4");
                circle.setAttribute("r", "2.5");
                circle.setAttribute("stroke", "#606060");
                circle.setAttribute("stroke-width", "0.5");
                circle.setAttribute("fill", "#fff");
                cmarker.appendChild(circle);
                defs.appendChild(cmarker);
                svg.appendChild(defs);
            }

            //渲染任务区背景
            _renderBacks() {

                //提示信息框
                const tip = document.createElement('div');
                tip.classList.add("tip");
                tip.style.display = "none";
                this.tasker.appendChild(tip);

                //svg容器
                const svg = document.createElementNS(SVG_NS, "svg");
                this._createDefs(svg);

                //画布宽度
                const svgwidth = this.viewSpan * this.pixelsPerDay;
                //画布高度
                const svgheight = (this.items.length + 1) * this.rowHeight;

                svg.setAttribute("width", svgwidth);
                svg.setAttribute("height", svgheight); //？
                svg.classList.add("svger");

                //画水平间隔线区分记录row
                this._drawLine(svg, svgwidth * .5, 0, svgwidth * .5, "100%", svgwidth, this.options.colors.Alternate, null, "40 40");

                //画日线：一根横虚线
                if (this.currentView !== "year") {
                    this._drawLine(svg, 0, svgheight * 0.5, svgwidth + 1, svgheight * 0.5, svgheight, this.options.colors.DayLine, null, "1 " + (this.pixelsPerDay - 1));
                }
                let current = new Date(this.startDate);
                const zoomview = parseInt(this.zoomView);

                let bgcolor = "#f4f4f4";
                //console.log("current:", current)
                for (let i = 0; i < this.viewSpan; i++) {
                    //let cell, label, daysInUnit;
                    const dateStr = ganChart.Utils.formatDate(current);
                    let x1 = ganChart.Utils.getPositionFromDate(current, this.startDate) * this.pixelsPerDay;
                    let x2 = x1;
                    x1 += 0.5 * this.pixelsPerDay;
                    x2 += 0.5 * this.pixelsPerDay;

                    switch (this.currentView) {
                        case "year":
                            {
                                const day = current.getDate();
                                const month = current.getMonth();
                                const month_days = ganChart.Utils.getMonthDays(current);
                                if (day === month_days) {
                                    bgcolor = "#d0e8f0";
                                    if (this.zoomView >= 0) {
                                        this._drawLine(svg, (i + 1) * this.pixelsPerDay, 0, (i + 1) * this.pixelsPerDay, svgheight, 1, bgcolor);
                                    }
                                    else if ((month + 1) % 3 === 0) {
                                        this._drawLine(svg, (i + 1) * this.pixelsPerDay, 0, (i + 1) * this.pixelsPerDay, svgheight, 1, bgcolor);
                                    }
                                }

                                if (zoomview === 2) {
                                    if (this.weekendOns.includes(dateStr)) {
                                        bgcolor = this.options.colors.Weekend; // "#f0f8f8";
                                        this._drawLine(svg, x1 + 1, 0, x2 + 1, "100%", this.pixelsPerDay, bgcolor, null, "2 2", "0.75");
                                    }
                                    else if (this.workdayOffs.includes(dateStr)) {
                                        bgcolor = this.options.colors.Holiday; //"#f9e8e8";
                                        this._drawLine(svg, x1 + 1, 0, x2 + 1, "100%", this.pixelsPerDay, bgcolor, null, "2 2", "0.75");
                                    }
                                    else if (this.holidays.includes(dateStr)) {
                                        bgcolor = this.options.colors.Holiday; // "#f9e8e8";
                                        this._drawLine(svg, x1 + 1, 0, x2 + 1, "100%", this.pixelsPerDay, bgcolor, null, null, "0.75");
                                    }
                                    else if (ganChart.Utils.isWeekend(dateStr)) {
                                        bgcolor = this.options.colors.Weekend; // "#f0f8f8";
                                        this._drawLine(svg, x1 + 1, 0, x2 + 1, "100%", this.pixelsPerDay, bgcolor, null, null, "0.75");
                                    }
                                }
                                else if (day % 15 === 0 && zoomview > 0) {
                                    bgcolor = "#e0f4f4";
                                    this._drawLine(svg, (i + 1) * this.pixelsPerDay, 0, (i + 1) * this.pixelsPerDay, svgheight, 1, bgcolor);
                                }
                            }
                            break;
                        default: // day
                            {


                                if (this.weekendOns.includes(dateStr)) {
                                    bgcolor = this.options.colors.weekendOn;
                                    this._drawLine(svg, x1 + 1, 0, x2 + 1, "100%", this.pixelsPerDay - 1, bgcolor, null, "3 2", "0.75");
                                }
                                else if (this.workdayOffs.includes(dateStr)) {
                                    bgcolor = this.options.colors.workdayOff;
                                    this._drawLine(svg, x1 + 1, 0, x2 + 1, "100%", this.pixelsPerDay - 1, bgcolor, null, "3 2", "0.75");
                                }
                                else if (this.holidays.includes(dateStr)) {
                                    bgcolor = this.options.colors.Holiday;
                                    this._drawLine(svg, x1 + 1, 0, x2 + 1, "100%", this.pixelsPerDay - 1, bgcolor, null, null, "0.75");
                                }
                                else if (ganChart.Utils.isWeekend(dateStr)) {
                                    bgcolor = this.options.colors.Weekend;
                                    this._drawLine(svg, x1 + 1, 0, x2 + 1, "100%", this.pixelsPerDay - 1, bgcolor, null, null, "0.75");
                                }
                            }
                            break;
                    }
                    const today = ganChart.Utils.formatDate(new Date());
                    if (today == dateStr) {
                        const startDiff = ganChart.Utils.getPositionFromDate(new Date(), this.startDate);
                        const x11 = startDiff * this.pixelsPerDay;
                        const x21 = x11;
                        this._drawLine(svg, x11, 0, x21, "100%", 0.5, this.options.colors.Today, null, "3 1");
                    }
                    current = ganChart.Utils.addDays(current, 1);
                }

                this.tasker.appendChild(svg);
                this.tasksvger = svg;
            }

            //任务条：初始化移动任务事件
            _initMove(e, bar) {
                e.preventDefault();
                if (e.button === 2) return;
                const startX = e.clientX;
                //const startLeft = bar.offsetLeft;
                const initialStart = new Date(parseInt(bar.dataset.start));
                const initialEnd = new Date(parseInt(bar.dataset.end));
                const svg = this.tasksvger;
                const onMouseMove = (moveEvent) => {
                    const deltaX = moveEvent.clientX - startX;
                    const daysOffset = deltaX / this.pixelsPerDay;

                    const newStart = ganChart.Utils.addDays(initialStart, daysOffset);
                    const newEnd = ganChart.Utils.addDays(initialEnd, daysOffset);

                    let inewstart = this._adjustByOffTime(newStart, 'end').getTime();
                    let inewend = this._adjustByOffTime(newEnd, 'end').getTime();

                    inewstart = this._snapTimeLine(inewstart);
                    inewend = this._snapTimeLine(inewend);

                    const overlap = this._isOverlap(bar.dataset.row, bar.dataset.col, bar.dataset.id, inewstart, inewend);
                    if (!overlap) {
                        bar.dataset.start = this._roundDownTominInterval(inewstart);
                        bar.dataset.end = this._roundDownTominInterval(inewend);
                        if (bar.dataset.start !== bar.dataset.start0 || bar.dataset.end !== bar.dataset.end0) {
                            const status = parseInt(bar.dataset.status);
                            if (status === 0) bar.dataset.status = 1;
                        }
                        if (this.options.type === "task") this._updateItem(bar);
                        this._renderBar(bar);
                        this._renderBarSelected(bar, 0, 1);
                        if (this.options.type === "task") this._refreshLinks(this.tasksvger, bar);
                    }
                };

                const onMouseUp = (moveEvent) => {
                    document.removeEventListener('mousemove', onMouseMove);
                    document.removeEventListener('mouseup', onMouseUp);
                };

                document.addEventListener('mousemove', onMouseMove);
                document.addEventListener('mouseup', onMouseUp);
                if (!this._registeredDocumentHandlers) this._registeredDocumentHandlers = [];
                this._registeredDocumentHandlers.push(['mousemove', onMouseMove]);
                this._registeredDocumentHandlers.push(['mouseup', onMouseUp]);
            }

            //任务条：初始化任务改变大小事件
            _initResize(e, side) {
                e.preventDefault();
                e.stopPropagation();

                const startX = e.clientX;

                const svg = this.tasksvger;
                const bar = e.target.closest(".bar");

                const currentStart = new Date(parseInt(bar.dataset.start));
                const currentEnd = new Date(parseInt(bar.dataset.end));

                const onMouseMove = (moveEvent) => {

                    const deltaX = moveEvent.clientX - startX;
                    //根据最小间隔分钟计算最小宽度变化
                    const daysDelta = ganChart.Utils.getMinDuration(deltaX, this.pixelsPerDay, this.minMinutes);
                    if (daysDelta === 0) return;
                    if (side === 'end') {
                        const newEnd = ganChart.Utils.addDays(currentEnd, daysDelta);
                        if (newEnd > currentStart) {

                            let inewend = this._adjustByOffTime(newEnd, 'end').getTime();
                            inewend = this._snapTimeLine(inewend);

                            const overlap = this._isOverlap(bar.dataset.row, bar.dataset.col, bar.dataset.id, bar.dataset.start, inewend);
                            if (!overlap) {
                                //当end为某天的0:00时，转为前一天的24:00. start没这个问题
                                const xend = new Date(this._roundDownTominInterval(inewend));
                                if (xend.getMinutes() === 0 && xend.getHours() === 0) {
                                    bar.dataset.end = xend.getTime() - 1;
                                }
                                else {
                                    bar.dataset.end = xend.getTime();
                                }

                                if (bar.classList.contains("diamond")) bar.dataset.start = bar.dataset.end;
                                const iend0 = parseInt(bar.dataset.end0);
                                if (inewend !== iend0 && bar.dataset.status === "0") bar.dataset.status = 1;

                                if (this.options.type === "task") this._updateItem(bar);

                            }
                        }
                    }
                    else if (side === 'start') {
                        const newStart = ganChart.Utils.addDays(currentStart, daysDelta);  //如果是24：00,则改为第二天0：00开始
                        if (newStart < currentEnd) {

                            //const inewstart = newStart.getTime();
                            let inewstart = this._adjustByOffTime(newStart, 'end').getTime();
                            inewstart = this._snapTimeLine(inewstart);

                            const overlap = this._isOverlap(bar.dataset.row, bar.dataset.col, bar.dataset.id, inewstart, bar.dataset.end);

                            if (!overlap) {
                                bar.dataset.start = this._roundDownTominInterval(inewstart);
                                if (bar.classList.contains("diamond")) bar.dataset.end = bar.dataset.start;
                                const istart0 = parseInt(bar.dataset.start0);
                                if (inewstart !== istart0 && bar.dataset.status === "0") bar.dataset.status = 1;

                                if (this.options.type === "task") this._updateItem(bar);

                            }
                        }
                    }

                    //这是全部重画，效率比较低
                    this._renderBar(bar);
                    this._renderBarSelected(bar, bar.offsetLeft + moveEvent.offsetX, -1);
                    if (this.options.type === "task") this._refreshLinks(svg, bar);
                };

                const onMouseUp = () => {
                    document.removeEventListener('mousemove', onMouseMove);
                    document.removeEventListener('mouseup', onMouseUp);
                };

                document.addEventListener('mousemove', onMouseMove);
                document.addEventListener('mouseup', onMouseUp);
                if (!this._registeredDocumentHandlers) this._registeredDocumentHandlers = [];
                this._registeredDocumentHandlers.push(['mousemove', onMouseMove]);
                this._registeredDocumentHandlers.push(['mouseup', onMouseUp]);
            }

            //对齐时间标记线
            _snapTimeLine(itime) {
                //对齐到time-line
                const markliner = this.tasksvger.querySelector(".time-line1");
                if (markliner) {
                    const imarkStart = parseInt(markliner.getAttribute("x1"));
                    const imarktime = ganChart.Utils.getDateFromPosition(imarkStart, this.startDate, this.pixelsPerDay).getTime();
                    // 在markInterval小时内吸附到标记线
                    if (Math.abs(imarktime - itime) < this.markInterval * 60 * 1000) {
                        itime = imarktime;
                    }
                }
                return itime;
            }

            //根据指定的日期和时间，以及配置的工作时间表和节假日，调整到最近的工作时间点。
            _adjustByOffTime(date, side) {
                // 如果未启用 skipTime，直接返回原日期
                if (!this.options.task.skipTime.enabled) return date;

                const workStartTimeStr = this.options.task.skipTime.start;
                const workEndTimeStr = this.options.task.skipTime.end;
                const [workStartHour, workStartMinute] = workStartTimeStr.split(':').map(Number);
                const [workEndHour, workEndMinute] = workEndTimeStr.split(':').map(Number);

                // 辅助：检查给定日期是否为非工作日
                const isNonWorkDay = (checkDate) => {
                    const isWeekend = checkDate.getDay() === 0 || checkDate.getDay() === 6;
                    const holidayString = `${checkDate.getMonth() + 1}/${checkDate.getDate()}/${checkDate.getFullYear()}`;
                    const isWeekendOn = this.weekendOns.includes(holidayString);
                    const isWorkdayOff = this.workdayOffs.includes(holidayString);
                    const isHoliday = this.holidays.includes(holidayString);
                    return (isWeekend || isHoliday || isWorkdayOff) && !isWeekendOn;
                };

                // 辅助：向前寻找最近的工作日，设为 workEnd 时间
                const adjustToPrevWorkDay = (d) => {
                    d.setDate(d.getDate() - 1);
                    while (isNonWorkDay(d)) { d.setDate(d.getDate() - 1); }
                    d.setHours(workEndHour, workEndMinute, 0, 0);
                    return d;
                };

                // 辅助：向后寻找最近的工作日，设为 workStart 时间
                const adjustToNextWorkDay = (d) => {
                    d.setDate(d.getDate() + 1);
                    while (isNonWorkDay(d)) { d.setDate(d.getDate() + 1); }
                    d.setHours(workStartHour, workStartMinute, 0, 0);
                    return d;
                };

                const isCurrentDayNonWorkDay = isNonWorkDay(date);
                const currentMinutesTotal = date.getHours() * 60 + date.getMinutes();
                const workStartMinutesTotal = workStartHour * 60 + workStartMinute;
                const workEndMinutesTotal = workEndHour * 60 + workEndMinute;
                const isWithinWorkHours = currentMinutesTotal >= workStartMinutesTotal && currentMinutesTotal < workEndMinutesTotal;

                // 工作日 + 工作时间内 → 无需调整
                if (!isCurrentDayNonWorkDay && isWithinWorkHours) return date;

                if (side === "start") {
                    // 寻找上一个工作日的结束时间
                    const prevWorkDay = new Date(date);
                    prevWorkDay.setHours(workEndHour, workEndMinute, 0, 0);
                    if (isWithinWorkHours) {
                        // 在工作时间内但当天是非工作日 → 向前找
                        if (isCurrentDayNonWorkDay) return adjustToPrevWorkDay(prevWorkDay);
                        return prevWorkDay; // 今天是工作日，返回今天的结束时间
                    }
                    return adjustToPrevWorkDay(prevWorkDay);
                }

                // side === "end": 寻找下一个工作日的开始时间
                const nextWorkDay = new Date(date);
                nextWorkDay.setHours(workStartHour, workStartMinute, 0, 0);
                if (isWithinWorkHours) return adjustToNextWorkDay(nextWorkDay);
                if (currentMinutesTotal < workStartMinutesTotal) {
                    // 当前在上班时间之前
                    if (isCurrentDayNonWorkDay) return adjustToNextWorkDay(nextWorkDay);
                    return nextWorkDay; // 今天就是工作日，返回今天上班时间
                }
                // 当前在下班时间之后
                return adjustToNextWorkDay(nextWorkDay);
            }

            //判断在同一行是否与前后有重叠
            _isOverlap(row, col, id, start, end) {

                let ret = false;
                if (this.options.task.allowOverlap) return ret;

                const istart0 = parseInt(start);
                const iend0 = parseInt(end);
                const bars = this.tasker.querySelectorAll(".bar[data-row='" + row + "'][data-col='" + col + "']");

                for (const b of bars) {
                    if (b.dataset.id === id) continue;
                    const istart = parseInt(b.dataset.start);
                    const iend = parseInt(b.dataset.end);

                    const overlap = iend0 > istart && istart0 < iend;
                    if (overlap) {
                        ret = true;
                        break;
                    }
                }
                return ret;
            }

            //选择视图:day,week,month
            _viewTo(mode) {
                this.saveData();
                this.currentView = mode;
                this._changeZoomView(this.zoomView);
                this._initViewSpan();
                this.render();
            }
            //改变视图
            _changeZoomView(zoomview) {
                switch (parseInt(zoomview)) {
                    case 2:
                        if (this.currentView === 'day')
                            this.pixelsPerDay = 180;
                        else if (this.currentView === 'week')
                            this.pixelsPerDay = 36;
                        else if (this.currentView === 'year')
                            this.pixelsPerDay = 3;
                        else
                            this.pixelsPerDay = 15;
                        break;
                    case 1:
                        if (this.currentView === 'day')
                            this.pixelsPerDay = 96;
                        else if (this.currentView === 'week')
                            this.pixelsPerDay = 24;
                        else if (this.currentView === 'year')
                            this.pixelsPerDay = 1;
                        else
                            this.pixelsPerDay = 10;
                        break;
                    case 0:
                        if (this.currentView === 'day')
                            this.pixelsPerDay = 60;
                        else if (this.currentView === 'week')
                            this.pixelsPerDay = 18;
                        else if (this.currentView === 'year')
                            this.pixelsPerDay = 0.5;
                        else
                            this.pixelsPerDay = 5;
                        break;
                    case -1:
                        if (this.currentView === 'day')
                            this.pixelsPerDay = 36;
                        else if (this.currentView === 'week')
                            this.pixelsPerDay = 12;
                        else if (this.currentView === 'year')
                            this.pixelsPerDay = 0.25;
                        else
                            this.pixelsPerDay = 3;
                        break;
                }
                return;
            }
            //当前视图下缩放zoomView:-1,0,1
            _zoomTo(mode) {
                this.saveData();

                this.zoomView = mode;
                this._changeZoomView(this.zoomView);
                this.render();
            }
            //当前视点到”今天“
            _toToday() {
                const today = new Date();
                let days = ganChart.Utils.dateDiffInDays(this.startDate, today);
                let days0 = 1;
                if (this.currentView === "week")
                    days0 = today.getDay();
                else if (this.currentView === "month")
                    days0 = today.getDate();

                //const left = (parseInt(days) - days0) * this.pixelsPerDay;
                const left = (days - days0) * this.pixelsPerDay;

                this.container.querySelector("#taskBarer").scrollLeft = left;
            }

            //定位到刷新前的选择位置
            _toSelected() {
                const irow = this.currentRow;
                const curDate = new Date(this.currentTime);

                let days = ganChart.Utils.dateDiffInDays(this.startDate, curDate);

                //选择位置不变
                //const left0 = (parseInt(days)) * this.pixelsPerDay;
                const left0 =parseFloat(days) * this.pixelsPerDay;

                //左边多一些
                this.container.querySelector("#taskBarer").scrollLeft = this.currentLeft; //  left0 - 7 * this.pixelsPerDay;
                this.container.querySelector("#timeHeader").scrollLeft = this.currentLeft; //  left0 - 7 * this.pixelsPerDay;

                //跟列表一致：列表不会变
                this.container.querySelector("#taskBarer").scrollTop = this.currentTop; // this.container.querySelector("#taskList").scrollTop;

                this._selectCol(left0);

                this._selectRow(irow);
            }

            //选择当前项目行
            _selectRow(row) {
                const objrow = this.container.querySelector('#tasktable').querySelector("tbody tr[row='" + row + "']");

                if (!objrow) return;

                const selected = objrow.closest("tbody").querySelector(".selected");
                if (selected) selected.classList.remove("selected");
                objrow.classList.add("selected");

                const svger = this.tasksvger;
                const y1 = objrow.offsetTop;
                const x2 = svger.getAttribute("width");
                const taskrselected = svger.querySelector(".bg-xbar");
                if (taskrselected) {
                    taskrselected.setAttribute("y1", y1 + 20);
                    taskrselected.setAttribute("y2", y1 + 20);
                }
                else {
                    this._drawLine(svger, 0, y1 + 20, x2, y1 + 20, 40, this.options.colors.Selected, "bg-xbar");
                }

                this.currentRow = row;
            }

            //选择当前任务区位置（日线）
            _selectCol(x) {
                const barsvger = this.tasksvger; 
                const x1 = x;

                const colSelected = barsvger.querySelector(".bg-ybar");
                if (colSelected) {
                    colSelected.setAttribute("x1", x1);
                    colSelected.setAttribute("x2", x1);
                }
                else {
                    const linewidth = this.pixelsPerDay < 1 ? 1 : this.pixelsPerDay;
                    this._drawLine(barsvger, x1, 0, x1, "100%", linewidth, this.options.colors.Selected, "bg-ybar", null);
                }

                const curtime = ganChart.Utils.getDateFromPosition(x, this.startDate, this.pixelsPerDay);
                if (this.currentView != "day") {

                    const timestr = ganChart.Utils.formatDisplay(curtime) + " " + this.locale.weekdays[curtime.getDay()];

                    const timesvger = this.container.querySelector('#timeHeader').querySelector(".time-svger");
                    const tipday = timesvger.querySelector(".tipday");
                    if (tipday) tipday.remove();
                    let tipx = x > 30 ? x - 30 : x + 30;
                    this._drawFOLabel(timesvger, { x: tipx, y: 21 }, 60, 20, timestr, "tipday");
                }

                this.currentTime = curtime;
            }

            //复位选择，即去掉选择标记
            _resetSelected() {
                const gantip = this.container.querySelector(".tip");
                if (gantip) gantip.style.display = "none";

                this._gan_editor.style.display = "none";
                this._gan_popmenus.style.display = "none";

                //项目行
                const rselected = this.container.querySelector("#taskList tr.selected");
                if (rselected) rselected.classList.remove("selected");

                //任务条
                const selected = this.tasker.querySelector(".selected");
                if (selected) selected.classList.remove("selected");

                //任务条背景
                const xbgselected = this.tasksvger.querySelector(".bg-xbar");
                if (xbgselected) xbgselected.remove();
                const ybgselected = this.tasksvger.querySelector(".bg-ybar");
                if (ybgselected) ybgselected.remove();

                //标识线
                const svg = this.tasksvger; // this.container.querySelector(".svger");
                let line = svg.querySelector(".start-selected");
                if (line) line.remove();
                line = svg.querySelector(".end-selected");
                if (line) line.remove();

                //头部标签
                const hsvg = this.container.querySelector(".time-svger");
                const tipday = hsvg.querySelector(".tipday");
                if (tipday) tipday.remove();
                const startlabel = hsvg.querySelector(".tip-start");
                if (startlabel) startlabel.remove();
                const endlabel = hsvg.querySelector(".tip-end");
                if (endlabel) endlabel.remove();
            }

            //将当前x位置裁剪到this.minInterval
            _trunPosition(position) {
                return Math.floor(position * 24 * 60 / this.minInterval / this.pixelsPerDay) / 24 * this.minInterval / 60 * this.pixelsPerDay;
            }
            //画线
            _drawLine(svger, x1, y1, x2, y2, width, color, cls, dasharray, opacity) {
                const line2 = document.createElementNS(SVG_NS, "line");
                if (cls) line2.classList.add(cls);

                if (!y2.toString().endsWith('%')) {
                    y2 = y2 + "px";
                }
                if (!x2.toString().endsWith('%')) {
                    x2 = x2 + "px";
                }

                line2.setAttribute("x1", x1 + "px");
                line2.setAttribute("y1", y1 + "px");
                line2.setAttribute("x2", x2);
                line2.setAttribute("y2", y2);
                if (!width || width <= 0) width = 1;
                if (!color) color = "#e0e0e0";
                const at_dasharray = dasharray ? "stroke-dasharray:" + dasharray : "";
                line2.setAttribute("style", "stroke:" + color + "; stroke-width:" + width + "px;" + at_dasharray);
                if (opacity) line2.setAttribute("opacity", opacity);
                svger.appendChild(line2);
            }
            //画标签
            _drawLabel(svger, x1, y1, tip, color, anchor, cls, id) {
                const text = document.createElementNS(SVG_NS, "text");
                if (cls) text.classList.add(cls);
                if (id) text.id = id;

                text.setAttribute("x", x1);
                text.setAttribute("y", y1);
                text.textContent = tip;// "12:45";
                text.setAttribute("font-size", "10px");
                if (!anchor) anchor = "start";
                text.setAttribute("text-anchor", anchor);
                if (!color) color = "#333";
                text.setAttribute("fill", color);

                svger.appendChild(text);
            }

            //画外部元素标签
            _drawFOLabel(svger, pos, width, height, text, cls, id) {
                const x1 = pos.x;
                const y1 = pos.y;
                const fobj = document.createElementNS(SVG_NS, "foreignObject");
                fobj.setAttribute("x", x1);
                fobj.setAttribute("y", y1);

                fobj.setAttribute("width", width);
                if (!height) height = 20;
                fobj.setAttribute("height", height);
                //fobj.style.padding = 0; //5;
                if (cls) fobj.classList.add(cls);
                if (id) fobj.id = id;

                const el = document.createElement("div");
                el.textContent = text;// "12:45";
                fobj.appendChild(el);
                svger.appendChild(fobj);
                return fobj;
            }

            //画倒三角形
            _drawInvertedTriangle(svg, x0, y0, sideLength, cls, id) {
                // 计算等边三角形的高度
                const height = (Math.sqrt(3) / 2) * sideLength;

                // 定义三个顶点的位置
                const points = [
                    { x: x0, y: y0 + height / 2 }, // 顶点位置
                    { x: x0 - sideLength / 2, y: y0 - height / 2 }, // 底边左端点
                    { x: x0 + sideLength / 2, y: y0 - height / 2 } // 底边右端点
                ];

                // 将点转换为适合 <polygon> 元素的格式
                const polygonPoints = points.map(point => `${point.x},${point.y}`).join(' ');

                // 创建多边形并设置属性
                const polygonElement = document.createElementNS(SVG_NS, "polygon");
                if (cls) polygonElement.classList.add(cls);
                if (id) polygonElement.id = id;

                polygonElement.setAttribute("points", polygonPoints);
                polygonElement.setAttribute("style", "fill:#3498db;stroke:#3498db;stroke-width:1");

                // 将多边形添加到SVG中
                svg.appendChild(polygonElement);
            }

            _getFontColor(hex) {
                // 根据背景颜色的亮度选择字体颜色
                const rgb = this._hexToRgb(hex);
                const luminance = this._getLuminance(rgb);
                return luminance > 0.5 ? '#000000' : '#FFFFFF';
            }

            _hexToRgb(hex) {
                // 移除可能存在的井号 (#)
                hex = hex.replace(/^#/, '');

                // 处理3位和6位的hex码
                if (hex.length === 3) {
                    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
                }

                // 解析RGB值
                const r = parseInt(hex.substring(0, 2), 16);
                const g = parseInt(hex.substring(2, 4), 16);
                const b = parseInt(hex.substring(4, 6), 16);

                return { r: r, g: g, b: b };
            }

            _getLuminance(rgb) {
                // 计算相对亮度（luminance）
                const a = [rgb.r, rgb.g, rgb.b].map(function (v) {
                    v /= 255;
                    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
                });
                return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
            }

            //将当前日期时间按最小分钟间隔对齐
            _roundDownTominInterval(timestamp) {

                const minInterval = this.minInterval;
                if (minInterval === 0) return timestamp;

                // 5. 计算一个时间间隔对应的毫秒数
                const intervalMs = minInterval * 60 * 1000;

                // 6. 使用 Math.floor 对时间戳进行取整
                const flooredTimestamp = Math.floor(timestamp / intervalMs) * intervalMs;

                // 7. 用取整后的时间戳创建并返回新的 Date 对象
                return flooredTimestamp;
            }

            // ==========================
            // 工具库 (Utils)
            // ==========================
            static Utils = {
                //返回与初始日的时差，有小数
                //这个数与每天点宽相乘就是距离
                getPositionFromDate(date, startDate) {
                    const taskDate = new Date(date);
                    const start = new Date(startDate);
                    return this.dateDiffInDays(start, taskDate);
                },
                //从x计算当前位置对应的时间
                getDateFromPosition(position, startDate, pixelsPerDay) {
                    const days = position / pixelsPerDay;
                    return this.addDays(startDate, days);
                },
                getWidthFromDays(days, currentView, pixelsPerDay) {
                    switch (currentView) {
                        default:
                            return days * pixelsPerDay;
                    }
                },
                getMinDuration(deltaX, pixelsPerDay, minMinutes) {
                    let daysOffset = 1;
                    if (minMinutes === 30)
                        daysOffset = Math.floor((deltaX * 48 + 23) / pixelsPerDay) / 48; //0.5Hrs
                    else if (minMinutes === 60)
                        daysOffset = Math.floor((deltaX * 24 + 11) / pixelsPerDay) / 24; //1Hrs
                    else if (minMinutes === 120)
                        daysOffset = Math.floor((deltaX * 12 + 5) / pixelsPerDay) / 12; //1Hrs
                    else
                        daysOffset = Math.floor((deltaX * 96 + 47) / pixelsPerDay) / 96; //1Hrs
                    return daysOffset;
                },

                formatDate(date) {
                    if (!(date instanceof Date)) date = new Date(date);
                    return date.toLocaleDateString().split(' ')[0];
                },
                //本地日期事件转为ISO日期时间
                formatISOString(date) {
                    const d = new Date(date);
                    const localISO = new Date(d.getTime() - (d.getTimezoneOffset() * 60000))
                        .toISOString()
                        .slice(0, 16);
                    return localISO;
                },
                //显示:m/d
                formatDisplay(date) {
                    const d = new Date(date);
                    return `${d.getMonth() + 1}/${d.getDate()}`;
                },
                //显示：m/d/yyyy HH:mm
                formatFullDate(date) {
                    return this.formatDate(date) + " " + this.formatTimeHHmm(date);
                },
                formatTimeHHmm(date) {
                    if (!(date instanceof Date)) {
                        // 如果传入的不是 Date 对象，则尝试转换
                        date = new Date(date);
                    }
                    const hours = String(date.getHours()).padStart(2, '0');
                    const minutes = String(date.getMinutes()).padStart(2, '0');
                    const t = `${hours}:${minutes}`;
                    return t === "23:59" ? "24:00" : t;
                },

                dateTruncate(date, mode) {
                    if (!(date instanceof Date)) {
                        // 如果传入的不是 Date 对象，则尝试转换
                        date = new Date(date);
                    }
                    let d = date;
                    switch (mode.toLowerCase()) {
                        case 'd':
                        case 'day':
                            {
                                d = new Date(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} 00:00:00`);
                            }
                            break;
                        case 'm':
                        case 'month':
                            {
                                d = new Date(`${d.getFullYear()}/${d.getMonth() + 1}/1`);
                            }
                            break;
                        case 'w':
                        case 'week':
                            {
                                d = this.getStartOfWeek(date);
                            }
                            break;
                        case 'y':
                        case 'year':
                            {
                                d = new Date(`${d.getFullYear()}/1/1`);
                            }
                            break;
                    }
                    return d;
                },
                dateTruncateEnd(date, mode) {
                    if (!(date instanceof Date)) {
                        // 如果传入的不是 Date 对象，则尝试转换
                        date = new Date(date);
                    }
                    let d = date;
                    switch (mode.toLowerCase()) {
                        case 'd':
                        case 'day':
                            {
                                d = new Date(`${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} 23:59:59.999`);
                            }
                            break;

                        case 'm':
                        case 'month':
                            {
                                const mday = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
                                d = new Date(`${d.getFullYear()}/${d.getMonth() + 1}/${mday} 23:59:59.999`);
                            }
                            break;
                        case 'w':
                        case 'week':
                            {
                                d = this.addDays(this.getStartOfWeek(date), 7 - 1);
                                d = new Date(`${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} 23:59:59.999`);
                            }
                            break;
                        case 'y':
                        case 'year':
                            {
                                const mday = new Date(d.getFullYear(), 12, 0).getDate()
                                d = new Date(`${d.getFullYear()}/${12}/${mday} 23:59:59.999`);
                            }
                            break;
                    }
                    return d;
                },

                getTickDifference(diffMs) {
                    const syb = diffMs < 0 ? "-" : "";
                    // 如果结束时间早于开始时间，取绝对值（或者你可以选择返回负数）
                    if (diffMs < 0) diffMs = Math.abs(diffMs);

                    // 3. 换算成总分钟数
                    const totalMinutes = Math.floor(diffMs / (1000 * 60));

                    // 4. 计算天、时、分
                    const days = Math.floor(totalMinutes / (24 * 60));
                    const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
                    const minutes = totalMinutes % 60;

                    return {
                        days: days,
                        hours: hours,
                        minutes: minutes,
                        // 可选：返回格式化字符串 "X天 X小时 X分"
                        toString: function () {
                            const sdays = this.days !== 0 ? `${this.days}天` : "";
                            const shours = this.hours !== 0 ? `${this.hours}时` : "";
                            const sminutes = this.minutes !== 0 ? `${this.minutes}分` : "";

                            return `${syb}${sdays}${shours}${sminutes}`;
                        }
                    };
                },
                //返回days,hrs,mins
                getTimeDifference(startDate, endDate) {
                    // 1. 确保输入的是 Date 对象
                    const start = new Date(startDate);
                    const end = new Date(endDate);

                    // 2. 计算时间差（毫秒）
                    let diffMs = end - start;

                    return this.getTickDifference(diffMs);
                },
                //返回当月天数
                getMonthDays(date) {
                    return new Date(date.getFullYear(), (date.getMonth() + 1), 0).getDate();
                },
                //返回两个时间的日差，有小数。这个数乘以每日点宽就是两个日期之间的宽度
                dateDiffInDays(start, end) {
                    const d1 = new Date(start);
                    const d2 = new Date(end);
                    return parseFloat(((d2 - d1) / (1000 * 60 * 60 * 24)).toFixed(2));
                },
                //日期增加天数
                addDays(date, days) {
                    //days--为实数
                    const result = new Date(date);
                    result.setTime(result.getTime() + days * (1000 * 60 * 60 * 24));
                    return result;
                },
                roundDownTominInterval(timestamp, minInterval) {
                    if (minInterval === 0) return timestamp;

                    // 5. 计算一个时间间隔对应的毫秒数
                    const intervalMs = minInterval * 60 * 1000;

                    // 6. 使用 Math.floor 对时间戳进行取整
                    const flooredTimestamp = Math.floor(timestamp / intervalMs) * intervalMs;

                    // 7. 用取整后的时间戳创建并返回新的 Date 对象
                    return flooredTimestamp;
                },

                //返回周的开始
                getStartOfWeek(date) {
                    const d = new Date(date);
                    const day = d.getDay();
                    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
                    const d1 = new Date(d.setDate(diff));
                    return this.dateTruncate(d1, 'day');
                },
                //将日期的时间设置为23:59:59.999
                setToEndOfDay(dateInput) {
                    const date = new Date(dateInput);

                    // 检查输入是否有效
                    if (isNaN(date.getTime())) {

                        throw new Error("Invalid Date");
                    }

                    // 检查时间部分是否为 00:00:00.000
                    // 如果小时、分钟都是 0，则认为是纯日期
                    if (date.getHours() === 0 && date.getMinutes() === 0) { // && date.getSeconds() === 0 && date.getMilliseconds() === 0) {
                        // 设置为当天的最后一刻, 在前端显示时为24:00
                        date.setHours(23, 59, 59, 999);
                    }
                    return date;
                },

                // 判断是否为周末 (6=周六, 0=周日)
                isWeekend(date) {
                    const day = new Date(date).getDay();
                    return day === 0 || day === 6;
                },

                getDayOfWeekChinese(date, weekdays) {
                    const daysOfWeek = weekdays || defaultLocale.weekdays;
                    return daysOfWeek[date.getDay()];
                },

                // 动态加载外部库 (用于导出PDF)
                loadScript(src) {
                    return new Promise((resolve, reject) => {
                        // 检查是否已加载
                        if (window[src.split('/').pop().split('.')[0]]) {
                            resolve(); return;
                        }
                        const script = document.createElement('script');
                        script.src = src;
                        script.onload = resolve;
                        script.onerror = () => reject(new Error(`${defaultLocale.err_loadScript}: ${src}`));
                        document.head.appendChild(script);
                    });
                }
            };
        }

if (typeof module !== "undefined" && module.exports) {
    module.exports = ganChart;
}
if (typeof window !== "undefined") {
    window.ganChart = ganChart;
}
