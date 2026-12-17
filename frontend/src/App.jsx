import { useEffect, useRef, useState } from 'react';
import { Home, PawPrint, Syringe, AlertCircle, Star, ArrowRight, CheckCircle2, Clock, Plus, ShieldCheck, ClipboardList, Languages, ChevronDown } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { LANGS, T } from './i18n';

async function api(path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch('/api/' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionStorage.token }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({ message: 'Server unreachable' }));
  if (!r.ok) throw new Error(d.message);
  return d;
}

function LangPicker({ lang, setLang }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const current = LANGS.find(l => l.code === lang) || LANGS[0];

  useEffect(() => {
    const close = e => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  return <div ref={box} className="relative">
    <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="Change language"
      className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-3.5 py-1.5 text-xs font-semibold text-green-900 shadow-sm hover:bg-green-100">
      <Languages size={15} className="text-green-700" />
      <span>{current.native}</span>
      <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div role="menu" className="end-0 absolute z-30 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
      {LANGS.map(l => (
        <button key={l.code} type="button" role="menuitem" onClick={() => { setLang(l.code); setOpen(false); }}
          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-sm ${lang === l.code ? 'bg-green-50 font-semibold text-green-900' : 'bg-transparent font-normal text-slate-700 hover:bg-slate-100'}`}>
          <span>{l.native}</span>
          <span className="text-xs text-slate-400">{l.name}</span>
        </button>
      ))}
    </div>}
  </div>;
}

// field: [key, label, type or options, optional?]
function Form({ fields, onSubmit, button, bare, btnClass = '', savedText = 'Saved' }) {
  const [msg, setMsg] = useState('');
  async function submit(e) {
    e.preventDefault(); const f = e.target;
    try { await onSubmit(Object.fromEntries(new FormData(f))); f.reset(); setMsg(savedText); } catch (x) { setMsg(x.message); }
  }
  return <form onSubmit={submit} className={bare ? 'grid gap-3' : 'card grid gap-2 sm:grid-cols-2'}>
    {fields.map(([k, label, t = 'text', opt]) => <label key={k} className="block text-sm font-medium text-slate-700">{label}
      {Array.isArray(t) ? <select name={k} className="mt-1 font-normal">{t.map(o => { const [v, l] = [].concat(o); return <option key={v} value={v}>{l ?? v}</option>; })}</select>
        : <input name={k} type={t} required={!opt} className="mt-1 font-normal" />}</label>)}
    <button className={`${bare ? 'mt-1 w-full' : 'sm:col-span-2'} ${btnClass}`}>{button}</button>
    {msg && <p role="status" className={`text-sm ${bare ? '' : 'sm:col-span-2'} ${msg === savedText ? 'text-green-700' : 'text-red-700'}`}>{msg}</p>}
  </form>;
}

const day = d => new Date(d).toLocaleDateString('en-IN');
const state = (v, t) => {
  const n = (new Date(v.nextDue) - Date.now()) / 864e5;
  return n < 0 ? [t.overdue, 'bg-red-100 text-red-800', 'Overdue'] : n <= 30 ? [t.upcoming, 'bg-amber-100 text-amber-800', 'Upcoming'] : [t.completed, 'bg-green-100 text-green-800', 'Completed'];
};

export default function App() {
  const [user, setUser] = useState(JSON.parse(sessionStorage.user || 'null'));
  const [lang, setLangState] = useState(T[localStorage.lang] ? localStorage.lang : 'en');
  const [mode, setMode] = useState('login');
  const [demoErr, setDemoErr] = useState('');
  const [tab, setTab] = useState('Home');
  const [d, setD] = useState({ animals: [], vaccinations: [], complaints: [], feedback: [] });
  const [q, setQ] = useState(''), [cat, setCat] = useState('');
  const t = T[lang] || T.en;
  const setLang = c => { localStorage.lang = c; setLangState(c); };
  const admin = user?.role === 'admin';
  const go = next => { setTab(next); setQ(''); setCat(''); };
  const enter = r => { sessionStorage.token = r.token; sessionStorage.user = JSON.stringify(r.user); setUser(r.user); setDemoErr(''); };
  const demoLogin = async asAdmin => {
    try {
      setDemoErr('');
      const r = await api('login', { email: asAdmin ? 'admin@demo.com' : 'farmer@demo.com', password: 'Demo@1234', admin: asAdmin });
      setQ(''); setCat('');
      enter(r);
    } catch (e) { if (user) alert(e.message); else setDemoErr(e.message); }
  };
  const load = async () => { const keys = Object.keys(d); const res = await Promise.all(keys.map(k => api(k))); setD(Object.fromEntries(keys.map((k, i) => [k, res[i]]))); };
  const logout = () => { sessionStorage.clear(); location.reload(); };
  useEffect(() => { if (user) load().catch(logout); }, [user, tab]);
  const send = async (path, body, method) => { await api(path, body, method); await load(); };
  const act = (...a) => send(...a).catch(e => alert(e.message));

  if (!user) {
    const reg = mode === 'register';
    const isAdminTab = mode === 'admin';
    return <div dir={lang === 'ur' ? 'rtl' : 'ltr'} className="min-h-screen bg-gradient-to-br from-emerald-50 via-sky-50 to-slate-100">
      <header className="border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-800 text-white shadow-sm"><PawPrint size={24} /></div>
            <div>
              <span className="block text-2xl font-extrabold tracking-tight text-green-950 sm:text-3xl">{t.brand}</span>
              <span className="hidden text-xs font-medium text-slate-500 sm:block">{t.tagline}</span>
            </div>
          </div>
          <LangPicker lang={lang} setLang={setLang} />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-14">
        <section className="space-y-6 lg:col-span-7">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 shadow-sm"><CheckCircle2 size={14} />{t.badge}</span>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl lg:leading-tight">{t.heroTitle}</h1>
            <p className="max-w-xl text-base text-slate-600 sm:text-lg">{t.heroDesc}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              [PawPrint, t.f1Title, t.f1Desc, 'bg-green-100 text-green-800'],
              [Syringe, t.f2Title, t.f2Desc, 'bg-amber-100 text-amber-800'],
              [ShieldCheck, t.f3Title, t.f3Desc, 'bg-indigo-100 text-indigo-800'],
            ].map(([Icon, title, desc, tone]) => (
              <div key={title} className="rounded-xl border border-slate-200/90 bg-white/90 p-4 shadow-sm">
                <span className={`inline-flex rounded-lg p-2 ${tone}`}><Icon size={18} /></span>
                <h2 className="mt-3 font-semibold text-slate-900">{title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-slate-900">{reg ? t.createAccTitle : isAdminTab ? t.adminSignTitle : t.farmerSignTitle}</h2>
              <p className="text-sm text-slate-500">{reg ? t.regSub : t.loginSub}</p>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {[['login', t.farmer], ['register', t.register], ['admin', t.admin]].map(([m, l]) => (
                <button key={m} type="button" onClick={() => setMode(m)}
                  className={`py-2 text-sm ${mode === m ? 'bg-white text-slate-900 shadow-sm' : 'bg-transparent text-slate-600 hover:text-slate-900'}`}>
                  {l}
                </button>
              ))}
            </div>

            <Form key={mode} bare savedText={t.saved} btnClass={isAdminTab ? 'bg-indigo-700 hover:bg-indigo-600' : ''}
              button={reg ? t.createAccount : isAdminTab ? t.signInAdmin : t.signInFarmer}
              fields={[...(reg ? [['name', t.fullName], ['mobile', t.mobile, 'tel'], ['village', t.village]] : []), ['email', t.email, 'email'], ['password', reg ? t.passwordReg : t.password, 'password']]}
              onSubmit={async b => enter(await api(reg ? 'register' : 'login', { ...b, admin: isAdminTab }))} />

            <div className="mt-5 border-t border-slate-200 pt-4">
              <p className="mb-2.5 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">{t.quickDemo}</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => demoLogin(false)} className="border border-green-700/20 bg-green-50 text-green-900 hover:bg-green-100">{t.farmer}</button>
                <button type="button" onClick={() => demoLogin(true)} className="border border-indigo-700/20 bg-indigo-50 text-indigo-900 hover:bg-indigo-100">{t.admin}</button>
              </div>
              {demoErr && <p role="status" className="mt-2 text-center text-sm text-red-700">{demoErr}</p>}
            </div>
          </div>
        </section>
      </main>
    </div>;
  }

  const resolved = d.complaints.filter(c => c.status === 'Resolved' && !d.feedback.some(f => f.complaint === c._id));
  const fb = d.feedback.filter(f => (!cat || f.category === cat) && `${f.citizenName} ${f.complaint}`.toLowerCase().includes(q.toLowerCase()));
  const pct = test => d.feedback.length ? Math.round(100 * d.feedback.filter(test).length / d.feedback.length) : 0;
  const monthly = Object.values([...d.feedback].reverse().reduce((m, f) => { const k = new Date(f.createdAt).toLocaleString('en', { month: 'short', year: '2-digit' }); (m[k] ??= { month: k, count: 0 }).count++; return m; }, {}));
  const cats = Object.keys(t.fbCats);
  const stars = [5, 4, 3, 2, 1];
  const upcomingVac = d.vaccinations.filter(v => state(v, t)[2] === 'Upcoming');
  const overdueVac = d.vaccinations.filter(v => state(v, t)[2] === 'Overdue');
  const alertVac = [...overdueVac, ...upcomingVac].slice(0, 4);
  const openComplaints = d.complaints.filter(c => c.status !== 'Resolved');
  const unassigned = openComplaints.filter(c => !c.officer);
  const activeOtps = d.complaints.filter(c => c.otp);
  const unreviewedFb = d.feedback.filter(f => !f.reviewed);
  const avgRating = d.feedback.length ? (d.feedback.reduce((s, f) => s + f.rating, 0) / d.feedback.length).toFixed(1) : '—';
  const titles = admin
    ? { Animals: t.allLivestock, Vaccines: t.vacDrive, Complaints: t.triageDesk, Feedback: t.fbAnalytics }
    : { Animals: t.myAnimals, Vaccines: t.myVacSchedule, Complaints: t.myComplaints, Feedback: t.myFeedback };
  const stats = admin ? [
    [t.totalLivestock, d.animals.length, PawPrint, 'bg-indigo-100 text-indigo-800', 'Animals'],
    [t.openComplaints, openComplaints.length, ClipboardList, openComplaints.length ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700', 'Complaints'],
    [t.vaccinesDue, upcomingVac.length + overdueVac.length, Syringe, overdueVac.length ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800', 'Vaccines'],
    [t.avgRating, `${avgRating}★`, Star, 'bg-emerald-100 text-emerald-800', 'Feedback'],
  ] : [
    [t.myAnimalsStat, d.animals.length, PawPrint, 'bg-green-100 text-green-800', 'Animals'],
    [t.upcomingVac, upcomingVac.length, Syringe, 'bg-amber-100 text-amber-800', 'Vaccines'],
    [t.overdueVac, overdueVac.length, AlertCircle, overdueVac.length ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800', 'Vaccines'],
    [t.myOpenComp, openComplaints.length, Clock, 'bg-sky-100 text-sky-800', 'Complaints'],
  ];

  return <div dir={lang === 'ur' ? 'rtl' : 'ltr'} className={`min-h-screen md:flex ${admin ? 'bg-slate-100' : 'bg-sky-50'}`}>
    <nav className={`flex gap-1 overflow-x-auto p-2 md:w-56 md:flex-col ${admin ? 'bg-slate-900' : 'bg-green-900'}`}>
      <div className="hidden items-center gap-2 px-2 py-2 text-white md:flex">
        <PawPrint size={22} className={admin ? 'shrink-0 text-indigo-300' : 'shrink-0 text-green-300'} />
        <span className="text-xl font-extrabold tracking-tight">{t.brand}</span>
      </div>
      <div className="hidden items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-white md:mb-2 md:flex">
        {admin ? <ShieldCheck size={18} className="shrink-0 text-indigo-300" /> : <PawPrint size={18} className="shrink-0 text-green-300" />}
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">{admin ? t.adminConsole : t.farmerPortal}</p>
          <p className="truncate text-sm font-semibold">{user.name}</p>
        </div>
      </div>
      {[['Home', t.home, Home], ['Animals', t.animals, PawPrint], ['Vaccines', t.vaccines, Syringe], ['Complaints', t.complaints, AlertCircle], ['Feedback', t.feedback, Star]].map(([n, label, I]) => <button key={n} onClick={() => go(n)} className={`flex items-center gap-2 ${tab === n ? (admin ? 'bg-indigo-600' : '') : (admin ? 'bg-transparent hover:bg-slate-800' : 'bg-transparent hover:bg-green-800/70')}`}><I size={18} />{label}</button>)}
      <button onClick={() => demoLogin(!admin)} className={`whitespace-nowrap text-sm md:mt-auto ${admin ? 'bg-green-700 hover:bg-green-600' : 'bg-slate-800 hover:bg-slate-700'}`}>{admin ? t.switchToFarmer : t.switchToAdmin}</button>
      <button onClick={logout} className={`bg-transparent ${admin ? 'hover:bg-slate-800' : 'hover:bg-green-800/70'}`}>{t.logOut}</button>
    </nav>
    <main key={user.role} className="flex-1 space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {tab !== 'Home' ? <h1 className="text-2xl font-bold text-slate-900">{titles[tab]}</h1> : <div />}
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${admin ? 'bg-indigo-100 text-indigo-800' : 'bg-green-100 text-green-800'}`}>{admin ? t.adminView : t.farmerView}</span>
          <LangPicker lang={lang} setLang={setLang} />
        </div>
      </div>

      {tab === 'Home' && (admin ? <>
        <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-900 to-slate-800 p-5 text-white shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/30 px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide text-indigo-100"><ShieldCheck size={14} />{t.vetAdminBadge}</span>
              <h1 className="mt-2 text-2xl font-bold">{t.opsOverview}</h1>
              <p className="mt-1 text-sm text-slate-200">{user.name} · {unassigned.length} {t.needsOfficer.toLowerCase()} · {unreviewedFb.length} {t.unreviewed.toLowerCase()}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => go('Vaccines')} className="inline-flex items-center gap-1.5 bg-indigo-500 text-white hover:bg-indigo-400"><Plus size={16} />{t.recordVaccine}</button>
              <button onClick={() => go('Complaints')} className="inline-flex items-center gap-1.5 bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/20">{t.triageQueueBtn}<ArrowRight size={16} /></button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([label, count, Icon, tone, target]) => <button key={label} onClick={() => go(target)} className="card flex items-start justify-between bg-white text-start text-slate-800 hover:border-indigo-300 hover:shadow">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
              <b className="mt-1 block text-3xl font-bold text-slate-900">{count}</b>
            </div>
            <span className={`rounded-lg p-2 ${tone}`}><Icon size={18} /></span>
          </button>)}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">{t.triageQueue}</h2>
              <button onClick={() => go('Complaints')} className="inline-flex items-center gap-1 bg-transparent px-2 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-50">{t.openDesk}<ArrowRight size={14} /></button>
            </div>
            {openComplaints.length === 0 ? <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={18} />{t.noOpenComp}</div>
              : <div className="space-y-2">{openComplaints.slice(0, 4).map(c => <div key={c._id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{c.animal?.tag} · {c.category}</p>
                  <p className="truncate text-xs text-slate-500">{c.officer ? `${t.officerLabel}: ${c.officer}` : c.description}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${!c.officer ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{!c.officer ? t.needsOfficer : c.status}</span>
              </div>)}</div>}
          </div>

          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">{t.serviceFbDesk}</h2>
              <button onClick={() => go('Feedback')} className="inline-flex items-center gap-1 bg-transparent px-2 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-50">{t.reviewAll}<ArrowRight size={14} /></button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 p-2.5"><b className="text-lg text-slate-900">{d.feedback.length}</b><p className="text-xs text-slate-500">{t.totalReviews}</p></div>
              <div className="rounded-lg bg-emerald-50 p-2.5"><b className="text-lg text-emerald-800">{pct(f => f.rating >= 4)}%</b><p className="text-xs text-emerald-700">{t.positive}</p></div>
              <div className="rounded-lg bg-indigo-50 p-2.5"><b className="text-lg text-indigo-800">{unreviewedFb.length}</b><p className="text-xs text-indigo-700">{t.unreviewed}</p></div>
            </div>
            {d.feedback.length === 0 ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{t.noFb}</p>
              : <div className="space-y-2">{d.feedback.slice(0, 2).map(f => <div key={f._id} className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{'★'.repeat(f.rating)} {t.fbCats[f.category] || f.category} — {f.citizenName}</p>
                  <p className="truncate text-xs text-slate-500">{f.text}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${f.reviewed ? 'bg-green-100 text-green-800' : 'bg-indigo-100 text-indigo-800'}`}>{f.reviewed ? t.reviewed : t.newBadge}</span>
              </div>)}</div>}
          </div>
        </section>
      </> : <>
        <section className="rounded-2xl bg-gradient-to-r from-green-800 to-emerald-700 p-5 text-white shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide">{t.farmerPortal}</span>
              <h1 className="mt-2 text-2xl font-bold">{t.welcomeBack}, {user.name}</h1>
              <p className="mt-1 text-sm text-green-100">{t.farmerHeroDesc}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => go('Animals')} className="inline-flex items-center gap-1.5 bg-white text-green-900 hover:bg-green-50"><Plus size={16} />{t.regAnimal}</button>
              <button onClick={() => go('Complaints')} className="inline-flex items-center gap-1.5 bg-green-950/35 text-white ring-1 ring-white/25 hover:bg-green-950/55">{t.reportIssue}<ArrowRight size={16} /></button>
            </div>
          </div>
        </section>

        {activeOtps.length > 0 && <section className="card border-amber-300 bg-amber-50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-amber-900">{t.activeOtpTitle}</p>
              {activeOtps.map(c => <p key={c._id} className="text-sm text-amber-800">{c.animal?.tag} ({c.category}) — {t.shareOtp} <b className="rounded bg-white px-2 py-0.5 text-amber-950">{c.otp}</b> {t.withOfficer} {c.officer}</p>)}
            </div>
            <button onClick={() => go('Complaints')} className="bg-amber-700 text-sm hover:bg-amber-800">{t.openComplaintsBtn}</button>
          </div>
        </section>}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([label, count, Icon, tone, target]) => <button key={label} onClick={() => go(target)} className="card flex items-start justify-between bg-white text-start text-slate-800 hover:border-green-300 hover:shadow">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
              <b className="mt-1 block text-3xl font-bold text-slate-900">{count}</b>
            </div>
            <span className={`rounded-lg p-2 ${tone}`}><Icon size={18} /></span>
          </button>)}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">{t.myHerd}</h2>
              <button onClick={() => go('Animals')} className="inline-flex items-center gap-1 bg-transparent px-2 py-1 text-sm font-medium text-green-700 hover:bg-green-50">{t.manage}<ArrowRight size={14} /></button>
            </div>
            {d.animals.length === 0 ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{t.noAnimals}</p>
              : <div className="space-y-2">{d.animals.slice(0, 4).map(a => <div key={a._id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                <div>
                  <p className="font-medium text-slate-900">{a.tag} · {t.types[a.type] || a.type}</p>
                  <p className="text-xs text-slate-500">{[a.breed, `${a.age} ${t.years}`, t.genders[a.gender] || a.gender].filter(Boolean).join(' · ')}</p>
                </div>
                <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">{t.active}</span>
              </div>)}</div>}
          </div>

          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">{t.vacReminders}</h2>
              <button onClick={() => go('Vaccines')} className="inline-flex items-center gap-1 bg-transparent px-2 py-1 text-sm font-medium text-green-700 hover:bg-green-50">{t.viewAll}<ArrowRight size={14} /></button>
            </div>
            {alertVac.length === 0 ? <div className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800"><CheckCircle2 size={18} />{t.allVacUpToDate}</div>
              : <div className="space-y-2">{alertVac.map(v => { const [st, cls] = state(v, t); return <div key={v._id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/60 p-3">
                <div>
                  <p className="font-medium text-slate-900">{v.animal?.tag} — {v.vaccine}</p>
                  <p className="text-xs text-slate-500">{t.due} {day(v.nextDue)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{st}</span>
              </div>; })}</div>}
          </div>
        </section>
      </>)}
      {tab === 'Animals' && <>
        <Form savedText={t.saved} button={t.regAnimal} onSubmit={b => send('animals', b)} fields={[['tag', t.tagId], ['type', t.type, Object.entries(t.types)], ['breed', t.breedOpt, 'text', true], ['age', t.ageYears, 'number'], ['gender', t.gender, Object.entries(t.genders)], ...(admin ? [['ownerMobile', t.ownerMobile]] : [])]} />
        <input placeholder={t.searchAnimal} value={q} onChange={e => setQ(e.target.value)} />
        {d.animals.filter(a => `${a.tag} ${a.breed || ''}`.toLowerCase().includes(q.toLowerCase())).map(a => <details key={a._id} className="card">
          <summary className="cursor-pointer font-medium">{a.tag} ({t.types[a.type] || a.type})</summary>
          <p className="mt-1 text-sm text-slate-600">{[a.breed, `${a.age} ${t.years}`, t.genders[a.gender] || a.gender].filter(Boolean).join(' · ')}. {t.owner}: {a.owner?.name}, {a.owner?.mobile}</p>
          {d.vaccinations.filter(v => v.animal?._id === a._id).map(v => <p key={v._id} className="mt-1 text-sm">{v.vaccine} ({day(v.date)})</p>)}
        </details>)}</>}
      {tab === 'Vaccines' && <>
        {admin && <Form savedText={t.saved} button={t.addVac} onSubmit={b => send('vaccinations', b)} fields={[['tag', t.tagId], ['vaccine', t.vaccine, ['FMD', 'HS', 'BQ', 'LSD']], ['date', t.dateGiven, 'date'], ['officer', t.officerLabel], ['notes', t.notes, 'text', true]]} />}
        {d.vaccinations.map(v => <div key={v._id} className={`rounded-xl p-4 ${state(v, t)[1]}`}><b>{v.animal?.tag} {v.vaccine}: {state(v, t)[0]}</b><p>{t.given} {day(v.date)}, {t.nextDue} {day(v.nextDue)}</p></div>)}</>}
      {tab === 'Complaints' && <>
        {!admin && <Form savedText={t.saved} button={t.submitComp} onSubmit={b => send('complaints', b)} fields={[['tag', t.animalTagId], ['category', t.problem, ['Fever', 'Loss of appetite', 'Injury', 'Vaccination issue', 'Skin disease', 'Pregnancy issue', 'Other']], ['description', t.description]]} />}
        {d.complaints.map(c => <div key={c._id} className="card space-y-2"><b>{c.animal?.tag} {c.category}: {c.status}</b><p>{c.description}</p>{c.officer && <p>{t.officerLabel}: {c.officer}</p>}
          {c.otp && <p className="bg-yellow-100 p-2">{t.demoOtpNote} <b>{c.otp}</b></p>}
          {admin && c.status !== 'Resolved' && <><Form savedText={t.saved} button={t.assignOfficer} fields={[['officer', t.officerName]]} onSubmit={b => send(`complaints/${c._id}/assign`, b)} />
            <button onClick={() => act(`complaints/${c._id}/otp`, {})}>{t.sendOtp}</button>
            <Form savedText={t.saved} button={t.verifyResolve} fields={[['otp', t.otpFromFarmer]]} onSubmit={b => send(`complaints/${c._id}/resolve`, b)} /></>}</div>)}</>}
      {tab === 'Feedback' && <>
        {!admin && <Form savedText={t.saved} button={t.sendFeedback} onSubmit={b => send('feedback', b)} fields={[['complaintId', t.resolvedComp, [['', t.notComplaint], ...resolved.map(c => [c._id, `${c.animal?.tag} ${c.category} (${c.officer})`])]], ['category', t.category, Object.entries(t.fbCats)], ['rating', t.overallStars, stars], ['vetRating', t.vetStars, stars], ['text', t.comments]]} />}
        {admin && <>
          <div className="card">{t.totalReviews}: {d.feedback.length}. {t.avgRating}: {(d.feedback.reduce((s, f) => s + f.rating, 0) / d.feedback.length || 0).toFixed(1)}★. {t.positive} (4–5★): {pct(f => f.rating >= 4)}%.
            <ResponsiveContainer height={180}><BarChart data={monthly}><XAxis dataKey="month" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#4f46e5" /></BarChart></ResponsiveContainer></div>
          <input placeholder={t.searchFb} value={q} onChange={e => setQ(e.target.value)} />
          <select value={cat} onChange={e => setCat(e.target.value)}><option value="">{t.allCategories}</option>{cats.map(c => <option key={c} value={c}>{t.fbCats[c]}</option>)}</select></>}
        {(admin ? fb : d.feedback).map(f => <div key={f._id} className="card space-y-1"><b>{'★'.repeat(f.rating)} {t.fbCats[f.category] || f.category}</b><p>{f.text}</p><p className="text-sm">{f.citizenName}, {day(f.createdAt)}{f.officer && `, ${f.officer} ${f.vetRating ?? '-'}★`}{f.complaint && `, ${f.complaint}`}</p>
          {f.reply && <p className="bg-sky-100 p-2">{t.reply}: {f.reply}</p>}
          {admin && <><Form savedText={t.saved} button={t.reply} fields={[['reply', t.reply]]} onSubmit={b => send(`feedback/${f._id}`, b, 'PATCH')} />{f.reviewed ? t.reviewed : <button onClick={() => act(`feedback/${f._id}`, {}, 'PATCH')}>{t.markReviewed}</button>}</>}</div>)}</>}
    </main>
  </div>;
}
