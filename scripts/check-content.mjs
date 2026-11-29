import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { shuffle } from "../src/lib/quiz-utils.mjs";

const quiz = readFileSync("src/app/quiz.js", "utf8");
const knowledge = readFileSync("src/app/knowledge.js", "utf8");
const knowledgeArticles = [...knowledge.matchAll(/\\{(?:title|"title"):/g)];
assert.equal(knowledgeArticles.length, 18, "Expected 18 knowledge base articles");
assert.ok(knowledge.includes("Как скачать и установить заблокированную в России программу на Windows"), "Windows blocked-app guide must be present");
assert.ok(knowledge.includes("SmartScreen заблокировал запуск приложения"), "SmartScreen troubleshooting guide must be present");
assert.ok(!knowledge.includes("iPhone") && !knowledge.includes("Android"), "Knowledge instructions must remain PC-only");
console.log(`Knowledge checks passed: ${knowledgeArticles.length} Windows/PC troubleshooting articles.`);

const categories = [...quiz.matchAll(/\{category:"([^"]+)",questions:\[/g)].map((m) => m[1]);
const groups = quiz.split(/\{category:"[^"]+",questions:\[/).slice(1);
const questionPattern = /^\["([^"]+)",\["([^"]+)","([^"]+)","([^"]+)"\],(\d)\],?$/gm;
assert.equal(categories.length, 7, "Expected exactly 7 quiz categories");
assert.equal(new Set(categories).size, 7, "Quiz category names must be unique");
let total = 0;
for (let i = 0; i < groups.length; i++) {
  const questions = [...groups[i].matchAll(questionPattern)];
  assert.equal(questions.length, 7, `Category ${categories[i]} must contain 7 questions`);
  for (const q of questions) {
    const options = q.slice(2, 5);
    assert.equal(options.length, 3, "Each question must have 3 options");
    assert.equal(new Set(options).size, 3, "Answer options must be unique");
    assert.ok(Number(q[5]) >= 0 && Number(q[5]) < 3, "Correct answer index must be valid");
    const lengths = options.map((x) => x.length);
    assert.ok(Math.max(...lengths) / Math.min(...lengths) <= 1.7, `Answer options are visibly unbalanced: ${q[1]}`);
    total++;
  }
}
assert.equal(total, 49, "Expected exactly 49 quiz questions");

const manifest = JSON.parse(readFileSync("src/app/manifest.webmanifest", "utf8"));
assert.equal(manifest.display, "standalone", "PWA must use standalone display mode");
assert.ok(manifest.icons?.length, "PWA manifest must define an icon");
readFileSync("public/sw.js", "utf8");
readFileSync("public/icon.svg", "utf8");

console.log(`Content checks passed: ${categories.length} categories, ${total} questions, balanced options, PWA assets present.`);

const sample = [{ correct: true }, { correct: false }, { correct: false }];
const positions = [0, 0, 0];
for (let i = 0; i < 9000; i++) {
  const shuffled = shuffle(sample);
  assert.equal(shuffled.filter((item) => item.correct).length, 1, "Shuffle must preserve the correct answer");
  positions[shuffled.findIndex((item) => item.correct)]++;
}
assert.ok(positions.every((count) => count > 2400 && count < 3600), `Correct answer distribution is biased: ${positions.join(", ")}`);
assert.equal(sample[0].correct, true, "Shuffle must not mutate source options");
console.log(`Shuffle distribution check passed: ${positions.join(" / ")}.`);
