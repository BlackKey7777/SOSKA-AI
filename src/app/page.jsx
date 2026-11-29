"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase } from "../lib/supabase";
import { QUIZ } from "./quiz";
import { KNOWLEDGE } from "./knowledge";

const NAV = [
  ["overview","Обзор","⌂"],["academy","Академия","▤"],["support","AI-поддержка","✳"],["club","Мой клуб","◈"],["profile","Профиль","◎"]
];
const shuffle = (items) => {
  const a=[...items];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
};
const initials = (s="S") => s.slice(0,1).toUpperCase();

export default function Home(){
  const supabase = useMemo(()=>getSupabase(),[]);
  const [session,setSession]=useState(null);
  const [profile,setProfile]=useState(null);
  const [club,setClub]=useState(null);
  const [members,setMembers]=useState([]);
  const [courses,setCourses]=useState([]);
  const [progress,setProgress]=useState([]);
  const [articles,setArticles]=useState([]);
  const [section,setSection]=useState("overview");
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState("");
  const [authMode,setAuthMode]=useState("login");
  const [authEmail,setAuthEmail]=useState("");
  const [authPassword,setAuthPassword]=useState("");
  const [authName,setAuthName]=useState("");
  const [busy,setBusy]=useState(false);
  const [clubName,setClubName]=useState("");
  const [inviteId,setInviteId]=useState("");
  const [courseOpen,setCourseOpen]=useState(null);
  const [lessonOpen,setLessonOpen]=useState(null);
  const [query,setQuery]=useState("");
  const [messages,setMessages]=useState([{role:"assistant",content:"Привет! Опиши проблему с рабочим местом, сетью, Windows или игрой. Я сначала проверю базу знаний и предложу безопасные шаги диагностики."}]);
  const [questionSet,setQuestionSet]=useState([]);
  const [quizIndex,setQuizIndex]=useState(0);
  const [selected,setSelected]=useState(null);
  const [quizAnswers,setQuizAnswers]=useState([]);
  const [quizResult,setQuizResult]=useState(null);
  const [installPrompt,setInstallPrompt]=useState(null);
  const [mobileMenu,setMobileMenu]=useState(false);

  const notify=(s)=>{setNotice(s);window.setTimeout(()=>setNotice(""),4200);};

  const loadWorkspace=useCallback(async (user)=>{
    if(!supabase||!user)return;
    const [p,c,m,co,pr,k]=await Promise.all([
      supabase.from("profiles").select("*").eq("id",user.id).maybeSingle(),
      supabase.from("club_members").select("club_id,role,clubs(id,name,created_at)").eq("user_id",user.id).limit(1).maybeSingle(),
      supabase.from("club_members").select("id,user_id,role,profiles(display_name,public_id)").limit(100),
      supabase.from("courses").select("id,slug,title,description,category,level,duration_minutes,lessons(id,position,title,content,quiz)").eq("published",true).order("title"),
      supabase.from("course_progress").select("*").eq("user_id",user.id),
      supabase.from("knowledge_articles").select("id,title,category,body,tags").eq("published",true)
    ]);
    let profileRow=p.data;
    if(!profileRow){
      const {data:createdProfile}=await supabase.from("profiles").insert({
        id:user.id,
        display_name:user.user_metadata?.display_name||user.email?.split("@")[0]||"Участник"
      }).select("*").single();
      profileRow=createdProfile||null;
    }
    if(profileRow)setProfile(profileRow);
    if(c.data?.clubs){setClub(c.data.clubs);setMembers((m.data||[]).filter(x=>x.club_id===c.data.club_id));}
    else {setClub(null);setMembers([]);}
    if(co.data)setCourses(co.data.map(x=>({...x,lessons:(x.lessons||[]).sort((a,b)=>a.position-b.position)})));
    if(pr.data)setProgress(pr.data);
    if(k.data)setArticles(k.data);
  },[supabase]);

  useEffect(()=>{
    if(!supabase){setLoading(false);return;}
    let alive=true;
    supabase.auth.getSession().then(({data})=>{if(!alive)return;setSession(data.session);if(data.session)loadWorkspace(data.session.user).finally(()=>setLoading(false));else setLoading(false);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);if(next)loadWorkspace(next.user);else{setProfile(null);setClub(null);setCourses([]);setProgress([]);}});
    if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
    const onInstall=(e)=>{e.preventDefault();setInstallPrompt(e);};
    window.addEventListener("beforeinstallprompt",onInstall);
    return ()=>{alive=false;subscription.unsubscribe();window.removeEventListener("beforeinstallprompt",onInstall);};
  },[supabase,loadWorkspace]);

  const signIn=async(e)=>{
    e.preventDefault();if(!supabase)return notify("Не заданы параметры Supabase в окружении.");
    setBusy(true);
    const result=authMode==="signup"
      ? await supabase.auth.signUp({email:authEmail,password:authPassword,options:{data:{display_name:authName}}})
      : await supabase.auth.signInWithPassword({email:authEmail,password:authPassword});
    setBusy(false);
    if(result.error)return notify(result.error.message);
    if(authMode==="signup"&&!result.data.session)notify("Аккаунт создан. Подтверди почту по ссылке из письма, затем войди.");
    else notify(authMode==="signup"?"Аккаунт создан.":"Вход выполнен.");
  };
  const signOut=async()=>{await supabase?.auth.signOut();setSection("overview");notify("Вы вышли из аккаунта.");};

  const createClub=async(e)=>{
    e.preventDefault();if(!clubName.trim())return;
    setBusy(true);const {data,error}=await supabase.rpc("create_club",{p_name:clubName.trim()});setBusy(false);
    if(error)return notify(error.message);
    setClubName("");await loadWorkspace(session.user);notify("Клуб создан.");
  };
  const inviteMember=async(e)=>{
    e.preventDefault();if(!club||!inviteId.trim())return;
    setBusy(true);const {error}=await supabase.rpc("invite_club_member_by_id",{p_club_id:club.id,p_public_id:inviteId.trim()});setBusy(false);
    if(error)return notify(error.message);
    setInviteId("");await loadWorkspace(session.user);notify("Сотрудник добавлен.");
  };

  const getCourseProgress=(courseId)=>progress.find(p=>p.course_id===courseId);
  const finishLesson=async(course,lesson)=>{
    if(!session)return notify("Войди, чтобы сохранять прогресс.");
    const old=getCourseProgress(course.id);
    const done=[...new Set([...(old?.completed_lessons||[]),lesson.id])];
    const complete=done.length>=course.lessons.length;
    let result;
    if(old)result=await supabase.from("course_progress").update({completed_lessons:done,completed:complete,updated_at:new Date().toISOString()}).eq("id",old.id);
    else result=await supabase.from("course_progress").insert({user_id:session.user.id,course_id:course.id,completed_lessons:done,completed:complete});
    if(result.error)return notify(result.error.message);
    await loadWorkspace(session.user);notify(complete?"Курс завершён. Отличная работа!":"Урок отмечен как пройденный.");
    setLessonOpen(null);
  };

  const startQuiz=(category)=>{
    const source=QUIZ.find(x=>x.category===category)||QUIZ[0];
    const all=source.questions.map(([question,options,answer],i)=>({id:i,question,options:shuffle(options.map((text,index)=>({text,correct:index===answer}))) }));
    setQuestionSet(shuffle(all));setQuizIndex(0);setSelected(null);setQuizAnswers([]);setQuizResult(null);
  };
  const answerQuestion=()=>{
    if(selected===null)return;
    const q=questionSet[quizIndex];const next=[...quizAnswers,{question:q.question,selected:q.options[selected].text,correct:q.options[selected].correct}];
    setQuizAnswers(next);
    if(quizIndex+1<questionSet.length){setQuizIndex(quizIndex+1);setSelected(null);}
    else{
      const score=next.filter(a=>a.correct).length;
      setQuizResult({score,total:next.length,answers:next});
      if(session&&club) supabase.from("academy_quiz_attempts").insert({user_id:session.user.id,club_id:club.id,topic:QUIZ.find(x=>x.questions.some(q=>q[0]===questionSet[0].question))?.category||"Общий тест",score,total:next.length,answers:next,passed:score/next.length>=0.7}).then(({error})=>{if(error)notify("Результат показан, но не сохранён: "+error.message);});
    }
  };

  const answerSupport=async(e)=>{
    e.preventDefault();const text=query.trim();if(!text)return;
    setMessages(prev=>[...prev,{role:"user",content:text}]);setQuery("");
    const pool=[...articles,...KNOWLEDGE];
    const words=text.toLowerCase().split(/[^а-яёa-z0-9]+/).filter(w=>w.length>2);
    const ranked=pool.map(a=>({...a,rank:words.reduce((n,w)=>n+((a.title+" "+a.category+" "+(a.tags||[]).join(" ")+" "+a.body).toLowerCase().includes(w)?1:0),0)})).sort((a,b)=>b.rank-a.rank);
    const best=ranked.filter(x=>x.rank>0).slice(0,2);
    let response=best.length
      ? "Нашёл подходящие материалы в базе знаний:\n\n"+best.map(a=>"**"+a.title+"**\n"+a.body).join("\n\n---\n\n")+"\n\nЕсли проблема сохраняется, зафиксируй код ошибки и передай её ответственному технику."
      : "В текущей базе знаний нет точного совпадения. Уточни модель устройства, текст ошибки и затронуто одно рабочее место или весь клуб. Не отключай защиту и не меняй сетевые настройки клуба без согласования.";
    setTimeout(()=>setMessages(prev=>[...prev,{role:"assistant",content:response}]),220);
    if(session&&club){
      const {data:thread,error}=await supabase.from("support_threads").insert({club_id:club.id,opened_by:session.user.id,subject:text.slice(0,120),status:"open",priority:"normal"}).select("id").single();
      if(!error&&thread)await supabase.from("support_messages").insert({thread_id:thread.id,user_id:session.user.id,role:"user",content:text});
    }
  };

  const openCount=progress.reduce((n,p)=>n+(p.completed?1:0),0);
  const totalLessons=courses.reduce((n,c)=>n+c.lessons.length,0);
  const doneLessons=progress.reduce((n,p)=>n+(p.completed_lessons||[]).length,0);
  const activeSection=section;
  const coursePercent=(c)=>Math.round(((getCourseProgress(c.id)?.completed_lessons||[]).length/Math.max(c.lessons.length,1))*100);

  if(loading)return <main className="loading-screen"><div className="brand-mark">S</div><div className="loader-line"/><span>Загружаем SOSKA AI</span></main>;
  if(!session)return <main className="auth-page"><div className="auth-glow"/><div className="auth-card">
    <div className="brand-lockup"><div className="brand-mark">S</div><div><b>SOSKA AI</b><small>CLUB OPERATIONS</small></div></div>
    <div className="auth-kicker">ПЛАТФОРМА ДЛЯ КОМПЬЮТЕРНЫХ КЛУБОВ</div><h1>{authMode==="login"?"С возвращением.":"Создай аккаунт."}</h1><p className="muted">{authMode==="login"?"Войди, чтобы управлять клубом и обучаться.":"Один аккаунт для поддержки, команды и академии."}</p>
    <form onSubmit={signIn} className="stack-form">
      {authMode==="signup"&&<label>Имя<input value={authName} onChange={e=>setAuthName(e.target.value)} placeholder="Как к тебе обращаться" required/></label>}
      <label>Почта<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required/></label>
      <label>Пароль<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Минимум 6 символов" minLength={6} autoComplete={authMode==="login"?"current-password":"new-password"} required/></label>
      <button className="primary-btn full" disabled={busy}>{busy?"Подожди…":authMode==="login"?"Войти в систему":"Создать аккаунт"}</button>
    </form>
    <button className="text-btn" onClick={()=>setAuthMode(authMode==="login"?"signup":"login")}>{authMode==="login"?"Нет аккаунта? Зарегистрироваться":"Уже есть аккаунт? Войти"}</button>
    <div className="auth-foot">Защищённая авторизация · Supabase</div>
  </div></main>;

  return <main className="app-shell">
    <aside className={"sidebar "+(mobileMenu?"mobile-open":"")}>
      <div className="brand-lockup"><div className="brand-mark">S</div><div><b>SOSKA AI</b><small>CLUB OPERATIONS</small></div></div>
      <div className="side-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
      <nav>{NAV.map(([id,label,icon])=><button key={id} className={"nav-item "+(section===id?"active":"")} onClick={()=>{setSection(id);setMobileMenu(false);}}><span className="nav-icon">{icon}</span>{label}{id==="support"&&<i className="nav-dot"/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="club-mini"><div className="club-avatar">{club?initials(club.name):"＋"}</div><div><b>{club?.name||"Клуб не выбран"}</b><small>{club?"Командное пространство":"Создай своё пространство"}</small></div></div><button className="user-mini" onClick={()=>setSection("profile")}><div className="user-avatar">{initials(profile?.display_name||session.user.email)}</div><span><b>{profile?.display_name||session.user.email.split("@")[0]}</b><small>Мой аккаунт</small></span><span className="more">···</span></button></div>
    </aside>
    <section className="main-panel">
      <header className="topbar"><button className="mobile-toggle" onClick={()=>setMobileMenu(!mobileMenu)}>☰</button><div className="breadcrumb">SOSKA AI <span>/</span> {NAV.find(x=>x[0]===section)?.[1]||"Обзор"}</div><div className="top-actions">{installPrompt&&<button className="install-btn" onClick={async()=>{installPrompt.prompt();await installPrompt.userChoice;setInstallPrompt(null);}}>↓ Установить</button>}<span className="status-pill"><i/> Система активна</span><button className="top-avatar" onClick={()=>setSection("profile")}>{initials(profile?.display_name||session.user.email)}</button></div></header>
      <div className="content-area">
        {section==="overview"&&<div className="page-enter">
          <div className="welcome-row"><div><div className="eyebrow">ПАНЕЛЬ УПРАВЛЕНИЯ</div><h1>Рабочее пространство<span className="accent-dot">.</span></h1><p className="muted">Всё необходимое для стабильной работы клуба — в одном месте.</p></div><div className="date-chip">{new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"long",weekday:"short"}).format(new Date())}</div></div>
          <div className="hero-card"><div className="hero-copy"><span className="hero-tag">SOSKA INTELLIGENCE</span><h2>Команда работает.<br/><em>Клуб развивается.</em></h2><p>Обучай сотрудников, решай технические вопросы и держи процессы под контролем.</p><button className="hero-button" onClick={()=>setSection("academy")}>Открыть академию <span>↗</span></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="core-logo">S<span>✳</span></div><div className="float-card float-top">AI SUPPORT <b>ONLINE</b></div><div className="float-card float-bottom">ACADEMY <b>{courses.length||6} COURSES</b></div></div></div>
          <div className="stats-grid"><div className="stat-card"><div className="stat-top"><span>КУРСЫ ЗАВЕРШЕНЫ</span><span className="stat-icon">▤</span></div><strong>{openCount}<small>/{courses.length}</small></strong><div className="stat-foot"><div className="mini-track"><i style={{width:(courses.length?openCount/courses.length*100:0)+"%"}}/></div><span>{courses.length?Math.round(openCount/courses.length*100):0}%</span></div></div><div className="stat-card"><div className="stat-top"><span>УРОКИ ПРОЙДЕНЫ</span><span className="stat-icon">✓</span></div><strong>{doneLessons}<small>/{totalLessons||12}</small></strong><div className="stat-foot"><div className="mini-track"><i style={{width:(totalLessons?doneLessons/totalLessons*100:0)+"%"}}/></div><span>{totalLessons?Math.round(doneLessons/totalLessons*100):0}%</span></div></div><div className="stat-card"><div className="stat-top"><span>КОМАНДА</span><span className="stat-icon">◈</span></div><strong>{members.length}<small> участ.</small></strong><div className="stat-note">{club?"Участники клуба":"Создай клуб, чтобы пригласить команду"}</div></div></div>
          <div className="section-heading"><div><div className="eyebrow">БЫСТРЫЙ ДОСТУП</div><h2>Что будем делать?</h2></div></div>
          <div className="quick-grid"><button className="quick-card" onClick={()=>setSection("support")}><span className="quick-icon purple">✳</span><b>Решить проблему</b><small>Диагностика ПК, сети и игр</small><span className="quick-arrow">↗</span></button><button className="quick-card" onClick={()=>setSection("academy")}><span className="quick-icon green">▤</span><b>Обучить команду</b><small>Курсы и проверка знаний</small><span className="quick-arrow">↗</span></button><button className="quick-card" onClick={()=>setSection("club")}><span className="quick-icon orange">◈</span><b>Управление клубом</b><small>Участники и приглашения</small><span className="quick-arrow">↗</span></button></div>
        </div>}

        {section==="academy"&&<div className="page-enter"><div className="eyebrow">STAFF ACADEMY</div><div className="welcome-row"><div><h1>Академия<span className="accent-dot">.</span></h1><p className="muted">Практические навыки для уверенной работы в компьютерном клубе.</p></div><div className="academy-total"><b>{courses.length}</b><span>курсов доступно</span></div></div>
          <div className="academy-banner"><div><span className="hero-tag">ТВОЙ ПРОГРЕСС</span><h2>{doneLessons} из {totalLessons||12} уроков</h2><p>Продолжай обучение с того места, где остановился.</p></div><div className="big-progress"><div className="progress-ring" style={{"--progress":(totalLessons?doneLessons/totalLessons*100:0)+"%"}}><b>{totalLessons?Math.round(doneLessons/totalLessons*100):0}<small>%</small></b></div></div></div>
          <div className="section-heading"><div><div className="eyebrow">ОБУЧЕНИЕ</div><h2>Все курсы</h2></div><span className="muted small">{courses.length} программ</span></div>
          {courses.length===0?<div className="empty-state"><b>Курсы загружаются</b><p>Проверь подключение к базе данных и доступ аккаунта.</p></div>:<div className="courses-grid">{courses.map((c,i)=><article className="course-card" key={c.id}><div className={"course-cover cover-"+(i%6)}><span>{c.category}</span><b>{String(i+1).padStart(2,"0")}</b><div className="cover-glyph">{["⌘","⌁","◉","▣","⌬","✳"][i%6]}</div></div><div className="course-info"><div className="course-meta"><span>{c.level}</span><span>◷ {c.duration_minutes} мин</span></div><h3>{c.title}</h3><p>{c.description}</p><div className="course-progress-label"><span>{(getCourseProgress(c.id)?.completed_lessons||[]).length} / {c.lessons.length} уроков</span><b>{coursePercent(c)}%</b></div><div className="mini-track"><i style={{width:coursePercent(c)+"%"}}/></div><button className="outline-btn full" onClick={()=>setCourseOpen(c)}>Открыть курс <span>↗</span></button></div></article>)}</div>}
          <div className="section-heading quiz-heading"><div><div className="eyebrow">ПРОВЕРКА ЗНАНИЙ</div><h2>Тестирование</h2></div><span className="muted small">49 вопросов · 7 направлений</span></div>
          {quizResult?<div className="quiz-result"><div className="result-score">{Math.round(quizResult.score/quizResult.total*100)}<small>%</small></div><div><h3>{quizResult.score>=Math.ceil(quizResult.total*.7)?"Тест пройден":"Есть что повторить"}</h3><p>Правильных ответов: {quizResult.score} из {quizResult.total}</p><button className="outline-btn" onClick={()=>setQuizResult(null)}>Вернуться к темам</button></div></div>:questionSet.length>0?<div className="quiz-box"><div className="quiz-progress"><span>ВОПРОС {quizIndex+1} / {questionSet.length}</span><div className="mini-track"><i style={{width:((quizIndex+1)/questionSet.length*100)+"%"}}/></div></div><h3>{questionSet[quizIndex].question}</h3><div className="answer-list">{questionSet[quizIndex].options.map((o,i)=><button key={o.text} className={"answer-option "+(selected===i?"chosen":"")} onClick={()=>setSelected(i)}><span className="answer-letter">{String.fromCharCode(65+i)}</span>{o.text}</button>)}</div><button className="primary-btn" disabled={selected===null} onClick={answerQuestion}>{quizIndex+1===questionSet.length?"Завершить тест":"Следующий вопрос"} <span>→</span></button></div>:<div className="quiz-categories">{QUIZ.map((q,i)=><button className="quiz-category" key={q.category} onClick={()=>startQuiz(q.category)}><span className="category-num">0{i+1}</span><b>{q.category}</b><small>7 вопросов · ~3 мин</small><span className="quick-arrow">↗</span></button>)}</div>}
        </div>}

        {section==="support"&&<div className="page-enter"><div className="eyebrow">SOSKA INTELLIGENCE</div><h1>AI-поддержка<span className="accent-dot">.</span></h1><p className="muted">Техническая база знаний и пошаговая диагностика оборудования клуба.</p><div className="support-layout"><div className="chat-card"><div className="chat-header"><div className="assistant-avatar">✳</div><div><b>SOSKA Assistant</b><small><i/> База знаний активна</small></div><span className="mode-tag">KNOWLEDGE MODE</span></div><div className="chat-messages">{messages.map((m,i)=><div className={"message "+m.role} key={i}><div className="message-avatar">{m.role==="assistant"?"S":initials(profile?.display_name||"Я")}</div><div className="message-bubble">{m.content.split("\n").map((line,j)=><p key={j}>{line.replace(/\*\*/g,"")}</p>)}</div></div>)}</div><form className="chat-input" onSubmit={answerSupport}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Опиши проблему или вставь текст ошибки…"/><button className="send-btn" disabled={!query.trim()}>↑</button></form><div className="chat-disclaimer">Ответы формируются по внутренней базе знаний. Критичные инциденты передавай ответственному технику.</div></div><aside className="support-side"><div className="side-card"><div className="eyebrow">ПОПУЛЯРНЫЕ ТЕМЫ</div>{["ПК не включается","Нет интернета","Игра не запускается","Ошибки Windows"].map((x,i)=><button className="topic-link" key={x} onClick={()=>{setQuery(x);}}><span>{["▣","⌁","◉","⌘"][i]}</span>{x}<b>↗</b></button>)}</div><div className="side-card safe-card"><span className="safe-icon">✓</span><b>Безопасность прежде всего</b><p>Не вскрывай блок питания, не отключай защиту Windows и не меняй настройки сети без согласования.</p></div></aside></div></div>}

        {section==="club"&&<div className="page-enter"><div className="eyebrow">TEAM WORKSPACE</div><h1>Мой клуб<span className="accent-dot">.</span></h1><p className="muted">Создай пространство и управляй доступом сотрудников.</p>{!club?<div className="club-create-card"><div className="create-symbol">◈</div><h2>У тебя пока нет клуба</h2><p>Создай клуб, чтобы приглашать сотрудников по их четырёхзначному ID, сохранять результаты тестов и вести обращения.</p><form onSubmit={createClub} className="inline-form"><input value={clubName} onChange={e=>setClubName(e.target.value)} placeholder="Название клуба" maxLength={120} required/><button className="primary-btn" disabled={busy}>Создать клуб</button></form></div>:<><div className="club-overview"><div className="club-avatar large">{initials(club.name)}</div><div><span className="eyebrow">АКТИВНОЕ ПРОСТРАНСТВО</span><h2>{club.name}</h2><p className="muted">{members.length} участников</p></div><span className="role-pill">{members.find(m=>m.user_id===session.user.id)?.role||"Участник"}</span></div><div className="section-heading"><div><div className="eyebrow">УПРАВЛЕНИЕ ДОСТУПОМ</div><h2>Команда клуба</h2></div></div><div className="member-list">{members.map(m=><div className="member-row" key={m.id}><div className="user-avatar">{initials(m.profiles?.display_name||"U")}</div><div><b>{m.profiles?.display_name||"Участник"}</b><small>ID: {m.profiles?.public_id||"—"}</small></div><span className="role-pill">{m.role}</span></div>)}</div>{["owner","admin"].includes(members.find(m=>m.user_id===session.user.id)?.role)&&<form onSubmit={inviteMember} className="invite-card"><div><b>Пригласить сотрудника</b><p className="muted">Введи его публичный ID из профиля.</p></div><div className="inline-form"><input value={inviteId} onChange={e=>setInviteId(e.target.value.replace(/\D/g,"").slice(0,4))} placeholder="0000" inputMode="numeric" maxLength={4}/><button className="primary-btn" disabled={busy||inviteId.length!==4}>Добавить</button></div></form>}</>}</div>}

        {section==="profile"&&<div className="page-enter"><div className="eyebrow">ACCOUNT SETTINGS</div><h1>Профиль<span className="accent-dot">.</span></h1><div className="profile-card"><div className="profile-avatar">{initials(profile?.display_name||session.user.email)}</div><div><h2>{profile?.display_name||session.user.email.split("@")[0]}</h2><p className="muted">{session.user.email}</p><span className="role-pill">АККАУНТ АКТИВЕН</span></div></div><div className="settings-card"><div><b>Публичный ID</b><p className="muted">Используется для приглашения в клуб.</p></div><div className="public-id">{profile?.public_id||"—"}</div></div><div className="settings-card"><div><b>Обучение</b><p className="muted">Завершено {doneLessons} из {totalLessons||12} уроков.</p></div><span className="role-pill">{totalLessons?Math.round(doneLessons/totalLessons*100):0}%</span></div><button className="danger-btn" onClick={signOut}>Выйти из аккаунта</button><div className="install-help"><b>Установить приложение на iPhone</b><p>Открой сайт в Safari → нажми «Поделиться» → «На экран Домой». После установки SOSKA AI будет открываться в отдельном окне.</p></div></div>}
      </div>
      <footer className="app-footer"><span>© 2026 SOSKA AI</span><span>BUILT FOR CLUB TEAMS</span></footer>
    </section>
    {courseOpen&&<div className="modal-backdrop" onClick={()=>setCourseOpen(null)}><div className="course-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setCourseOpen(null)}>×</button><span className="eyebrow">{courseOpen.category} · {courseOpen.level}</span><h2>{courseOpen.title}</h2><p className="muted">{courseOpen.description}</p><div className="modal-progress"><div className="mini-track"><i style={{width:coursePercent(courseOpen)+"%"}}/></div><span>{coursePercent(courseOpen)}% завершено</span></div><div className="lesson-list">{courseOpen.lessons.map((l,i)=>{const done=(getCourseProgress(courseOpen.id)?.completed_lessons||[]).includes(l.id);return <button key={l.id} className="lesson-row" onClick={()=>setLessonOpen({course:courseOpen,lesson:l})}><span className={"lesson-check "+(done?"done":"")}>{done?"✓":String(i+1).padStart(2,"0")}</span><span><b>{l.title}</b><small>{done?"Урок пройден":"Короткий практический урок"}</small></span><span className="quick-arrow">↗</span></button>;})}</div></div></div>}
    {lessonOpen&&<div className="modal-backdrop" onClick={()=>setLessonOpen(null)}><div className="lesson-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLessonOpen(null)}>×</button><span className="eyebrow">УРОК · {lessonOpen.course.title}</span><h2>{lessonOpen.lesson.title}</h2><p className="lesson-content">{lessonOpen.lesson.content}</p><button className="primary-btn full" onClick={()=>finishLesson(lessonOpen.course,lessonOpen.lesson)}>Отметить как пройденный <span>✓</span></button></div></div>}
    {notice&&<div className="toast">{notice}</div>}
    <nav className="mobile-nav">{NAV.slice(0,4).map(([id,label,icon])=><button key={id} className={section===id?"active":""} onClick={()=>setSection(id)}><span>{icon}</span><small>{label==="AI-поддержка"?"Поддержка":label}</small></button>)}</nav>
  </main>;
}
