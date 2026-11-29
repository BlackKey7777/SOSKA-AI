import { NextResponse } from "next/server";
import { KNOWLEDGE } from "../../knowledge";

export async function POST(request) {
  try {
    const body = await request.json();
    const question = String(body?.message || "").trim().slice(0, 1200);
    if (!question) return NextResponse.json({ error: "Введите описание проблемы." }, { status: 400 });
    const terms = question.toLowerCase().split(/[^а-яёa-z0-9]+/).filter(x => x.length > 2);
    const matches = KNOWLEDGE.map(item => ({
      ...item,
      score: terms.reduce((n, term) => n + ((item.title + " " + item.category + " " + item.tags.join(" ") + " " + item.body).toLowerCase().includes(term) ? 1 : 0), 0)
    })).filter(x => x.score > 0).sort((a,b) => b.score - a.score);
    const maxScore = matches[0]?.score || 0;
    const relevant = matches.filter(x => x.score >= Math.max(2, maxScore - 1)).slice(0,2);
    if (!relevant.length) return NextResponse.json({
      mode: "knowledge",
      answer: "В базе знаний нет точного совпадения. Уточните модель устройства, текст ошибки и затронут ли один ПК или весь клуб. Не отключайте защиту и не меняйте сетевые настройки без согласования.",
      sources: []
    });
    return NextResponse.json({
      mode: "knowledge",
      answer: relevant.map(x => x.title + "\n" + x.body).join("\n\n"),
      sources: relevant.map(x => ({ title: x.title, category: x.category }))
    });
  } catch {
    return NextResponse.json({ error: "Не удалось обработать запрос." }, { status: 400 });
  }
}
