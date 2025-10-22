"use client";

import React, { useEffect, useState } from "react";

/** 보들보틀 – Next.js App Router + Tailwind MVP
 *  - 메인/미션/일기/친구/프로필
 *  - 포인트·레벨·배지, 일일 미션, 일기 작성/공유/응원
 *  - 브라우저 리마인더(Notification) 지원
 *  - localStorage 저장
 */

const cx = (...a) => a.filter(Boolean).join(" ");
const nowIso = () => new Date().toISOString();
const fmtDate = (iso) => new Date(iso).toLocaleString();

const useLocalState = (key, initial) => {
  const [v, setV] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch {}
  }, [key, v]);
  return [v, setV];
};

const INITIAL_MISSIONS = [
  { id: "m1", title: "텀블러 영수증 인증", type: "photo", pts: 20, desc: "카페에서 텀블러 사용하고 영수증 인증하기" },
  { id: "m2", title: "텀블러 사진 업로드", type: "photo", pts: 15, desc: "오늘 사용한 텀블러 사진 남기기" },
  { id: "m3", title: "제로웨이스트 일기 쓰기", type: "diary", pts: 25, desc: "오늘의 실천을 일기로 기록" },
  { id: "m4", title: "친구 응원 남기기", type: "social", pts: 10, desc: "친구에게 응원/댓글 남기기" },
];

const DUMMY_FRIENDS = [
  { id: "f1", name: "유진", streak: 6, last: "오늘의 미션 2개 완료", cheering: 3 },
  { id: "f2", name: "재훈", streak: 2, last: "일기 1개 작성", cheering: 1 },
  { id: "f3", name: "다혜", streak: 10, last: "레벨 4 달성!", cheering: 8 },
];

const BADGES = [
  { id: "b1", name: "첫걸음", rule: (s) => s.totalCompletions >= 1 },
  { id: "b2", name: "일주일의 기적", rule: (s) => s.bestStreak >= 7 },
  { id: "b3", name: "친구사랑", rule: (s) => s.cheersSent >= 5 },
  { id: "b4", name: "에코히어로", rule: (s) => s.points >= 300 },
];

export default function Page() {
  const [tab, setTab] = useLocalState("bb.tab", "home");
  const [points, setPoints] = useLocalState("bb.points", 0);
  const [level, setLevel] = useLocalState("bb.level", 1);
  const [exp, setExp] = useLocalState("bb.exp", 0);
  const [missions] = useLocalState("bb.missions", INITIAL_MISSIONS);
  const [completedToday, setCompletedToday] = useLocalState("bb.completedToday", {});
  const [diary, setDiary] = useLocalState("bb.diary", []);
  const [friends, setFriends] = useLocalState("bb.friends", DUMMY_FRIENDS);
  const [reminder, setReminder] = useLocalState("bb.reminder", { hour: 8, minute: 30, enabled: false });
  const [stats, setStats] = useLocalState("bb.stats", {
    totalCompletions: 0, bestStreak: 0, currentStreak: 0,
    lastDay: new Date().toDateString(), cheersSent: 0,
  });
  const [shop, setShop] = useLocalState("bb.shop", { coupons: [] });

  // 날짜 넘어가면 streak 갱신 + 오늘 완료 초기화
  useEffect(() => {
    const today = new Date().toDateString();
    if (stats.lastDay !== today) {
      const wasActiveYesterday = Object.keys(completedToday).length > 0;
      const newCurrent = wasActiveYesterday ? stats.currentStreak + 1 : 0;
      const newBest = Math.max(stats.bestStreak, newCurrent);
      setStats((s) => ({ ...s, currentStreak: newCurrent, bestStreak: newBest, lastDay: today }));
      setCompletedToday({});
    }
    // eslint-disable-next-line
  }, []);

  // 레벨업 (100 EXP 당 1 레벨)
  useEffect(() => {
    if (exp >= 100) {
      const addLv = Math.floor(exp / 100);
      setLevel((l) => l + addLv);
      setExp((e) => e % 100);
    }
  }, [exp, setExp, setLevel]);

  const progress = Math.min(100, exp);

  // 리마인더(Notification)
  useEffect(() => {
    if (!reminder.enabled) return;
    const now = new Date();
    const target = new Date();
    target.setHours(reminder.hour, reminder.minute, 0, 0);
    if (target < now) target.setDate(target.getDate() + 1);
    const t = setTimeout(async () => {
      try {
        if ("Notification" in window) {
          if (Notification.permission === "granted") {
            new Notification("텀블러 챙길 시간!", { body: "작은 실천이 모여 큰 변화를 만듭니다 🌱" });
          } else if (Notification.permission !== "denied") {
            const p = await Notification.requestPermission();
            if (p === "granted") new Notification("텀블러 챙길 시간!", { body: "오늘의 미션도 확인해보세요" });
          }
        }
      } catch {}
      alert("⏰ 텀블러 챙길 시간! 오늘의 미션을 확인해보세요.");
    }, target.getTime() - now.getTime());
    return () => clearTimeout(t);
  }, [reminder]);

  // 액션들
  const completeMission = (m) => {
    if (completedToday[m.id]) return;
    setCompletedToday({ ...completedToday, [m.id]: true });
    setPoints((p) => p + m.pts);
    setExp((e) => e + m.pts);
    setStats((s) => ({ ...s, totalCompletions: s.totalCompletions + 1 }));
  };

  const addDiary = (entry) => {
    setDiary((d) => [{ id: crypto.randomUUID(), ...entry, likes: 0, createdAt: nowIso() }, ...d]);
    const dm = INITIAL_MISSIONS.find((x) => x.type === "diary");
    if (dm) completeMission(dm);
  };

  const cheerFriend = (fid) => {
    setFriends((arr) => arr.map((f) => (f.id === fid ? { ...f, cheering: (f.cheering || 0) + 1 } : f)));
    setStats((s) => ({ ...s, cheersSent: s.cheersSent + 1 }));
    const sm = INITIAL_MISSIONS.find((x) => x.type === "social");
    if (sm) completeMission(sm);
  };

  const ownedBadges = BADGES.filter((b) => b.rule({ points, ...stats }));

  const redeemCoupon = (item) => {
    if (points < item.cost) return alert("포인트가 부족해요 🙏");
    setPoints((p) => p - item.cost);
    setShop((s) => ({ ...s, coupons: [...s.coupons, { id: crypto.randomUUID(), name: item.name, at: nowIso() }] }));
    alert(`${item.name} 쿠폰이 발급되었어요!`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-white text-slate-800">
      <header className="sticky top-0 z-10 backdrop-blur bg-white/70 border-b">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🫙</span>
            <div>
              <h1 className="text-xl font-bold">보들보틀</h1>
              <p className="text-xs text-slate-500">작은 실천, 큰 변화 🌱</p>
            </div>
          </div>
          <Character level={level} exp={progress} />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-4">
        <TopSummary points={points} stats={stats} ownedBadges={ownedBadges} />

        <nav className="mt-2 grid grid-cols-5 gap-2">
          {[
            { k: "home", label: "메인" },
            { k: "missions", label: "미션" },
            { k: "diary", label: "일기" },
            { k: "friends", label: "친구" },
            { k: "profile", label: "프로필" },
          ].map((t) => (
            <button
              key={t.k}
              onClick={() => setTab(t.k)}
              className={cx(
                "py-2 rounded-2xl text-sm border shadow-sm",
                tab === t.k ? "bg-emerald-600 text-white" : "bg-white hover:bg-emerald-50"
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <section className="mt-4">
          {tab === "home" && (
            <Home
              missions={INITIAL_MISSIONS}
              completedToday={completedToday}
              onComplete={completeMission}
              onWriteDiary={() => setTab("diary")}
            />
          )}
          {tab === "missions" && (
            <MissionTab missions={INITIAL_MISSIONS} completedToday={completedToday} onComplete={completeMission} />
          )}
          {tab === "diary" && (
            <DiaryTab diary={diary} onAdd={addDiary} onLike={(id) => setDiary((d) => d.map((x) => (x.id === id ? { ...x, likes: x.likes + 1 } : x)))} />
          )}
          {tab === "friends" && <FriendsTab friends={friends} onCheer={cheerFriend} />}
          {tab === "profile" && (
            <ProfileTab
              level={level} exp={progress} points={points} stats={stats}
              reminder={reminder} setReminder={setReminder}
              badges={ownedBadges} redeem={redeemCoupon} shop={shop}
            />
          )}
        </section>
      </main>

      <footer className="py-8 text-center text-xs text-slate-500">ⓒ BodleBottle – Prototype</footer>
    </div>
  );
}

function Character({ level, exp }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative w-12 h-12 rounded-full bg-emerald-100 shadow-inner grid place-content-center">
        <span className="text-2xl">🫧</span>
        <span className="absolute -top-2 -right-2 text-xs bg-emerald-600 text-white px-2 py-0.5 rounded-full shadow">Lv.{level}</span>
      </div>
      <div className="w-32">
        <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden">
          <div className="h-2 bg-emerald-500" style={{ width: `${exp}%` }} />
        </div>
        <p className="text-[10px] text-right mt-1 text-slate-500">EXP {exp}%</p>
      </div>
    </div>
  );
}

function TopSummary({ points, stats, ownedBadges }) {
  return (
    <div className="grid md:grid-cols-3 gap-3">
      <Card title="오늘의 실천">
        <div className="text-sm">총 완료: <b>{stats.totalCompletions}</b></div>
        <div className="text-sm">연속 실천: <b>{stats.currentStreak}</b>일 (최고 {stats.bestStreak}일)</div>
      </Card>
      <Card title="포인트">
        <div className="text-2xl font-bold">{points} P</div>
        <div className="text-xs text-slate-500 mt-1">미션 완료로 포인트 적립</div>
      </Card>
      <Card title="배지">
        <div className="flex flex-wrap gap-2">
          {ownedBadges.length === 0
            ? <span className="text-xs text-slate-500">아직 획득한 배지가 없어요</span>
            : ownedBadges.map((b) => <span key={b.id} className="text-xs px-2 py-1 rounded-full bg-emerald-100">🏅 {b.name}</span>)}
        </div>
      </Card>
    </div>
  );
}

function Home({ missions, completedToday, onComplete, onWriteDiary }) {
  const [idx, setIdx] = useState(0);
  const visible = missions[idx];
  return (
    <div className="grid md:grid-cols-5 gap-4">
      <div className="md:col-span-3">
        <Card title="오늘의 미션">
          <div className="flex items-center justify-between">
            <button className="text-sm px-2 py-1 border rounded-lg" onClick={() => setIdx((i) => (i - 1 + missions.length) % missions.length)}>이전</button>
            <div className="text-center">
              <div className="text-lg font-semibold">{visible.title}</div>
              <p className="text-sm text-slate-600 mt-1">{visible.desc}</p>
              <p className="mt-2 text-emerald-700 text-sm">+{visible.pts}P</p>
              <button
                onClick={() => onComplete(visible)}
                disabled={!!completedToday[visible.id]}
                className={cx(
                  "mt-3 px-4 py-2 rounded-xl border shadow",
                  completedToday[visible.id] ? "bg-slate-100 text-slate-400 cursor-not-allowed" : "bg-emerald-600 text-white hover:bg-emerald-700"
                )}
              >
                {completedToday[visible.id] ? "완료됨" : "미션 완료하기"}
              </button>
            </div>
            <button className="text-sm px-2 py-1 border rounded-lg" onClick={() => setIdx((i) => (i + 1) % missions.length)}>다음</button>
          </div>
        </Card>
        <Card title="일일 탄소 절감 시각화">
          <EcoViz completed={Object.keys(completedToday).length} />
          <div className="text-xs text-slate-500 mt-2">* 미션 수에 비례해 나무가 자랍니다</div>
        </Card>
      </div>
      <div className="md:col-span-2">
        <Card title="빠른 기록">
          <QuickDiary onWrite={onWriteDiary} />
        </Card>
        <Card title="친구들과 함께">
          <p className="text-sm text-slate-600">친구와 같이 미션을 하고 공유하면 더 즐거워요!</p>
          <div className="mt-2 flex gap-2">
            <span className="text-2xl">👫</span>
            <span className="text-2xl">🤝</span>
            <span className="text-2xl">💬</span>
          </div>
        </Card>
      </div>
    </div>
  );
}

function MissionTab({ missions, completedToday, onComplete }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {missions.map((m) => (
        <Card key={m.id} title={m.title} subtitle={`+${m.pts}P`}>
          <p className="text-sm text-slate-600">{m.desc}</p>
          <button
            onClick={() => onComplete(m)}
            disabled={!!completedToday[m.id]}
            className={cx(
              "mt-3 px-4 py-2 rounded-xl border shadow",
              completedToday[m.id] ? "bg-slate-100 text-slate-400 cursor-not-allowed" : "bg-emerald-600 text-white hover:bg-emerald-700"
            )}
          >
            {completedToday[m.id] ? "오늘 완료됨" : "완료하기"}
          </button>
        </Card>
      ))}
    </div>
  );
}

function DiaryTab({ diary, onAdd, onLike }) {
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <DiaryEditor onAdd={onAdd} />
      <div className="space-y-3">
        {diary.length === 0 ? (
          <Empty label="아직 작성된 일기가 없어요. 오늘의 실천을 기록해보세요!" />
        ) : diary.map((d) => (
          <div key={d.id} className="border rounded-2xl p-4 bg-white shadow-sm">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-500">{fmtDate(d.createdAt)}</div>
              {d.shared && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100">공유됨 🌍</span>}
            </div>
            {d.photo && <img src={d.photo} alt="diary" className="w-full h-40 object-cover rounded-xl mt-2" />}
            <p className="text-sm mt-2 whitespace-pre-wrap">{d.text}</p>
            <div className="flex items-center gap-2 mt-3">
              <button onClick={() => onLike(d.id)} className="text-sm px-3 py-1 rounded-xl border">응원 {d.likes}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DiaryEditor({ onAdd }) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState("");
  const [shared, setShared] = useState(true);
  const handleAdd = () => {
    if (!text.trim() && !photo.trim()) return alert("내용 또는 사진을 입력해주세요");
    onAdd({ text, photo, shared });
    setText(""); setPhoto("");
  };
  return (
    <Card title="일기 작성">
      <textarea
        value={text} onChange={(e) => setText(e.target.value)}
        placeholder="오늘의 제로웨이스트 실천을 기록하세요"
        className="w-full h-28 p-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-300"
      />
      <input
        value={photo} onChange={(e) => setPhoto(e.target.value)}
        placeholder="이미지 URL (선택)"
        className="mt-2 w-full p-3 border rounded-xl"
      />
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
        친구와 공유하기
      </label>
      <button onClick={handleAdd} className="mt-3 px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700">저장</button>
    </Card>
  );
}

function FriendsTab({ friends, onCheer }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {friends.map((f) => (
        <Card key={f.id} title={f.name} subtitle={`연속 ${f.streak}일`}>
          <p className="text-sm text-slate-600">{f.last}</p>
          <div className="mt-2 flex items-center justify-between">
            <div className="text-sm">응원 받은 수: {f.cheering || 0}</div>
            <button onClick={() => onCheer(f.id)} className="px-3 py-1 rounded-xl border hover:bg-emerald-50">응원하기 💚</button>
          </div>
        </Card>
      ))}
    </div>
  );
}

function ProfileTab({ level, exp, points, stats, reminder, setReminder, badges, redeem, shop }) {
  const [hour, setHour] = useState(reminder.hour);
  const [minute, setMinute] = useState(reminder.minute);
  const [enabled, setEnabled] = useState(reminder.enabled);

  useEffect(() => { setReminder({ hour, minute, enabled }); }, [hour, minute, enabled]);

  const COUPONS = [
    { id: "c1", name: "카페 10% 할인", cost: 120 },
    { id: "c2", name: "텀블러 스티커", cost: 80 },
    { id: "c3", name: "무료 샷 추가", cost: 60 },
  ];

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <Card title="내 캐릭터">
        <Character level={level} exp={exp} />
        <div className="text-sm mt-2 text-slate-600">레벨이 오를수록 아바타와 꾸미기 요소가 확장돼요 ✨</div>
      </Card>

      <Card title="리마인더 설정">
        <div className="flex items-center gap-2">
          <select value={hour} onChange={(e) => setHour(+e.target.value)} className="border rounded-lg px-2 py-1">
            {Array.from({ length: 24 }).map((_, i) => <option key={i} value={i}>{String(i).padStart(2,"0")}</option>)}
          </select>
          <span>:</span>
          <select value={minute} onChange={(e) => setMinute(+e.target.value)} className="border rounded-lg px-2 py-1">
            {[0,10,20,30,40,50].map((m) => <option key={m} value={m}>{String(m).padStart(2,"0")}</option>)}
          </select>
          <label className="ml-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            활성화
          </label>
        </div>
        <p className="text-xs text-slate-500 mt-2">브라우저 알림 권한이 필요합니다.</p>
      </Card>

      <Card title="활동 요약">
        <ul className="text-sm list-disc ml-5 space-y-1">
          <li>총 미션 완료: {stats.totalCompletions}</li>
          <li>연속 실천: {stats.currentStreak}일 (최고 {stats.bestStreak}일)</li>
          <li>보유 포인트: {points}P</li>
        </ul>
        <div className="mt-2 flex flex-wrap gap-2">
          {badges.map((b) => <span key={b.id} className="text-xs px-2 py-1 rounded-full bg-emerald-100">🏅 {b.name}</span>)}
        </div>
      </Card>

      <Card title="포인트 상점">
        <div className="grid sm:grid-cols-3 gap-2">
          {COUPONS.map((c) => (
            <div key={c.id} className="p-3 border rounded-xl bg-white">
              <div className="font-semibold text-sm">{c.name}</div>
              <div className="text-xs text-slate-500">{c.cost}P</div>
              <button onClick={() => redeem(c)} className="mt-2 w-full text-sm px-3 py-1 rounded-xl border hover:bg-emerald-50">교환</button>
            </div>
          ))}
        </div>
        {shop.coupons?.length > 0 && (
          <div className="mt-3">
            <div className="text-sm font-semibold">내 쿠폰</div>
            <ul className="text-sm mt-1 space-y-1">
              {shop.coupons.map((cp) => (
                <li key={cp.id} className="flex items-center justify-between p-2 border rounded-lg">
                  <span>{cp.name}</span>
                  <span className="text-xs text-slate-500">{fmtDate(cp.at)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}

function QuickDiary({ onWrite }) {
  return (
    <div className="flex items-center gap-3">
      <div className="text-4xl">📸</div>
      <div className="text-sm text-slate-600">오늘의 실천을 사진과 함께 기록해보세요</div>
      <button onClick={onWrite} className="ml-auto px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700">일기 쓰기</button>
    </div>
  );
}

function EcoViz({ completed }) {
  const count = Math.min(5, completed + 1);
  return (
    <div className="flex items-end gap-2 h-24">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className={cx("flex-1 grid place-content-end", i < count ? "opacity-100" : "opacity-40")}>🌳</div>
      ))}
    </div>
  );
}

function Card({ title, subtitle, children }) {
  return (
    <div className="border rounded-2xl p-4 bg-white shadow-sm">
      {(title || subtitle) && (
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="font-semibold">{title}</h3>
          {subtitle && <div className="text-xs text-emerald-700">{subtitle}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

function Empty({ label }) {
  return (
    <div className="border-2 border-dashed rounded-2xl p-6 text-center text-slate-400 bg-white">{label}</div>
  );
}
