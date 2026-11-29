import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { KNOWLEDGE } from "../../knowledge";

const SYNONYMS = {
  "не работает": ["ошибка", "не запускается", "не открывается", "сбой"],
  "заблокирован": ["недоступен", "блокировка", "ограничен"],
  "скачать": ["загрузка", "download", "установщик"],
  "впн": ["vpn", "туннель"],
  "дискорд": ["discord"],
  "стим": ["steam"],
  "микрофон": ["гарнитура", "звук", "голос"],
  "синий экран": ["bsod", "краш", "сбой", "stop code"],
  "интернет": ["сеть", "подключение", "соединение", "dns"],
  "драйвер": ["видеокарта", "устройство"],
  "faceit": ["фейсит", "античит", "faceit ac", "anti-cheat"],
  "античит": ["faceit", "anti-cheat", "ac"],
  "secure boot": ["безопасная загрузка", "uefi", "bios"],
  "tpm": ["tpm 2.0", "intel ptt", "amd ftpm"],
  "cs2": ["counter strike", "counter-strike", "кс2", "кc"],
  "вылетает": ["краш", "crash", "зависает"],
  "нет сигнала": ["no signal", "монитор", "hdmi", "displayport"],
  "нет звука": ["микрофон", "наушники", "гарнитура", "audio"],
  "ошибка диска": ["disk write error", "запись на диск", "хранилище"]
};

function normalize(value) {
  return String(value || "").toLowerCase().replace(/ё/g, "е").replace(/[^а-яa-z0-9]+/g, " ").trim();
}

function expandTerms(question) {
  const normalized = normalize(question);
  const base = normalized.split(/\s+/).filter((x) => x.length > 2);
  const expanded = new Set(base);
  for (const [key, synonyms] of Object.entries(SYNONYMS)) {
    const normalizedKey = normalize(key);
    if (normalized.includes(normalizedKey)) {
      for (const synonym of synonyms) {
        for (const term of normalize(synonym).split(/\s+/)) if (term.length > 2) expanded.add(term);
      }
    }
    if (synonyms.some((word) => normalized.includes(normalize(word)))) {
      for (const term of normalizedKey.split(/\s+/)) if (term.length > 2) expanded.add(term);
    }
  }
  return [...expanded];
}

async function loadKnowledge() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return KNOWLEDGE;

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data, error } = await supabase
      .from("knowledge_articles")
      .select("title,category,body,tags")
      .eq("published", true)
      .is("club_id", null)
      .limit(500);

    if (error || !data?.length) return KNOWLEDGE;

    const combined = [...data, ...KNOWLEDGE];
    const seen = new Set();
    return combined.filter((item) => {
      const key = normalize(item.title);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  } catch {
    return KNOWLEDGE;
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const question = String(body?.message || "").trim().slice(0, 1200);
    if (!question) return NextResponse.json({ error: "Введите описание проблемы." }, { status: 400 });

    const knowledge = await loadKnowledge();
    const terms = expandTerms(question);
    const normalizedQuestion = normalize(question);

    const matches = knowledge.map((item) => {
      const tags = Array.isArray(item.tags) ? item.tags.join(" ") : "";
      const titleTags = normalize([item.title, item.category, tags].join(" "));
      const articleBody = normalize(item.body);
      const score = terms.reduce((total, term) => {
        const inTitleTags = titleTags.includes(term);
        const inBody = articleBody.includes(term);
        return total + (inTitleTags ? 4 : 0) + (inBody ? 1 : 0);
      }, 0) + (normalizedQuestion.includes(normalize(item.title)) ? 8 : 0);
      return { ...item, score };
    }).filter((item) => item.score >= 4).sort((a, b) => b.score - a.score);

    const bestScore = matches[0]?.score || 0;
    const relevant = matches
      .filter((item) => item.score >= Math.max(4, bestScore - 3))
      .slice(0, 4);

    if (!relevant.length) return NextResponse.json({
      mode: "knowledge",
      answer: "Пока не нашёл достаточно точную статью. Уточните название программы или устройства, версию Windows, точный код или текст ошибки и на каком шаге возникает проблема: загрузка, установка, запуск, подключение или матч. Не отключайте защиту Windows, не меняйте настройки BIOS наугад и не скачивайте DLL или исправления с неизвестных сайтов.",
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
