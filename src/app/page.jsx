"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase } from "../lib/supabase";
import { shuffle } from "../lib/quiz-utils.mjs";
import { QUIZ } from "./quiz";

const NAV = [
  ["overview","Обзор","home"],["academy","Академия","book-open"],["support","AI-поддержка","sparkles"],["club","Мой клуб","users"],["profile","Профиль","user"]
];

const ICON_PATHS = {
  home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>,
  "book-open": <><path d="M12 7v14"/><path d="M3 18V5a1 1 0 0 1 1-1h4a4 4 0 0 1 4 4 4 4 0 0 1 4-4h4a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-4a4 4 0 0 0-4 2 4 4 0 0 0-4-2H4a1 1 0 0 1-1-1Z"/></>,
  sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14ZM5 3l.7 1.3L7 5l-1.3.7L5 7l-.7-1.3L3 5l1.3-.7L5 3Z"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></>,
  "life-buoy": <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="m5.6 5.6 4.3 4.3m4.2 4.2 4.3 4.3m0-12.8-4.3 4.3m-4.2 4.2-4.3 4.3"/></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  arrow: <><path d="M7 17 17 7M7 7h10v10"/></>
};

function Icon({name,className=""}) {
  return <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON_PATHS[name]||ICON_PATHS.sparkles}</svg>;
}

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
  const [membershipRole,setMembershipRole]=useState(null);
  const [joinMode,setJoinMode]=useState(null);
  const [groupCodeInput,setGroupCodeInput]=useState("");
  const [joinCode,setJoinCode]=useState("");
  const [managerCode,setManagerCode]=useState("");
  const [renameValue,setRenameValue]=useState("");
  const [activity,setActivity]=useState([]);
  const [showManagerCode,setShowManagerCode]=useState(false);
  const [courseOpen,setCourseOpen]=useState(null);
  const [lessonOpen,setLessonOpen]=useState(null);
  const [query,setQuery]=useState("");
  const [supportBusy,setSupportBusy]=useState(false);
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
    const [p,c,co,pr,k]=await Promise.all([
      supabase.from("profiles").select("*").eq("id",user.id).maybeSingle(),
      supabase.from("club_members").select("club_id,role,clubs(id,name,created_at,join_code)").eq("user_id",user.id).limit(1).maybeSingle(),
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
    if(c.data?.clubs){
      const currentClub=c.data.clubs;
      setClub(currentClub);setMembershipRole(c.data.role);setJoinCode(currentClub.join_code||"");setRenameValue(currentClub.name||"");
      const [m,a]=await Promise.all([
        supabase.from("club_members").select("id,club_id,user_id,role,created_at,profiles(display_name,public_id)").eq("club_id",c.data.club_id).order("created_at"),
        ["owner","admin"].includes(c.data.role)?supabase.from("club_activity").select("id,actor_id,action,details,created_at").eq("club_id",c.data.club_id).order("created_at",{ascending:false}).limit(40):Promise.resolve({data:[]})
      ]);
      setMembers(m.data||[]);setActivity(a.data||[]);
      if(c.data.role==="owner"){const {data:secret}=await supabase.rpc("get_club_manager_code",{p_club_id:c.data.club_id});setManagerCode(secret||"");}
      else setManagerCode("");
    }else{setClub(null);setMembers([]);setMembershipRole(null);setJoinCode("");setManagerCode("");setActivity([]);}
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
    setBusy(true);const {data,error}=await supabase.rpc("create_club_with_codes",{p_name:clubName.trim()});setBusy(false);
    if(error)return notify(error.message);
    setClubName("");setJoinCode(data?.join_code||"");setManagerCode(data?.manager_code||"");
    await loadWorkspace(session.user);notify("Группа создана. Сохрани секретный код управляющего.");
  };
  const joinClub=async(e)=>{
    e.preventDefault();if(!groupCodeInput.trim()||!joinMode)return;
    setBusy(true);const {data,error}=await supabase.rpc("join_club_by_code",{p_code:groupCodeInput.trim(),p_expected_type:joinMode});setBusy(false);
    if(error)return notify(error.message);
    setGroupCodeInput("");setJoinMode(null);await loadWorkspace(session.user);setSection("club");
    notify(data?.access_type==="manager"?"Вход выполнен. Открыта панель управляющего.":"Вход выполнен. Открыта панель администратора.");
  };
  const renameClub=async(e)=>{
    e.preventDefault();if(!club||!renameValue.trim())return;
    setBusy(true);const {error}=await supabase.rpc("rename_club",{p_club_id:club.id,p_name:renameValue.trim()});setBusy(false);
    if(error)return notify(error.message);
    await loadWorkspace(session.user);notify("Название группы обновлено.");
  };
  const rotateManagerCode=async()=>{
    if(!club)return;
    if(!window.confirm("Старый секретный код перестанет работать. Продолжить?"))return;
    setBusy(true);const {data,error}=await supabase.rpc("rotate_club_manager_code",{p_club_id:club.id});setBusy(false);
    if(error)return notify(error.message);
    setManagerCode(data||"");setShowManagerCode(true);await loadWorkspace(session.user);setManagerCode(data||"");
    notify("Секретный код обновлён. Старый код больше недействителен.");
  };
  const changeMemberRole=async(member,nextRole)=>{
    if(!club)return;
    setBusy(true);const {error}=await supabase.rpc("set_club_member_role",{p_club_id:club.id,p_user_id:member.user_id,p_role:nextRole});setBusy(false);
    if(error)return notify(error.message);
    await loadWorkspace(session.user);notify("Роль участника обновлена.");
  };
  const removeMember=async(member)=>{
    if(!club)return;
    if(!window.confirm("Удалить участника из группы?"))return;
    setBusy(true);const {error}=await supabase.rpc("remove_club_member",{p_club_id:club.id,p_user_id:member.user_id});setBusy(false);
    if(error)return notify(error.message);
    await loadWorkspace(session.user);notify("Участник удалён из группы.");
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
      if(session&&club) supabase.from("academy_quiz_attempts").insert({user_id:session.user.id,club_id:club.id,topic:QUIZ.find(x=>x.questions.some(q=>q[0]===questionSet[0].question))?.category||"Общий тест",score,total:next.length,answers:next,passed:score/next.length>=0.7}).then(({error})=>{if(error)notify("Результат показан, но не сохранён: "+error.message);else loadWorkspace(session.user);});
    }
  };

  const answerSupport=async(e)=>{
    e.preventDefault();
    const text=query.trim();
    if(!text||supportBusy)return;
    setMessages(prev=>[...prev,{role:"user",content:text}]);
    setQuery("");
    setSupportBusy(true);
    try{
      const response=await fetch("/api/support",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:text})});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"Сервис поддержки временно недоступен.");
      const answer=payload.answer||"Не удалось сформировать ответ. Уточни описание проблемы.";
      setMessages(prev=>[...prev,{role:"assistant",content:answer}]);
      if(session&&club){
        const {data:thread,error}=await supabase.from("support_threads").insert({club_id:club.id,opened_by:session.user.id,subject:text.slice(0,120),status:"open",priority:"normal"}).select("id").single();
        if(!error&&thread){
          const saved=await supabase.from("support_messages").insert({thread_id:thread.id,user_id:session.user.id,role:"user",content:text});
          if(!saved.error)await loadWorkspace(session.user);
        }
      }
    }catch(error){
      setMessages(prev=>[...prev,{role:"assistant",content:"Не удалось получить ответ от базы знаний. Проверь подключение и повтори запрос. Если проблема срочная, передай её ответственному технику.\n\nДетали: "+(error?.message||"неизвестная ошибка")}]);
    }finally{setSupportBusy(false);}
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
      <nav>{NAV.map(([id,label,icon])=><button key={id} className={"nav-item "+(section===id?"active":"")} onClick={()=>{setSection(id);setMobileMenu(false);}}><span className="nav-icon"><Icon name={icon}/></span>{label}{id==="support"&&<i className="nav-dot"/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="club-mini"><div className="club-avatar">{club?initials(club.name):"＋"}</div><div><b>{club?.name||"Клуб не выбран"}</b><small>{club?"Командное пространство":"Создай своё пространство"}</small></div></div><button className="user-mini" onClick={()=>setSection("profile")}><div className="user-avatar">{initials(profile?.display_name||session.user.email)}</div><span><b>{profile?.display_name||session.user.email.split("@")[0]}</b><small>Мой аккаунт</small></span><span className="more">···</span></button></div>
    </aside>
    <section className="main-panel">
      <header className="topbar"><button className="mobile-toggle" aria-label="Открыть меню" onClick={()=>setMobileMenu(!mobileMenu)}><Icon name="menu"/></button><div className="breadcrumb">SOSKA AI <span>/</span> {NAV.find(x=>x[0]===section)?.[1]||"Обзор"}</div><div className="top-actions">{installPrompt&&<button className="install-btn" onClick={async()=>{installPrompt.prompt();await installPrompt.userChoice;setInstallPrompt(null);}}>↓ Установить</button>}<span className="status-pill"><i/> {supabase?"Система подключена":"Требуется настройка"}</span><button className="top-avatar" onClick={()=>setSection("profile")}>{initials(profile?.display_name||session.user.email)}</button></div></header>
      <div className="content-area">
        {section==="overview"&&<div className="page-enter">
          <div className="welcome-row"><div><div className="eyebrow">ПАНЕЛЬ УПРАВЛЕНИЯ</div><h1>Рабочее пространство<span className="accent-dot">.</span></h1><p className="muted">Всё необходимое для стабильной работы клуба — в одном месте.</p></div><div className="date-chip">{new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"long",weekday:"short"}).format(new Date())}</div></div>
          <div className="hero-card"><div className="hero-copy"><span className="hero-tag">SOSKA INTELLIGENCE</span><h2>Команда работает.<br/><em>Клуб развивается.</em></h2><p>Обучай сотрудников, решай технические вопросы и держи процессы под контролем.</p><button className="hero-button" onClick={()=>setSection("academy")}>Открыть академию <span>↗</span></button></div><div className="hero-art" aria-hidden="true">
            <div className="ops-window">
              <div className="ops-window-head"><span className="ops-mark">S</span><div><b>INTELLIGENCE</b><small>CONTROL CENTER</small></div><i className="ops-live-dot"/></div>
              <div className="ops-status"><span>СОСТОЯНИЕ СИСТЕМЫ</span><b><i/> ВСЁ РАБОТАЕТ</b></div>
              <div className="ops-metrics">
                <div className="ops-metric"><span className="ops-metric-icon">✳</span><div><small>AI-ПОДДЕРЖКА</small><b>Онлайн</b></div><i className="ops-check">✓</i></div>
                <div className="ops-metric"><span className="ops-metric-icon">♧</span><div><small>КОМАНДА</small><b>{members.length} участников</b></div><i className="ops-check">✓</i></div>
                <div className="ops-metric"><span className="ops-metric-icon">▤</span><div><small>АКАДЕМИЯ</small><b>{courses.length||6} курсов</b></div><i className="ops-check">✓</i></div>
              </div>
              <div className="ops-window-foot"><span/> ПРОЦЕССЫ ПОД КОНТРОЛЕМ <b>LIVE</b></div>
            </div>
            <div className="ops-float ops-float-one"><span>●</span> SYSTEM ONLINE</div>
            <div className="ops-float ops-float-two"><b>AI</b> SMART SUPPORT</div>
          </div></div>
          <div className="stats-grid"><div className="stat-card"><div className="stat-top"><span>КУРСЫ ЗАВЕРШЕНЫ</span><span className="stat-icon">▤</span></div><strong>{openCount}<small>/{courses.length}</small></strong><div className="stat-foot"><div className="mini-track"><i style={{width:(courses.length?openCount/courses.length*100:0)+"%"}}/></div><span>{courses.length?Math.round(openCount/courses.length*100):0}%</span></div></div><div className="stat-card"><div className="stat-top"><span>УРОКИ ПРОЙДЕНЫ</span><span className="stat-icon">✓</span></div><strong>{doneLessons}<small>/{totalLessons||12}</small></strong><div className="stat-foot"><div className="mini-track"><i style={{width:(totalLessons?doneLessons/totalLessons*100:0)+"%"}}/></div><span>{totalLessons?Math.round(doneLessons/totalLessons*100):0}%</span></div></div><div className="stat-card"><div className="stat-top"><span>КОМАНДА</span><span className="stat-icon">◈</span></div><strong>{members.length}<small> участ.</small></strong><div className="stat-note">{club?"Участники клуба":"Создай клуб, чтобы пригласить команду"}</div></div></div>
          <div className="section-heading"><div><div className="eyebrow">БЫСТРЫЙ ДОСТУП</div><h2>Что будем делать?</h2></div></div>
          <div className="quick-grid"><button className="quick-card" onClick={()=>setSection("support")}><span className="quick-icon purple"><Icon name="life-buoy"/></span><b>Решить проблему</b><small>Диагностика ПК, сети и игр</small><span className="quick-arrow">↗</span></button><button className="quick-card" onClick={()=>setSection("academy")}><span className="quick-icon green"><Icon name="book-open"/></span><b>Обучить команду</b><small>Курсы и проверка знаний</small><span className="quick-arrow">↗</span></button><button className="quick-card" onClick={()=>setSection("club")}><span className="quick-icon orange"><Icon name="users"/></span><b>Управление клубом</b><small>Участники и приглашения</small><span className="quick-arrow">↗</span></button></div>
        </div>}

        {section==="academy"&&<div className="page-enter"><div className="eyebrow">STAFF ACADEMY</div><div className="welcome-row"><div><h1>Академия<span className="accent-dot">.</span></h1><p className="muted">Практические навыки для уверенной работы в компьютерном клубе.</p></div><div className="academy-total"><b>{courses.length}</b><span>курсов доступно</span></div></div>
          <div className="academy-banner"><div><span className="hero-tag">ТВОЙ ПРОГРЕСС</span><h2>{doneLessons} из {totalLessons||12} уроков</h2><p>Продолжай обучение с того места, где остановился.</p></div><div className="big-progress"><div className="progress-ring" style={{"--progress":(totalLessons?doneLessons/totalLessons*100:0)+"%"}}><b>{totalLessons?Math.round(doneLessons/totalLessons*100):0}<small>%</small></b></div></div></div>
          <div className="section-heading"><div><div className="eyebrow">ОБУЧЕНИЕ</div><h2>Все курсы</h2></div><span className="muted small">{courses.length} программ</span></div>
          {courses.length===0?<div className="empty-state"><b>Курсы загружаются</b><p>Проверь подключение к базе данных и доступ аккаунта.</p></div>:<div className="courses-grid">{courses.map((c,i)=><article className="course-card" key={c.id}><div className={"course-cover cover-"+(i%6)}><span>{c.category}</span><b>{String(i+1).padStart(2,"0")}</b><div className="cover-glyph">{["⌘","⌁","◉","▣","⌬","✳"][i%6]}</div></div><div className="course-info"><div className="course-meta"><span>{c.level}</span><span>◷ ≈ {c.duration_minutes} мин</span></div><h3>{c.title}</h3><p>{c.description}</p><div className="course-progress-label"><span>{(getCourseProgress(c.id)?.completed_lessons||[]).length} / {c.lessons.length} уроков</span><b>{coursePercent(c)}%</b></div><div className="mini-track"><i style={{width:coursePercent(c)+"%"}}/></div><button className="outline-btn full" onClick={()=>setCourseOpen(c)}>Открыть курс <span>↗</span></button></div></article>)}</div>}
          <div className="section-heading quiz-heading"><div><div className="eyebrow">ПРОВЕРКА ЗНАНИЙ</div><h2>Тестирование</h2></div><span className="muted small">49 вопросов · 7 направлений</span></div>
          {quizResult?<div className="quiz-result"><div className="result-score">{Math.round(quizResult.score/quizResult.total*100)}<small>%</small></div><div><h3>{quizResult.score>=Math.ceil(quizResult.total*.7)?"Тест пройден":"Есть что повторить"}</h3><p>Правильных ответов: {quizResult.score} из {quizResult.total}</p><button className="outline-btn" onClick={()=>setQuizResult(null)}>Вернуться к темам</button></div></div>:questionSet.length>0?<div className="quiz-box"><div className="quiz-progress"><span>ВОПРОС {quizIndex+1} / {questionSet.length}</span><div className="mini-track"><i style={{width:((quizIndex+1)/questionSet.length*100)+"%"}}/></div></div><h3>{questionSet[quizIndex].question}</h3><div className="answer-list">{questionSet[quizIndex].options.map((o,i)=><button key={o.text} className={"answer-option "+(selected===i?"chosen":"")} onClick={()=>setSelected(i)}><span className="answer-letter">{String.fromCharCode(65+i)}</span>{o.text}</button>)}</div><button className="primary-btn" disabled={selected===null} onClick={answerQuestion}>{quizIndex+1===questionSet.length?"Завершить тест":"Следующий вопрос"} <span>→</span></button></div>:<div className="quiz-categories">{QUIZ.map((q,i)=><button className="quiz-category" key={q.category} onClick={()=>startQuiz(q.category)}><span className="category-num">0{i+1}</span><b>{q.category}</b><small>7 вопросов · ~3 мин</small><span className="quick-arrow">↗</span></button>)}</div>}
        </div>}

        {section==="support"&&<div className="page-enter"><div className="eyebrow">SOSKA INTELLIGENCE</div><h1>AI-поддержка<span className="accent-dot">.</span></h1><p className="muted">Техническая база знаний и пошаговая диагностика оборудования клуба.</p><div className="support-layout"><div className="chat-card"><div className="chat-header"><div className="assistant-avatar"><img src="/assistant-icon.svg" alt="" /></div><div><b>SOSKA Assistant</b><small><i/> База знаний · онлайн</small></div><span className="mode-tag">KNOWLEDGE MODE</span></div><div className="chat-messages">{messages.map((m,i)=><div className={"message "+m.role} key={i}><div className="message-avatar">{m.role==="assistant"?"S":initials(profile?.display_name||"Я")}</div><div className="message-bubble">{m.content.split("\n").map((line,j)=><p key={j}>{line.replace(/\*\*/g,"")}</p>)}</div></div>)}</div><form className="chat-input" onSubmit={answerSupport}><input aria-label="Описание технической проблемы" value={query} onChange={e=>setQuery(e.target.value)} placeholder={supportBusy?"Анализируем запрос…":"Опиши проблему или вставь текст ошибки…"} disabled={supportBusy}/><button className="send-btn" disabled={!query.trim()||supportBusy}>{supportBusy?"…":"↑"}</button></form><div className="chat-disclaimer">Ответы формируются по внутренней базе знаний. Критичные инциденты передавай ответственному технику.</div></div><aside className="support-side"><div className="side-card"><div className="eyebrow">ПОПУЛЯРНЫЕ ТЕМЫ</div>{["ПК не включается","Нет интернета","Игра не запускается","Steam: звонок переподключается"].map((x,i)=><button className="topic-link" key={x} onClick={()=>{setQuery(x);}}><span>{["▣","⌁","◉","◌"][i]}</span>{x}<b>↗</b></button>)}</div><div className="side-card safe-card"><span className="safe-icon">✓</span><b>Безопасность прежде всего</b><p>Не вскрывай блок питания, не отключай защиту Windows и не меняй настройки сети без согласования.</p></div></aside></div></div>}

        {section==="club"&&<div className="page-enter">
          <div className="eyebrow">TEAM WORKSPACE</div><h1>Мой клуб<span className="accent-dot">.</span></h1>
          <p className="muted">Киберклуб — единая группа сотрудников, доступов и истории действий.</p>
          {!club?<div className="group-entry-wrap">
            <div className="club-create-card"><div className="create-symbol">◈</div><h2>Создать киберклуб</h2><p>Создатель становится главным управляющим. После создания система выдаст общий ID для администраторов и отдельный секретный код для второго управляющего.</p><form onSubmit={createClub} className="inline-form"><input value={clubName} onChange={e=>setClubName(e.target.value)} placeholder="Название киберклуба" maxLength={80} required/><button className="primary-btn" disabled={busy}>{busy?"Создаём…":"Создать группу"}</button></form></div>
            <div className="group-entry-grid">
              <button className={"group-entry-card "+(joinMode==="admin"?"selected":"")} onClick={()=>setJoinMode(joinMode==="admin"?null:"admin")}><span className="group-entry-icon admin-icon">⌘</span><b>Я администратор</b><small>Войти по общему ID группы</small><span className="quick-arrow">↗</span></button>
              <button className={"group-entry-card "+(joinMode==="manager"?"selected":"")} onClick={()=>setJoinMode(joinMode==="manager"?null:"manager")}><span className="group-entry-icon manager-icon">◆</span><b>Я управляющий</b><small>Войти по секретному коду</small><span className="quick-arrow">↗</span></button>
            </div>
            {joinMode&&<form className="group-code-form" onSubmit={joinClub}><div className="eyebrow">{joinMode==="manager"?"MANAGER ACCESS":"ADMIN ACCESS"}</div><h3>{joinMode==="manager"?"Вход управляющего":"Вход администратора"}</h3><p className="muted">{joinMode==="manager"?"Введи секретный код, который может передать только главный управляющий.":"Введи общий ID киберклуба, который выдал управляющий."}</p><label>{joinMode==="manager"?"Секретный код":"ID группы"}<input value={groupCodeInput} onChange={e=>setGroupCodeInput(e.target.value.toUpperCase().replace(/[^A-F0-9]/g,"").slice(0,24))} placeholder={joinMode==="manager"?"Вставь секретный код":"Вставь ID группы"} autoComplete="off" spellCheck="false" required/></label><div className="group-code-actions"><button type="button" className="outline-btn" onClick={()=>{setJoinMode(null);setGroupCodeInput("");}}>Отмена</button><button className="primary-btn" disabled={busy||groupCodeInput.length<8}>{busy?"Проверяем…":"Подключиться"}</button></div></form>}
          </div>:<>
            <div className="club-overview"><div className="club-avatar large">{initials(club.name)}</div><div className="club-overview-main"><span className="eyebrow">{membershipRole==="owner"?"ГЛАВНЫЙ УПРАВЛЯЮЩИЙ":membershipRole==="admin"?"ПАНЕЛЬ УПРАВЛЯЮЩЕГО":"ПАНЕЛЬ АДМИНИСТРАТОРА"}</span><h2>{club.name}</h2><p className="muted">{members.length} участников · {membershipRole==="owner"?"Полный контроль группы":membershipRole==="admin"?"Управление командой":"Рабочий доступ"}</p></div><span className="role-pill">{membershipRole==="owner"?"Главный":membershipRole==="admin"?"Управляющий":"Администратор"}</span></div>
            <div className="group-codes-grid">
              <div className="group-code-card"><div className="eyebrow">ОБЩИЙ ID ГРУППЫ</div><p>Передавай этот код администраторам, которых нужно подключить к киберклубу.</p><div className="code-display">{joinCode||"—"}</div><button className="outline-btn" onClick={()=>{navigator.clipboard?.writeText(joinCode);notify("ID группы скопирован.");}} disabled={!joinCode}>Копировать ID</button></div>
              {membershipRole==="owner"&&<div className="group-code-card secret-card"><div className="eyebrow">СЕКРЕТНЫЙ КОД УПРАВЛЯЮЩЕГО</div><p>Видит только главный управляющий. Передавай его только человеку, которому доверяешь полный доступ.</p><div className="code-display secret-display">{managerCode?(showManagerCode?managerCode:"•••• •••• •••• ••••"):"КОД УЖЕ ИСПОЛЬЗОВАН"}</div><div className="code-card-actions"><button className="outline-btn" onClick={()=>setShowManagerCode(!showManagerCode)} disabled={!managerCode}>{managerCode?(showManagerCode?"Скрыть код":"Показать код"):"Код использован"}</button><button className="outline-btn" onClick={()=>{navigator.clipboard?.writeText(managerCode);notify("Секретный код скопирован.");}} disabled={!managerCode}>Копировать</button></div><button className="text-btn rotate-code-btn" onClick={rotateManagerCode} disabled={busy}>Обновить секретный код ↻</button></div>}
            </div>
            {membershipRole==="owner"&&<form onSubmit={renameClub} className="rename-group-card"><div><div className="eyebrow">НАСТРОЙКИ ГРУППЫ</div><b>Название киберклуба</b><p className="muted">Изменения сразу увидят все участники.</p></div><div className="rename-form"><input value={renameValue} onChange={e=>setRenameValue(e.target.value)} maxLength={80} minLength={2} required/><button className="primary-btn" disabled={busy||renameValue.trim()===club.name}>Сохранить</button></div></form>}
            <div className="section-heading"><div><div className="eyebrow">УПРАВЛЕНИЕ ДОСТУПОМ</div><h2>Команда клуба</h2></div><span className="muted small">{members.length} участников</span></div>
            <div className="member-list">{members.map(m=><div className="member-row" key={m.id}><div className="user-avatar">{initials(m.profiles?.display_name||"U")}</div><div className="member-identity"><b>{m.profiles?.display_name||"Участник"}</b><small>ID: {m.profiles?.public_id||"—"}</small></div><span className="role-pill">{m.role==="owner"?"Главный управляющий":m.role==="admin"?"Управляющий":"Администратор"}</span>{membershipRole==="owner"&&m.role!=="owner"&&<select className="member-role-select" value={m.role} onChange={e=>changeMemberRole(m,e.target.value)} disabled={busy}><option value="technician">Администратор</option><option value="admin">Управляющий</option></select>}{membershipRole==="owner"&&m.role!=="owner"&&<button className="member-remove" onClick={()=>removeMember(m)} disabled={busy} title="Удалить участника">×</button>}{membershipRole==="admin"&&m.role==="technician"&&<button className="member-remove" onClick={()=>removeMember(m)} disabled={busy} title="Удалить участника">×</button>}</div>)}</div>
            {["owner","admin"].includes(membershipRole)&&<form onSubmit={inviteMember} className="invite-card"><div><b>Добавить сотрудника по личному ID</b><p className="muted">Четырёхзначный ID находится в профиле сотрудника.</p></div><div className="inline-form"><input value={inviteId} onChange={e=>setInviteId(e.target.value.replace(/\D/g,"").slice(0,4))} placeholder="0000" inputMode="numeric" maxLength={4}/><button className="primary-btn" disabled={busy||inviteId.length!==4}>Добавить</button></div></form>}
            {["owner","admin"].includes(membershipRole)&&<div className="activity-panel"><div className="section-heading"><div><div className="eyebrow">CONTROL LOG</div><h2>История действий</h2></div><span className="muted small">Последние 40 событий</span></div>{activity.length?activity.map(item=><div className="activity-row" key={item.id}><span className="activity-dot"/><div><b>{({club_created:"Создан киберклуб",club_renamed:"Изменено название группы",member_added:"Добавлен участник",member_joined:"Участник подключился",member_removed:"Участник удалён",member_role_changed:"Изменена роль участника",manager_code_rotated:"Обновлён секретный код",manager_code_used:"Секретный код использован",support_thread_opened:"Создано обращение в поддержку",quiz_completed:"Завершено тестирование",course_progress_updated:"Обновлён прогресс обучения"})[item.action]||"Действие в группе"}</b><small>{members.find(m=>m.user_id===item.actor_id)?.profiles?.display_name||"Участник"} · {item.details?.new_name?"Новое название: "+item.details.new_name:item.details?.member_name?"Участник: "+item.details.member_name+" · "+(item.details.role||""):item.details?.topic?item.details.topic+": "+item.details.score+"/"+item.details.total:item.details?.subject||item.details?.access_type||""} · {new Date(item.created_at).toLocaleString("ru-RU")}</small></div></div>):<div className="empty-state">Пока нет записей. Действия участников будут появляться здесь.</div>}</div>}
          </>}
        </div>}

        {section==="profile"&&<div className="page-enter"><div className="eyebrow">ACCOUNT SETTINGS</div><h1>Профиль<span className="accent-dot">.</span></h1><div className="profile-card"><div className="profile-avatar">{initials(profile?.display_name||session.user.email)}</div><div><h2>{profile?.display_name||session.user.email.split("@")[0]}</h2><p className="muted">{session.user.email}</p><span className="role-pill">АККАУНТ АКТИВЕН</span></div></div><div className="settings-card"><div><b>Публичный ID</b><p className="muted">Используется для приглашения в клуб.</p></div><div className="public-id">{profile?.public_id||"—"}</div></div><div className="settings-card"><div><b>Обучение</b><p className="muted">Завершено {doneLessons} из {totalLessons||12} уроков.</p></div><span className="role-pill">{totalLessons?Math.round(doneLessons/totalLessons*100):0}%</span></div><button className="danger-btn" onClick={signOut}>Выйти из аккаунта</button><div className="install-help"><b>Установить SOSKA AI на компьютер</b><p>Открой сайт в Microsoft Edge или Google Chrome. В меню браузера выбери «Приложения → Установить этот сайт как приложение» (Edge) или «Трансляция, сохранение и отправка → Установить страницу как приложение» (Chrome), если этот пункт доступен.</p></div></div>}
      </div>
      <footer className="app-footer"><span>© 2026 SOSKA AI</span><span>BUILT FOR CLUB TEAMS</span></footer>
    </section>
    {courseOpen&&<div className="modal-backdrop" onClick={()=>setCourseOpen(null)}><div className="course-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setCourseOpen(null)}>×</button><span className="eyebrow">{courseOpen.category} · {courseOpen.level}</span><h2>{courseOpen.title}</h2><p className="muted">{courseOpen.description}</p><div className="modal-progress"><div className="mini-track"><i style={{width:coursePercent(courseOpen)+"%"}}/></div><span>{coursePercent(courseOpen)}% завершено</span></div><div className="lesson-list">{courseOpen.lessons.map((l,i)=>{const done=(getCourseProgress(courseOpen.id)?.completed_lessons||[]).includes(l.id);return <button key={l.id} className="lesson-row" onClick={()=>setLessonOpen({course:courseOpen,lesson:l})}><span className={"lesson-check "+(done?"done":"")}>{done?"✓":String(i+1).padStart(2,"0")}</span><span><b>{l.title}</b><small>{done?"Урок пройден":"Короткий практический урок"}</small></span><span className="quick-arrow">↗</span></button>;})}</div></div></div>}
    {lessonOpen&&<div className="modal-backdrop" onClick={()=>setLessonOpen(null)}><div className="lesson-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLessonOpen(null)}>×</button><span className="eyebrow">УРОК · {lessonOpen.course.title}</span><h2>{lessonOpen.lesson.title}</h2><p className="lesson-content">{lessonOpen.lesson.content}</p><button className="primary-btn full" onClick={()=>finishLesson(lessonOpen.course,lessonOpen.lesson)}>Отметить как пройденный <span>✓</span></button></div></div>}
    {notice&&<div className="toast">{notice}</div>}
    <nav className="mobile-nav">{NAV.map(([id,label,icon])=><button key={id} className={section===id?"active":""} aria-label={label} onClick={()=>setSection(id)}><span><Icon name={icon}/></span><small>{label==="AI-поддержка"?"Поддержка":label}</small></button>)}</nav>
  </main>;
}
