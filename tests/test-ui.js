const fs = require("fs");
const vm = require("vm");
const path = require("path");

const file = path.join(__dirname, "..", "SubtitleCraft.jsx");
const code = fs.readFileSync(file, "utf8");

// ------------------------------------------------------------
// Minimal ScriptUI mock
// ------------------------------------------------------------

function FakeGraphics() {
    this.BrushType = { SOLID_COLOR: "solid" };
    this.PenType = { SOLID_COLOR: "solid" };
    this.newBrush = function (type, color) { return { type, color }; };
    this.newPen = function (type, color, width) { return { type, color, width }; };
    this.newPath = function () {};
    this.rectPath = function () {};
    this.fillPath = function () {};
    this.strokePath = function () {};
    this.drawString = function () {};
}

function FakeElement(type, parent, text, props) {
    this.type = type;
    this.parent = parent || null;
    this.children = [];
    this.text = text === undefined ? "" : text;
    this.properties = props || {};
    this.selection = null;
    this.items = [];
    this.value = false;
    this.enabled = true;
    this.preferredSize = { width: 0, height: 0 };
    this.minimumSize = { width: 0, height: 0 };
    this.alignment = null;
    this.alignChildren = null;
    this.orientation = null;
    this.spacing = 0;
    this.margins = 0;
    this.graphics = new FakeGraphics();
    this.size = { width: 100, height: 100 };
    this.layout = { layout: function () {}, resize: function () {} };
    this._controls = null;
    this._statsLabel = null;
    this._srtInfo = null;

    if (type === "dropdownlist") {
        const source = Array.isArray(text) ? text : [];
        this.items = source.map((item, index) => ({ text: item, index }));
        this.selection = this.items[0] || null;
    }
}

FakeElement.prototype.add = function (type, bounds, text, props) {
    const child = new FakeElement(type, this, text, props);
    this.children.push(child);
    return child;
};

FakeElement.prototype.notify = function (event) {
    if (event === "onDraw" && typeof this.onDraw === "function") {
        this.onDraw();
    }
};

FakeElement.prototype.close = function () {};
FakeElement.prototype.show = function () {};
FakeElement.prototype.center = function () {};

Object.defineProperty(FakeElement.prototype, "selection", {
    get: function () {
        return this._selection || null;
    },
    set: function (value) {
        if (typeof value === "number") {
            this._selection = this.items[value] || null;
        } else if (value && typeof value.index === "number") {
            this._selection = this.items[value.index] || null;
        } else {
            this._selection = null;
        }
    }
});

function FakeWindow(type, title, bounds, props) {
    FakeElement.call(this, type, null, title, props);
    this.title = title;
}

FakeWindow.prototype = Object.create(FakeElement.prototype);
FakeWindow.prototype.constructor = FakeWindow;

function FakePanel() {
    FakeElement.call(this, "panel", null, "", {});
}

FakePanel.prototype = Object.create(FakeElement.prototype);
FakePanel.prototype.constructor = FakePanel;

function KeyframeEase(speed, influence) {
    this.speed = speed;
    this.influence = influence;
}

// ------------------------------------------------------------
// Minimal EffectCraft host mock
// ------------------------------------------------------------

function FakeProperty(name, value) {
    this.name = name;
    this.value = value;
    this.keys = [];
    this.numKeys = 0;
    this.eases = [];
}

FakeProperty.prototype.setValue = function (value) {
    this.value = value;
};

FakeProperty.prototype.setValueAtTime = function (time, value) {
    this.keys.push({ time, value });
    this.numKeys = this.keys.length;
};

FakeProperty.prototype.setTemporalEaseAtKey = function (key, inEases, outEases) {
    this.eases.push({ key, inEases, outEases });
};

FakeProperty.prototype.setInterpolationTypeAtKey = function () {};

function FakeEffect() {
    this.opacity = new FakeProperty("Opacity", 100);
    this.distance = new FakeProperty("Distance", 5);
    this.softness = new FakeProperty("Softness", 20);
}

FakeEffect.prototype.property = function (nameOrIndex) {
    if (nameOrIndex === "Opacity" || nameOrIndex === 2) return this.opacity;
    if (nameOrIndex === "Distance" || nameOrIndex === 4) return this.distance;
    if (nameOrIndex === "Softness" || nameOrIndex === 5) return this.softness;
    return new FakeProperty(String(nameOrIndex), 0);
};

function FakeLayer(text) {
    const self = this;
    this.text = text;
    this.name = "";
    this.startTime = 0;
    this.inPoint = 0;
    this.outPoint = 0;
    this.doc = {
        font: "Arial",
        fontStyle: "Regular",
        fontSize: 68,
        applyFill: true,
        fillColor: [1, 1, 1],
        applyStroke: false,
        strokeColor: [0, 0, 0],
        strokeWidth: 0,
        tracking: 0,
        justification: "center"
    };
    this.anchor = new FakeProperty("Anchor", [0, 0]);
    this.position = new FakeProperty("Position", [0, 0]);
    this.scale = new FakeProperty("Scale", [100, 100]);
    this.opacity = new FakeProperty("Opacity", 100);
    this.effect = null;

    const textProperty = {
        value: this.doc,
        setValue: function (doc) { self.doc = doc; }
    };

    const transform = {
        property: function (name) {
            if (name === "ADBE Anchor Point") return self.anchor;
            if (name === "ADBE Position") return self.position;
            if (name === "ADBE Scale") return self.scale;
            if (name === "ADBE Opacity") return self.opacity;
            return null;
        }
    };

    const textProperties = {
        property: function (name) {
            if (name === "ADBE Text Document") return textProperty;
            return null;
        }
    };

    const effects = {
        addProperty: function (name) {
            if (name !== "ADBE Drop Shadow") return null;
            self.effect = new FakeEffect();
            return self.effect;
        }
    };

    this.property = function (name) {
        if (name === "ADBE Text Properties") return textProperties;
        if (name === "ADBE Transform Group") return transform;
        if (name === "ADBE Effect Parade") return effects;
        return null;
    };

    this.sourceRectAtTime = function () {
        return {
            left: 0,
            top: 0,
            width: Math.max(40, self.text.length * 20),
            height: 80
        };
    };
}

function FakeComp() {
    const self = this;
    this.width = 1920;
    this.height = 1080;
    this.duration = 60;
    this.displayStartTime = 0;
    this.time = 0;
    this.layersList = [];
    this.layers = {
        addText: function (text) {
            const layer = new FakeLayer(text);
            self.layersList.push(layer);
            return layer;
        }
    };
}

function createApp() {
    const store = {};
    return {
        version: "0.17.0",
        project: {
            activeItem: new FakeComp()
        },
        settings: {
            haveSetting: function (section, key) {
                return Object.prototype.hasOwnProperty.call(store, section + "/" + key);
            },
            getSetting: function (section, key) {
                return store[section + "/" + key];
            },
            saveSetting: function (section, key, value) {
                store[section + "/" + key] = value;
            }
        },
        beginUndoGroup: function () {},
        endUndoGroup: function () {}
    };
}

function runPanel(app, options) {
    const dialogs = [];
    const sandbox = {
        module: undefined,
        process: undefined,
        console,
        Window: (function () {
            function WindowMock(type, title, bounds, props) {
                const win = new FakeWindow(type, title, bounds, props);
                win.show = function () {
                    if (win.type === "dialog") dialogs.push(win);
                };
                return win;
            }
            WindowMock.prototype = FakeWindow.prototype;
            return WindowMock;
        })(),
        Panel: FakePanel,
        app,
        CompItem: FakeComp,
        KeyframeEase,
        KeyframeInterpolationType: { BEZIER: "bezier" },
        ParagraphJustification: {
            LEFT_JUSTIFY: "left",
            RIGHT_JUSTIFY: "right",
            CENTER_JUSTIFY: "center"
        },
        alert: function () {
            throw new Error("alert() should not be used in EffectCraft");
        }
    };

    vm.createContext(sandbox);
    vm.runInContext(code, sandbox);

    return {
        panel: sandbox.SubtitleCraftAPI,
        dialogs,
        sandbox
    };
}

// ------------------------------------------------------------
// Assertions
// ------------------------------------------------------------

let failures = 0;

function check(name, actual, expected) {
    const actualJson = JSON.stringify(actual);
    const expectedJson = JSON.stringify(expected);
    if (actualJson === expectedJson) {
        console.log(`PASS ${name}`);
    } else {
        failures++;
        console.error(`FAIL ${name}`);
        console.error(`  expected: ${expectedJson}`);
        console.error(`  actual:   ${actualJson}`);
    }
}

function checkTrue(name, value) {
    check(name, !!value, true);
}

function checkClose(name, actual, expected, epsilon) {
    if (Math.abs(actual - expected) <= (epsilon || 0.000001)) {
        console.log(`PASS ${name}`);
    } else {
        failures++;
        console.error(`FAIL ${name}: expected ${expected}, got ${actual}`);
    }
}

// --- Plain text generation ---

{
    const app = createApp();
    const run = runPanel(app);
    const panel = run.panel;
    const ui = panel._scControls;

    checkTrue("panel built", !!panel);
    checkTrue("controls exposed", !!ui && !!ui.generateButton);

    ui.textInput.text = "Hello world. This is a test!";
    ui.wordsInput.text = "2";
    ui.durationInput.text = "1";
    ui.gapInput.text = "0";
    ui.textInput.onChanging();

    check("plain stats", ui.statsLabel.text, "28 chars \u00B7 6 words \u00B7 ~3 subs");

    ui.generateButton.onClick();

    const comp = app.project.activeItem;
    check("plain layer count", comp.layersList.length, 3);
    check("plain names", comp.layersList.map((layer) => layer.name), [
        "SUB_001", "SUB_002", "SUB_003"
    ]);
    check("plain texts", comp.layersList.map((layer) => layer.text), [
        "Hello world.", "This is", "a test!"
    ]);
    checkClose("plain first start", comp.layersList[0].startTime, 0);
    checkClose("plain first end", comp.layersList[0].outPoint, 1);
    checkClose("plain second start", comp.layersList[1].startTime, 1);
    checkClose("plain third end", comp.layersList[2].outPoint, 3);
    check("plain doc size", comp.layersList[0].doc.fontSize, 68);
    check("plain doc font", comp.layersList[0].doc.font, "Arial");
    check("plain doc font style", comp.layersList[0].doc.fontStyle, "Bold");
    check("plain doc fill count", comp.layersList[0].doc.applyFill, true);
    check("plain first color", comp.layersList[0].doc.fillColor, [1, 1, 1]);
    check("plain second color", comp.layersList[1].doc.fillColor, [1, 118 / 255, 38 / 255]);
    checkTrue("plain opacity keys", comp.layersList[0].opacity.keys.length >= 4);
    checkTrue("plain shadow added", !!comp.layersList[0].effect);
    checkTrue("settings saved", app.settings.haveSetting("SubtitleCraft", "settings"));
    checkTrue("no dialog on success", run.dialogs.length === 0);
}

// --- SRT generation ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;
    const srt = [
        "1",
        "00:00:01,000 --> 00:00:03,500",
        "Hello world.",
        "",
        "2",
        "00:00:04,000 --> 00:00:06,000",
        "Second line",
        ""
    ].join("\n");

    ui.textInput.text = srt;
    ui.textInput.onChanging();

    check("srt disables split mode", ui.modeDropdown.enabled, false);
    check("srt disables duration", ui.durationInput.enabled, false);
    check("srt disables gap", ui.gapInput.enabled, false);

    ui.generateButton.onClick();

    const comp = app.project.activeItem;
    check("srt layer count", comp.layersList.length, 2);
    check("srt texts", comp.layersList.map((layer) => layer.text), [
        "Hello world.", "Second line"
    ]);
    checkClose("srt first start", comp.layersList[0].startTime, 1);
    checkClose("srt first end", comp.layersList[0].outPoint, 3.5);
    checkClose("srt second start", comp.layersList[1].startTime, 4);
    checkClose("srt second end", comp.layersList[1].outPoint, 6);
}

// --- Alignment and layout ---

{
    function generateOne(alignmentIndex) {
        const app = createApp();
        const run = runPanel(app);
        const ui = run.panel._scControls;
        ui.textInput.text = "Hello";
        ui.alignmentDropdown.selection = alignmentIndex;
        ui.generateButton.onClick();
        const layer = app.project.activeItem.layersList[0];
        return {
            anchor: layer.anchor.value,
            position: layer.position.value,
            justification: layer.doc.justification
        };
    }

    const centered = generateOne(0);
    check("center anchor", centered.anchor, [50, 40]);
    check("center position", centered.position, [960, 870]);
    check("center justification", centered.justification, "center");

    const left = generateOne(1);
    check("left anchor", left.anchor, [0, 40]);
    check("left position", left.position, [100, 870]);
    check("left justification", left.justification, "left");

    const right = generateOne(2);
    check("right anchor", right.anchor, [100, 40]);
    check("right position", right.position, [1820, 870]);
    check("right justification", right.justification, "right");
}

// --- Two-line wrapping ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "one two three four five six";
    ui.modeDropdown.selection = 1;
    ui.wordsInput.text = "6";
    ui.linesDropdown.selection = 1;
    ui.generateButton.onClick();

    const layers = app.project.activeItem.layersList;
    check("two-line layer count", layers.length, 1);
    check("two-line text", layers[0].text, "one two three\nfour five six");
}

// --- Slide and pop animations ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "Hello";
    ui.animationDropdown.selection = 2; // Slide Up
    ui.generateButton.onClick();

    const layer = app.project.activeItem.layersList[0];
    check("slide position keys", layer.position.keys.length, 2);
    check("slide start position", layer.position.keys[0].value, [960, 915]);
    check("slide end position", layer.position.keys[1].value, [960, 870]);
}

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "Hello";
    ui.animationDropdown.selection = 3; // Pop
    ui.generateButton.onClick();

    const layer = app.project.activeItem.layersList[0];
    check("pop scale keys", layer.scale.keys.length, 2);
    check("pop start scale", layer.scale.keys[0].value, [75, 75]);
    check("pop end scale", layer.scale.keys[1].value, [100, 100]);
}

// --- Safe area ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "Hello";
    ui.safeAreaCheck.value = true;
    ui.generateButton.onClick();

    const layer = app.project.activeItem.layersList[0];
    checkClose("safe area position", layer.position.value[1], 910.4);
}

// --- Start at playhead with SRT ---

{
    const app = createApp();
    app.project.activeItem.time = 10;
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = [
        "1",
        "00:00:01,000 --> 00:00:03,500",
        "Hello world.",
        "",
        "2",
        "00:00:04,000 --> 00:00:06,000",
        "Second line"
    ].join("\n");
    ui.startAtPlayheadCheck.value = true;
    ui.generateButton.onClick();

    const layers = app.project.activeItem.layersList;
    check("playhead srt count", layers.length, 2);
    checkClose("playhead srt first start", layers[0].startTime, 11);
    checkClose("playhead srt second end", layers[1].outPoint, 16);
}

// --- Settings persist between panel opens ---

{
    const app = createApp();
    const firstRun = runPanel(app);
    const firstUi = firstRun.panel._scControls;

    firstUi.textInput.text = "Hello";
    firstUi.sizeInput.text = "42";
    firstUi.mainColor.field.text = "#00FF00";
    firstUi.colorMode.selection = 1;
    firstUi.generateButton.onClick();

    const secondRun = runPanel(app);
    const secondUi = secondRun.panel._scControls;

    check("settings size loaded", secondUi.sizeInput.text, "42");
    check("settings main color loaded", secondUi.mainColor.field.text, "#00FF00");
    check("settings color mode loaded", secondUi.colorMode.selection.index, 1);
}

// --- Unused invalid fields do not block generation ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "Hello";
    ui.strokeCheck.value = false;
    ui.strokeInput.text = "not a number";
    ui.strokeColor.field.text = "not a color";
    ui.accentColor.field.text = "not a color";
    ui.colorMode.selection = 0;
    ui.animationDropdown.selection = 0;
    ui.fadeInput.text = "not a number";
    ui.generateButton.onClick();

    check("unused invalid fields layer count", app.project.activeItem.layersList.length, 1);
    checkTrue("unused invalid fields no dialog", run.dialogs.length === 0);
}

// --- Manual lines and text case ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "hello world\nsecond line";
    ui.modeDropdown.selection = 2;
    ui.caseDropdown.selection = 1;
    ui.generateButton.onClick();

    const layers = app.project.activeItem.layersList;
    check("manual line count", layers.length, 2);
    check("manual line upper case", layers.map((layer) => layer.text), [
        "HELLO WORLD", "SECOND LINE"
    ]);
}

// --- Preset application ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.presetDropdown.selection = 5; // TikTok
    ui.presetDropdown.onChange();

    check("TikTok size", ui.sizeInput.text, "72");
    check("TikTok font style", ui.fontStyleDropdown.selection.text, "Black");
    check("TikTok lines", ui.linesDropdown.selection.index, 1);
    check("TikTok outline", ui.strokeCheck.value, true);
    check("TikTok outline width", ui.strokeInput.text, "5");
    check("TikTok animation", ui.animationDropdown.selection.index, 3);
}

// --- Invalid settings do not create layers or crash ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "One two three.";
    ui.sizeInput.text = "not a number";
    ui.generateButton.onClick();

    check("invalid size creates no layers", app.project.activeItem.layersList.length, 0);
    checkTrue("invalid size reports dialog", run.dialogs.length > 0);
}

// --- Invalid SRT reports an error and creates no layers ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "1\n00:00:01,000 --> 00:00:02,000\n";
    ui.generateButton.onClick();

    check("invalid srt creates no layers", app.project.activeItem.layersList.length, 0);
    checkTrue("invalid srt reports dialog", run.dialogs.length > 0);
}

// --- Layer count limit ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    app.project.activeItem.duration = 10000;
    const words = [];
    for (let i = 0; i < 2001; i++) words.push("word");
    ui.textInput.text = words.join(" ");
    ui.modeDropdown.selection = 1; // by words
    ui.wordsInput.text = "1";
    ui.durationInput.text = "0.05";
    ui.gapInput.text = "0";
    ui.generateButton.onClick();

    check("layer limit creates no layers", app.project.activeItem.layersList.length, 0);
    checkTrue("layer limit reports dialog", run.dialogs.length > 0);
}

// --- Mixed content falls back to plain text ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;

    ui.textInput.text = "Hello world\n00:00:01,000 --> 00:00:02,000\n";
    ui.generateButton.onClick();

    const layers = app.project.activeItem.layersList;
    check("mixed content layer count", layers.length, 1);
    check("mixed content text", layers[0].text, "Hello world");
    checkTrue("mixed content no dialog", run.dialogs.length === 0);
}

// --- Partial SRT reports skipped cues ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;
    const partial = [
        "1", "00:00:01,000 --> 00:00:02,000", "Good cue", "",
        "2", "00:00:03,000 --> BAD", "Lost cue", "",
        "3", "00:00:05,000 --> 00:00:06,000", "Third cue"
    ].join("\n");

    ui.textInput.text = partial;
    ui.textInput.onChanging();
    checkTrue("partial srt stats mention skipped", ui.statsLabel.text.indexOf("1 skipped") >= 0);

    ui.generateButton.onClick();
    check("partial srt layer count", app.project.activeItem.layersList.length, 2);
    checkTrue("partial srt warns", run.dialogs.length === 1);
}

// --- A layer that fails styling is removed and numbering stays contiguous ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;
    const comp = app.project.activeItem;
    const originalAddText = comp.layers.addText;
    let calls = 0;

    comp.layers.addText = function (text) {
        calls++;
        const layer = originalAddText.call(comp.layers, text);
        if (calls === 1) {
            layer.property = function () { return null; };
            layer.remove = function () {
                const index = comp.layersList.indexOf(layer);
                if (index >= 0) comp.layersList.splice(index, 1);
            };
        }
        return layer;
    };

    ui.textInput.text = "first second third";
    ui.modeDropdown.selection = 1;
    ui.wordsInput.text = "1";
    ui.durationInput.text = "1";
    ui.generateButton.onClick();

    check("failed layer removed", comp.layersList.length, 2);
    check("numbering contiguous after failure", comp.layersList.map((layer) => layer.name), [
        "SUB_001", "SUB_002"
    ]);
}

// --- Timing failure still creates the layer but warns ---

{
    const app = createApp();
    const run = runPanel(app);
    const ui = run.panel._scControls;
    const comp = app.project.activeItem;
    const originalAddText = comp.layers.addText;

    comp.layers.addText = function (text) {
        const layer = originalAddText.call(comp.layers, text);
        Object.defineProperty(layer, "outPoint", {
            get: function () { return 0; },
            set: function () { throw new Error("timing locked"); }
        });
        return layer;
    };

    ui.textInput.text = "Hello";
    ui.generateButton.onClick();

    check("timing failure keeps layer", comp.layersList.length, 1);
    checkTrue("timing failure warns", run.dialogs.length === 1);
}

// --- Corrupt saved settings fall back to defaults without crashing ---

{
    const app = createApp();
    app.settings.saveSetting("SubtitleCraft", "settings", "{not valid json");
    const run = runPanel(app);
    check("corrupt settings fallback size", run.panel._scControls.sizeInput.text, "68");
}

if (failures) {
    console.error(`\n${failures} UI test(s) failed.`);
    process.exit(1);
}

console.log("\nAll mock-host UI tests passed.");
