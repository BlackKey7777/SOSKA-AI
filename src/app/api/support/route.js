import { NextResponse } from "next/server";
import { KNOWLEDGE } from "../../knowledge";

const SYNONYMS = {
  "не работает": ["ошибка", "не запускается", "не открывается"],
  "заблокирован": ["недоступен", "блокировка", "ограничен"],
  "скачать": ["загрузка", "download", "установщик"],
  "впн": ["vpn", "туннель"],
  "дискорд": ["discord"],
  "стим": ["steam"],
  "микрофон": ["гарнитура", "звук", "голос"],
  "синий экран": ["bsod", "краш", "сбой"],
  "интернет": ["сеть", "подключение", "соединение"],
  "драйвер": ["видеокарта", "устройство"]
};

function normalize(value) {
  return String(value || "").toLowerCase().replace(/ё/g, "е").replace(/[^а-яa-z0-9]+/g, " ").trim();
}

function expandTerms(question) {
  const base = normalize(question).split(/\s+/).filter((x) => x.length > 2);
  const expanded = new Set(base);
  for (const [key, synonyms] of Object.entries(SYNONYMS)) {
    const normalizedKey = normalize(key);
    if (normalize(question).includes(normalizedKey)) {
      for (const synonym of synonyms) expanded.add(normalize(synonym));
    }
    if (synonyms.some((word) => base.includes(normalize(word)))) expanded.add(normalizedKey);
  }
  return [...expanded];
}

export async function POST(request) {
  try {
    const body = await request.json();
    const question = String(body?.message || "").trim().slice(0, 1200);
    if (!question) return NextResponse.json({ error: "Введите описание проблемы." }, { status: 400 });

    const terms = expandTerms(question);
    const normalizedQuestion = normalize(question);
    const matches = KNOWLEDGE.map((item) => {
      const titleTags = normalize(item.title + " " + item.category + " " + item.tags.join(" "));
      const articleBody = normalize(item.body);
      const score = terms.reduce((total, term) => {
        const inTitleTags = titleTags.includes(term);
        const inBody = articleBody.includes(term);
        return total + (inTitleTags ? 3 : 0) + (inBody ? 1 : 0);
      }, 0) + (normalizedQuestion.includes(normalize(item.title)) ? 5 : 0);
      return { ...item, score };
    }).filter((item) => item.score >= 3).sort((a, b) => b.score - a.score);

    const bestScore = matches[0]?.score || 0;
    const relevant = matches.filter((item) => item.score >= Math.max(3, bestScore - 2)).slice(0, 3);

    if (!relevant.length) return NextResponse.json({
      mode: "knowledge",
      answer: "Пока не нашёл достаточно точную статью. Уточните название программы или устройства, версию Windows, точный текст ошибки и на каком шаге возникает проблема: сайт, загрузка, установка, запуск или подключение. Не отключайте защиту Windows и не скачивайте файлы с неизвестных сайтов.",
      sources: []
    });

    return NextResponse.json({
      mode: "knowledge",
      answer: relevant.map((item) => item.title + "\n" + item.body).join("\n\n"),
      sources: relevant.map(({ title, category }) => ({ title, category }))
    });
  } catch {
    return NextResponse.json({ error: "Не удалось обработать запрос." }, { status: 400 });
  }
}
