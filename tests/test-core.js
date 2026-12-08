const fs = require("fs");
const vm = require("vm");
const path = require("path");

const file = path.join(__dirname, "..", "SubtitleCraft.jsx");
const code = fs.readFileSync(file, "utf8");

const sandbox = {
    module: { exports: {} },
    process: { versions: { node: "test" } },
    console
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

const api = sandbox.module.exports;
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

// Color parsing
check("parseColor #FFFFFF", api.parseColor("#FFFFFF"), [1, 1, 1]);
check("parseColor #fff", api.parseColor("#fff"), [1, 1, 1]);
check("parseColor #FF7626", api.parseColor("#FF7626"), [1, 118 / 255, 38 / 255]);
check("parseColor whitespace + 0x", api.parseColor("  0xFF7626  "), [1, 118 / 255, 38 / 255]);
check("parseColor invalid", api.parseColor("#GGGGGG"), null);
check("parseColor invalid length", api.parseColor("#FFFF"), null);

// Number parsing
checkClose("parseNumberText comma", api.parseNumberText("2,5"), 2.5);
checkClose("parseNumberText decimal comma", api.parseNumberText("1,5"), 1.5);
check("parseNumberText thousands", api.parseNumberText("1,000"), 1000);
checkTrue("parseNumberText invalid", isNaN(api.parseNumberText("2s")));
checkTrue("parseNumberText empty", isNaN(api.parseNumberText("")));

// SRT detection
const srtSample = [
    "1",
    "00:00:01,000 --> 00:00:03,500",
    "Hello world.",
    "",
    "2",
    "00:00:04,000 --> 00:00:06,000",
    "<i>Second</i>",
    "line",
    ""
].join("\r\n");

checkTrue("looksLikeSrt sample", api.looksLikeSrt(srtSample));
checkTrue("looksLikeSrt plain false", !api.looksLikeSrt("Hello world."));
check("parseSrt sample count", api.parseSrt(srtSample).length, 2);
checkClose("parseSrt first start", api.parseSrt(srtSample)[0].start, 1);
checkClose("parseSrt first end", api.parseSrt(srtSample)[0].end, 3.5);
check("parseSrt first text", api.parseSrt(srtSample)[0].text, "Hello world.");
check("parseSrt second text", api.parseSrt(srtSample)[1].text, "Second\nline");

const noBlankLines = [
    "1",
    "00:00:01,000 --> 00:00:02,000",
    "One",
    "2",
    "00:00:03,000 --> 00:00:04,000",
    "Two"
].join("\n");
check("parseSrt no blank lines", api.parseSrt(noBlankLines).length, 2);
check("parseSrt no blank lines text", api.parseSrt(noBlankLines)[1].text, "Two");

const dotMilliseconds = "\uFEFF1\r\n00:00:01.250 --> 00:00:02.750\r\nDot time\r\n";
const dotCues = api.parseSrt(dotMilliseconds);
check("parseSrt BOM/dot count", dotCues.length, 1);
checkClose("parseSrt dot start", dotCues[0].start, 1.25);
checkClose("parseSrt dot end", dotCues[0].end, 2.75);

const htmlEntities = "1\n00:00:01,000 --> 00:00:02,000\nA &amp; B<br>C &lt; D\n";
check("parseSrt entities/br", api.parseSrt(htmlEntities)[0].text, "A & B\nC < D");

// SRT fractions are read as a fraction of a second: ,5 and ,50 and ,500 = 500 ms.
checkClose(
    "parseSrt fraction ms",
    api.parseSrt("1\n00:00:01,50 --> 00:00:02,500\nX\n")[0].start,
    1.5
);

// Numeric entities, &apos; and astral code points
check(
    "parseSrt numeric entities",
    api.parseSrt("1\n00:00:01,000 --> 00:00:02,000\nIt&#8217;s &apos;fine&apos; &#128512;\n")[0].text,
    "It\u2019s 'fine' \uD83D\uDE00"
);

// Only known tags are removed; literal comparisons survive.
check(
    "parseSrt known tags only",
    api.parseSrt("1\n00:00:01,000 --> 00:00:02,000\n<i>Italic</i> 5 < 10 > 3\n")[0].text,
    "Italic 5 < 10 > 3"
);

// SRT helpers used for fallback and skipped-cue notices
check(
    "countSrtTimestampLines",
    api.countSrtTimestampLines("1\n00:00:01,000 --> 00:00:02,000\nA\n\n2\n00:00:03,000 --> 00:00:04,000\nB"),
    2
);
check(
    "stripSrtMarkup",
    api.stripSrtMarkup("Hello\n00:00:01,000 --> 00:00:02,000\nWorld"),
    "Hello\nWorld"
);
check(
    "stripSrtMarkup removes cue numbers",
    api.stripSrtMarkup("1\n00:00:01,000 --> 00:00:02,000\nWorld"),
    "World"
);
check(
    "stripSrtMarkup keeps numeric narration",
    api.stripSrtMarkup("1984\n00:00:01,000 --> 00:00:02,000\nBig Brother"),
    "1984\nBig Brother"
);
check(
    "stripSrtMarkup keeps non-sequential numbers",
    api.stripSrtMarkup("1\n00:00:01,000 --> 00:00:02,000\nA\n7\n00:00:03,000 --> 00:00:04,000\nB"),
    "A\n7\nB"
);

// A numeric cue text line is not mistaken for a cue number
const numericCue = [
    "1",
    "00:00:01,000 --> 00:00:02,000",
    "1984",
    "00:00:03,000 --> 00:00:04,000",
    "Next"
].join("\n");
check("parseSrt numeric cue text", api.parseSrt(numericCue).length, 2);
check("parseSrt numeric cue text value", api.parseSrt(numericCue)[0].text, "1984");
check("parseSrt numeric cue text next", api.parseSrt(numericCue)[1].text, "Next");

// Text splitting
check(
    "splitText sentences/maxWords",
    api.splitText("Hello world. This is a test! Third sentence?", 0, 2, 1),
    ["Hello world.", "This is", "a test!", "Third sentence?"]
);

check(
    "splitText words",
    api.splitText("one two three four five", 1, 3, 1),
    ["one two three", "four five"]
);

check(
    "splitText manual lines",
    api.splitText("Line one\n\nLine two\nLine three", 2, 6, 1),
    ["Line one", "Line two", "Line three"]
);

check(
    "splitIntoLines two",
    api.splitIntoLines("one two three four", 2),
    "one two\nthree four"
);

check(
    "splitText two lines",
    api.splitText("one two three four five six", 1, 6, 2),
    ["one two three\nfour five six"]
);

// Sentence splitting keeps decimals, abbreviations and initials together
check(
    "splitSentences decimal",
    api.splitSentences("The value is 3.5 seconds."),
    ["The value is 3.5 seconds."]
);
check(
    "splitSentences abbreviation",
    api.splitSentences("Mr. Smith arrived at 5 p.m. yesterday."),
    ["Mr. Smith arrived at 5 p.m. yesterday."]
);
check(
    "splitSentences no is not an abbreviation",
    api.splitSentences("I said no. She left."),
    ["I said no.", " She left."]
);
check(
    "splitSentences initials",
    api.splitSentences("J. K. Rowling wrote it."),
    ["J. K. Rowling wrote it."]
);
check(
    "splitSentences two sentences",
    api.splitSentences("First one. Second one!"),
    ["First one.", " Second one!"]
);
check(
    "splitText decimal",
    api.splitText("The value is 3.5 seconds.", 0, 6, 1),
    ["The value is 3.5 seconds."]
);

// Case conversion
check("applyCase upper", api.applyCase("Hello", 1), "HELLO");
check("applyCase lower", api.applyCase("Hello", 2), "hello");
check("applyCase title", api.applyCase("hello world\nDON'T STOP", 3), "Hello World\nDon't Stop");

// Text wrapping for dialogs
check(
    "wrapText words",
    api.wrapText("one two three four", 12),
    "one two\nthree four"
);
check(
    "wrapText preserves blank lines",
    api.wrapText("first line\n\nsecond line", 20),
    "first line\n\nsecond line"
);
check(
    "wrapText short line",
    api.wrapText("short", 20),
    "short"
);

// Presets
check("preset count", api.PRESET_NAMES.length, 7);
checkTrue("FireShip preset exists", !!api.PRESETS.FireShip);
checkTrue("all presets exist", api.PRESET_NAMES.every((name) => !!api.PRESETS[name]));

if (failures) {
    console.error(`\n${failures} test(s) failed.`);
    process.exit(1);
}

console.log("\nAll core tests passed.");
