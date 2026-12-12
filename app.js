(() => {
  const STORAGE_KEY = "toefl_yuda_progress_v1";

  // Exact CFLT UDINUS (p. 24) Score Conversion Table
  const CONV_S1 = {50:68,49:67,48:66,47:65,46:63,45:62,44:61,43:60,42:59,41:58,40:57,39:57,38:56,37:55,36:54,35:54,34:53,33:52,32:52,31:51,30:51,29:50,28:49,27:49,26:48,25:48,24:47,23:47,22:46,21:45,20:45,19:44,18:43,17:42,16:41,15:41,14:37,13:38,12:37,11:35,10:33,9:32,8:32,7:31,6:30,5:29,4:28,3:27,2:26,1:25,0:24};
  const CONV_S2 = {40:68,39:67,38:65,37:63,36:61,35:60,34:58,33:57,32:56,31:55,30:54,29:53,28:52,27:51,26:50,25:49,24:48,23:47,22:46,21:45,20:44,19:43,18:42,17:41,16:40,15:40,14:38,13:37,12:36,11:35,10:33,9:31,8:29,7:27,6:26,5:25,4:23,3:22,2:21,1:20,0:20};
  const CONV_S3 = {50:67,49:66,48:65,47:63,46:61,45:60,44:59,43:58,42:57,41:56,40:55,39:54,38:54,37:53,36:52,35:52,34:51,33:50,32:49,31:48,30:48,29:47,28:46,27:46,26:45,25:44,24:43,23:43,22:42,21:41,20:40,19:39,18:38,17:37,16:36,15:35,14:34,13:32,12:31,11:30,10:29,9:28,8:28,7:27,6:26,5:25,4:24,3:23,2:23,1:22,0:21};

  let state = {
    answers: {},    // { qid: chosenOption }
    bookmarks: {},  // { qid: true }
    mode: "practice", // "practice" | "review"
    dark: false,
    fontScale: 1
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = { ...state, ...parsed };
      }
    } catch (e) {}
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  // --- MODE & THEME ---
  function applyMode() {
    document.body.classList.toggle("mode-practice", state.mode === "practice");
    document.body.classList.toggle("mode-review", state.mode === "review");
    document.querySelectorAll(".mode-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });
  }

  function applyTheme() {
    document.body.classList.toggle("dark", !!state.dark);
    document.documentElement.style.setProperty("--font-scale", String(state.fontScale || 1));
    const darkBtn = document.getElementById("btnDark");
    if (darkBtn) darkBtn.textContent = state.dark ? "☀️ Terang" : "🌙 Gelap";
  }

  // --- TABS & SUBTABS ---
  function closeSidebar() {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarBackdrop")?.classList.remove("open");
  }

  function switchTab(tabId) {
    document.querySelectorAll(".nav-btn, .mnav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === "tab-" + tabId));
    closeSidebar();
    if (tabId === "review") renderReviewDeck();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function initSubtabs() {
    document.querySelectorAll(".subtab-bar").forEach(bar => {
      bar.addEventListener("click", (e) => {
        const btn = e.target.closest(".subtab-btn");
        if (!btn) return;
        const target = btn.dataset.sub;
        const container = bar.parentElement;
        bar.querySelectorAll(".subtab-btn").forEach(b => b.classList.toggle("active", b === btn));
        container.querySelectorAll(":scope > .subpanel").forEach(sp => {
          sp.classList.toggle("active", sp.id === target);
        });
      });
    });
  }

  // --- INTERACTIVE QUESTION GRADING ---
  function applyCardState(card) {
    const qid = card.dataset.qid;
    const ans = card.dataset.ans;
    const chosen = state.answers[qid];
    const isBookmarked = !!state.bookmarks[qid];

    const bmBtn = card.querySelector(".bm-btn");
    if (bmBtn) {
      bmBtn.classList.toggle("bookmarked", isBookmarked);
      bmBtn.textContent = isBookmarked ? "★ Ditandai" : "☆ Tandai";
    }

    card.classList.remove("answered", "is-correct", "is-wrong");
    card.querySelectorAll(".user-wrong, .is-right").forEach(el => el.classList.remove("user-wrong", "is-right"));

    if (chosen) {
      card.classList.add("answered");
      const ok = chosen === ans;
      card.classList.add(ok ? "is-correct" : "is-wrong");

      // Mark MC options
      card.querySelectorAll(".q-opt").forEach(opt => {
        if (opt.dataset.opt === chosen && !ok) opt.classList.add("user-wrong");
      });
      // Mark WE segments
      card.querySelectorAll(".we-seg").forEach(seg => {
        if (seg.dataset.opt === chosen && !ok) seg.classList.add("user-wrong");
      });
      // Mark quick-choice buttons
      card.querySelectorAll(".qc-btn").forEach(btn => {
        if (btn.dataset.opt === ans) btn.classList.add("is-right");
        if (btn.dataset.opt === chosen && !ok) btn.classList.add("user-wrong");
      });
    }
  }

  function handleAnswer(card, chosen) {
    const qid = card.dataset.qid;
    if (!qid) return;
    state.answers[qid] = chosen;
    saveState();
    applyCardState(card);
    updateStats();
  }

  function initQuestionInteractions() {
    document.querySelectorAll(".q-card[data-qid]").forEach(card => {
      applyCardState(card);

      card.addEventListener("click", (e) => {
        // Bookmark button
        const bmBtn = e.target.closest(".bm-btn");
        if (bmBtn) {
          const qid = card.dataset.qid;
          if (state.bookmarks[qid]) delete state.bookmarks[qid];
          else state.bookmarks[qid] = true;
          saveState();
          applyCardState(card);
          updateStats();
          return;
        }
        // Toggle explanation
        const expBtn = e.target.closest(".exp-toggle-btn");
        if (expBtn) {
          card.classList.toggle("show-exp");
          expBtn.textContent = card.classList.contains("show-exp") ? "🙈 Sembunyikan Pembahasan" : "👁️ Lihat Pembahasan";
          return;
        }
        // Toggle listening script
        const scrBtn = e.target.closest(".script-toggle-btn");
        if (scrBtn) {
          card.classList.toggle("show-script");
          scrBtn.textContent = card.classList.contains("show-script") ? "🙈 Sembunyikan Transkrip" : "📜 Tampilkan Transkrip";
          return;
        }
        // Retry single question
        const retryBtn = e.target.closest(".retry-btn");
        if (retryBtn) {
          delete state.answers[card.dataset.qid];
          card.classList.remove("show-exp", "show-script");
          saveState();
          applyCardState(card);
          updateStats();
          return;
        }
        // Option click (MC)
        const opt = e.target.closest(".q-opt[data-opt]");
        if (opt) {
          handleAnswer(card, opt.dataset.opt);
          return;
        }
        // Written Expression segment click
        const seg = e.target.closest(".we-seg[data-opt]");
        if (seg) {
          handleAnswer(card, seg.dataset.opt);
          return;
        }
        // Quick-choice button click (WE, C/I, Reading Q41-50)
        const qcb = e.target.closest(".qc-btn[data-opt]");
        if (qcb) {
          handleAnswer(card, qcb.dataset.opt);
          return;
        }
      });
    });
  }

  // --- STATS & DASHBOARD ---
  function updateStats() {
    const cards = Array.from(document.querySelectorAll(".q-card[data-qid]"));
    const total = cards.length;
    let answered = 0, correct = 0, wrong = 0, bookmarked = 0;
    const bySec = { listening: [0, 0, 0], structure: [0, 0, 0], reading: [0, 0, 0] };

    cards.forEach(c => {
      const qid = c.dataset.qid;
      const sec = c.dataset.sec || "other";
      if (bySec[sec]) bySec[sec][0]++;
      if (state.bookmarks[qid]) bookmarked++;
      const ch = state.answers[qid];
      if (ch) {
        answered++;
        if (bySec[sec]) bySec[sec][1]++;
        if (ch === c.dataset.ans) {
          correct++;
          if (bySec[sec]) bySec[sec][2]++;
        } else {
          wrong++;
        }
      }
    });

    const pct = total ? Math.round((answered / total) * 100) : 0;
    const acc = answered ? Math.round((correct / answered) * 100) : 0;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt("sbProgText", `${answered} / ${total} soal (${pct}%)`);
    const bar = document.getElementById("sbProgBar");
    if (bar) bar.style.width = pct + "%";

    setTxt("statAnswered", `${answered} / ${total}`);
    setTxt("statCorrect", `${correct} (${acc}%)`);
    setTxt("statWrong", String(wrong));
    setTxt("statBookmarked", String(bookmarked));
    setTxt("navReviewBadge", String(wrong + bookmarked));

    ["listening", "structure", "reading"].forEach(sec => {
      const [t, a, ok] = bySec[sec];
      setTxt(`secStat-${sec}`, `${a}/${t} dijawab • ${ok} benar`);
    });
  }

  // --- REVIEW DECK (WRONG & BOOKMARKED) ---
  function renderReviewDeck() {
    const host = document.getElementById("reviewDeckHost");
    if (!host) return;
    const filter = document.querySelector("#reviewFilterBar .filter-pill.active")?.dataset.rfilter || "all";
    const cards = Array.from(document.querySelectorAll(".q-card[data-qid]")).filter(c => {
      const qid = c.dataset.qid;
      const isWrong = state.answers[qid] && state.answers[qid] !== c.dataset.ans;
      const isBm = !!state.bookmarks[qid];
      if (filter === "wrong") return isWrong;
      if (filter === "bookmarked") return isBm;
      return isWrong || isBm;
    });

    if (!cards.length) {
      host.innerHTML = `<div class="callout step"><span class="callout-title">🎉 Belum Ada Soal Salah atau Ditandai!</span>Mulai kerjakan latihan di <b>Mode Latihan</b> atau klik tombol <b>☆ Tandai</b> pada soal sulit. Semua soal yang salah atau ditandai akan otomatis terkumpul di sini untuk diulang!</div>`;
      return;
    }

    host.innerHTML = "";
    cards.forEach(orig => {
      const clone = orig.cloneNode(true);
      clone.classList.add("show-exp", "show-script");
      const jumpBtn = document.createElement("button");
      jumpBtn.className = "mini-btn";
      jumpBtn.textContent = "↗ Buka Asli";
      jumpBtn.addEventListener("click", () => {
        const sec = orig.dataset.sec;
        switchTab(sec);
        // Activate the parent subpanel if any
        const sp = orig.closest(".subpanel");
        if (sp) {
          const parent = sp.parentElement;
          parent.querySelectorAll(":scope > .subpanel").forEach(x => x.classList.toggle("active", x === sp));
          const bar = parent.querySelector(":scope > .subtab-bar");
          if (bar) bar.querySelectorAll(".subtab-btn").forEach(b => b.classList.toggle("active", b.dataset.sub === sp.id));
        }
        setTimeout(() => orig.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
      });
      const actions = clone.querySelector(".q-actions");
      if (actions) actions.prepend(jumpBtn);
      host.appendChild(clone);
    });
  }

  // --- SEARCH & FILTER ---
  function initFilters() {
    document.querySelectorAll(".filter-bar[data-scope]").forEach(bar => {
      const scopeEl = document.getElementById(bar.dataset.scope);
      if (!scopeEl) return;
      const searchInput = bar.querySelector(".search-input");
      let activeStatus = "all";

      const runFilter = () => {
        const q = (searchInput?.value || "").trim().toLowerCase();
        scopeEl.querySelectorAll(".q-card[data-qid]").forEach(c => {
          const qid = c.dataset.qid;
          const ans = state.answers[qid];
          let okStatus = true;
          if (activeStatus === "unanswered") okStatus = !ans;
          else if (activeStatus === "wrong") okStatus = ans && ans !== c.dataset.ans;
          else if (activeStatus === "bookmarked") okStatus = !!state.bookmarks[qid];

          const okText = !q || c.textContent.toLowerCase().includes(q);
          c.style.display = (okStatus && okText) ? "" : "none";
        });
      };

      if (searchInput) searchInput.addEventListener("input", runFilter);
      bar.querySelectorAll(".filter-pill").forEach(pill => {
        pill.addEventListener("click", () => {
          bar.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
          pill.classList.add("active");
          activeStatus = pill.dataset.filter;
          runFilter();
        });
      });
    });

    const revBar = document.getElementById("reviewFilterBar");
    if (revBar) {
      revBar.addEventListener("click", (e) => {
        const pill = e.target.closest(".filter-pill");
        if (!pill) return;
        revBar.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        renderReviewDeck();
      });
    }
  }

  // --- YOUTUBE EMBED CONTROLS ---
  function initYouTubeCards() {
    const isFileProto = window.location.protocol === "file:";
    document.querySelectorAll(".yt-card").forEach(card => {
      const wrap = card.querySelector(".yt-frame-wrap");
      const iframe = card.querySelector("iframe");
      const extLink = card.querySelector(".yt-ext-link");

      if (isFileProto && wrap && !card.querySelector(".yt-file-warn")) {
        const warn = document.createElement("div");
        warn.className = "yt-file-warn";
        warn.innerHTML = `⚠️ <b>Info Pemutar YouTube:</b> Anda membuka file lewat <code>file://</code> sehingga YouTube memblokir embed (<b>Error 153</b>). Jalankan lewat <b>MULAI_BELAJAR.bat</b> atau buka versi online di <b>GitHub Pages</b> agar video langsung bisa diputar!`;
        card.insertBefore(warn, wrap);
      }

      const audioBtn = card.querySelector(".yt-audio-btn");
      if (audioBtn) {
        audioBtn.addEventListener("click", () => {
          const on = wrap.classList.toggle("audio-only");
          audioBtn.classList.toggle("active", on);
          audioBtn.textContent = on ? "👁️ Tampilkan Video" : "🙈 Mode Fokus Audio";
        });
      }

      const pinBtn = card.querySelector(".yt-pin-btn");
      const controls = card.querySelector(".yt-controls");
      const head = card.querySelector(".yt-head");

      // Add compact size toggle button (shown only when pinned)
      let sizeBtn = card.querySelector(".yt-size-btn");
      if (!sizeBtn && controls) {
        sizeBtn = document.createElement("button");
        sizeBtn.type = "button";
        sizeBtn.className = "yt-btn yt-size-btn";
        sizeBtn.textContent = "➖ Kecil";
        sizeBtn.title = "Perkecil / Perbesar Mini-Player";
        controls.insertBefore(sizeBtn, pinBtn ? pinBtn.nextSibling : null);
      }

      const clampPosition = () => {
        if (!card.classList.contains("pinned") || !card.style.left) return;
        const rect = card.getBoundingClientRect();
        const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
        const maxTop = Math.max(8, window.innerHeight - rect.height - 8);
        const curLeft = parseFloat(card.style.left) || 8;
        const curTop = parseFloat(card.style.top) || 8;
        card.style.left = Math.min(Math.max(8, curLeft), maxLeft) + "px";
        card.style.top = Math.min(Math.max(8, curTop), maxTop) + "px";
      };

      const resetPinPos = (el) => {
        el.classList.remove("pinned", "compact");
        el.style.left = "";
        el.style.top = "";
        el.style.right = "";
        el.style.bottom = "";
        const pb = el.querySelector(".yt-pin-btn");
        if (pb) { pb.classList.remove("active"); pb.textContent = "📌 Sematkan (Mini)"; }
        const sb = el.querySelector(".yt-size-btn");
        if (sb) sb.textContent = "➖ Kecil";
      };

      if (sizeBtn) {
        sizeBtn.addEventListener("click", () => {
          const isCompact = card.classList.toggle("compact");
          sizeBtn.textContent = isCompact ? "➕ Besar" : "➖ Kecil";
          requestAnimationFrame(clampPosition);
        });
      }

      if (pinBtn) {
        pinBtn.addEventListener("click", () => {
          const willPin = !card.classList.contains("pinned");
          // Unpin any other pinned player so only one floats at a time
          document.querySelectorAll(".yt-card.pinned").forEach(other => {
            if (other !== card) resetPinPos(other);
          });
          if (willPin) {
            card.classList.add("pinned");
            pinBtn.classList.add("active");
            pinBtn.textContent = "📌 Lepas Pin";
            // Anchor initial position using explicit left/top so dragging is seamless
            requestAnimationFrame(() => {
              const r = card.getBoundingClientRect();
              card.style.left = Math.max(8, r.left) + "px";
              card.style.top = Math.max(8, r.top) + "px";
              card.style.right = "auto";
              card.style.bottom = "auto";
            });
          } else {
            resetPinPos(card);
          }
        });
      }

      // Drag & Drop (Mouse + Touch via Pointer Events) on .yt-head when pinned
      if (head) {
        let dragging = false;
        let startX = 0, startY = 0, origLeft = 0, origTop = 0;

        head.addEventListener("pointerdown", (e) => {
          if (!card.classList.contains("pinned")) return;
          if (e.target.closest("button, a")) return;
          dragging = true;
          const r = card.getBoundingClientRect();
          origLeft = r.left;
          origTop = r.top;
          startX = e.clientX;
          startY = e.clientY;
          card.style.left = origLeft + "px";
          card.style.top = origTop + "px";
          card.style.right = "auto";
          card.style.bottom = "auto";
          document.body.classList.add("dragging-yt");
          head.setPointerCapture?.(e.pointerId);
          e.preventDefault();
        });

        head.addEventListener("pointermove", (e) => {
          if (!dragging) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          const maxLeft = Math.max(8, window.innerWidth - card.offsetWidth - 8);
          const maxTop = Math.max(8, window.innerHeight - card.offsetHeight - 8);
          const nextLeft = Math.min(Math.max(8, origLeft + dx), maxLeft);
          const nextTop = Math.min(Math.max(8, origTop + dy), maxTop);
          card.style.left = nextLeft + "px";
          card.style.top = nextTop + "px";
        });

        const endDrag = (e) => {
          if (!dragging) return;
          dragging = false;
          document.body.classList.remove("dragging-yt");
          try { head.releasePointerCapture?.(e.pointerId); } catch (_) {}
        };
        head.addEventListener("pointerup", endDrag);
        head.addEventListener("pointercancel", endDrag);
      }

      window.addEventListener("resize", clampPosition);

      card.querySelectorAll(".yt-track-btn").forEach(tbtn => {
        tbtn.addEventListener("click", () => {
          const vid = tbtn.dataset.vid;
          card.querySelectorAll(".yt-track-btn").forEach(b => b.classList.remove("active"));
          tbtn.classList.add("active");
          if (iframe) iframe.src = `https://www.youtube.com/embed/${vid}?rel=0`;
          if (extLink) extLink.href = `https://www.youtube.com/watch?v=${vid}`;
        });
      });
    });
  }

  // --- INTERACTIVE SCORE CALCULATOR ---
  function initCalculator() {
    const s1 = document.getElementById("calcS1");
    const s2 = document.getElementById("calcS2");
    const s3 = document.getElementById("calcS3");
    if (!s1 || !s2 || !s3) return;

    const updateCalc = () => {
      const v1 = parseInt(s1.value, 10);
      const v2 = parseInt(s2.value, 10);
      const v3 = parseInt(s3.value, 10);
      const c1 = CONV_S1[v1] ?? 24;
      const c2 = CONV_S2[v2] ?? 20;
      const c3 = CONV_S3[v3] ?? 21;
      const total = Math.round(((c1 + c2 + c3) / 3) * 10);

      document.getElementById("lblS1").textContent = `${v1}/50 → Konversi: ${c1}`;
      document.getElementById("lblS2").textContent = `${v2}/40 → Konversi: ${c2}`;
      document.getElementById("lblS3").textContent = `${v3}/50 → Konversi: ${c3}`;
      document.getElementById("calcTotal").textContent = String(total);

      let badge = "Perlu Penguatan Dasar (< 450)";
      if (total >= 550) badge = "🏆 Luar Biasa! Standar Beasiswa / Pascasarjana (550+)";
      else if (total >= 500) badge = "🌟 Sangat Baik! Memenuhi Target Profesional (500+)";
      else if (total >= 450) badge = "✅ Baik! Memenuhi Target Lulus Umum (450+)";
      document.getElementById("calcLevel").textContent = badge;
    };

    [s1, s2, s3].forEach(el => el.addEventListener("input", updateCalc));
    updateCalc();
  }

  // --- EXAM TIMER ---
  function initTimer() {
    let seconds = 25 * 60;
    let interval = null;
    const disp = document.getElementById("timerDisplay");
    const box = document.getElementById("timerBox");
    const preset = document.getElementById("timerPreset");
    const btnStart = document.getElementById("timerStart");
    const btnReset = document.getElementById("timerReset");

    const render = () => {
      const m = Math.floor(seconds / 60);
      const s = seconds % 60;
      disp.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      box.classList.toggle("urgent", seconds > 0 && seconds <= 180);
    };

    preset.addEventListener("change", () => {
      clearInterval(interval);
      interval = null;
      btnStart.textContent = "▶";
      seconds = parseInt(preset.value, 10) * 60;
      render();
    });

    btnStart.addEventListener("click", () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
        btnStart.textContent = "▶";
      } else {
        btnStart.textContent = "⏸";
        interval = setInterval(() => {
          if (seconds > 0) {
            seconds--;
            render();
          } else {
            clearInterval(interval);
            interval = null;
            btnStart.textContent = "▶";
            alert("⏰ Waktu ujian habis! Segera cek sisa jawabanmu.");
          }
        }, 1000);
      }
    });

    btnReset.addEventListener("click", () => {
      clearInterval(interval);
      interval = null;
      btnStart.textContent = "▶";
      seconds = parseInt(preset.value, 10) * 60;
      render();
    });

    render();
  }

  // --- FLASHCARDS ---
  function initFlashcards() {
    document.querySelectorAll(".fc-card").forEach(card => {
      card.addEventListener("click", () => card.classList.toggle("flipped"));
    });
    const fcBar = document.getElementById("fcFilterBar");
    if (fcBar) {
      fcBar.addEventListener("click", (e) => {
        const pill = e.target.closest(".filter-pill");
        if (!pill) return;
        fcBar.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        const cat = pill.dataset.fccat;
        document.querySelectorAll(".fc-card").forEach(c => {
          c.style.display = (cat === "all" || c.dataset.fccat === cat) ? "" : "none";
        });
      });
    }
  }

  // --- BOOTSTRAP ---
  document.addEventListener("DOMContentLoaded", () => {
    loadState();
    applyMode();
    applyTheme();
    initSubtabs();
    initQuestionInteractions();
    initFilters();
    initYouTubeCards();
    initCalculator();
    initTimer();
    initFlashcards();
    updateStats();

    // Sidebar & Mobile Bottom Nav
    document.querySelectorAll(".nav-btn, .mnav-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Mobile menu & backdrop
    document.getElementById("menuToggle")?.addEventListener("click", () => {
      const open = document.getElementById("sidebar")?.classList.toggle("open");
      document.getElementById("sidebarBackdrop")?.classList.toggle("open", !!open);
    });
    document.getElementById("sidebarBackdrop")?.addEventListener("click", closeSidebar);

    // Passage Line vs Paragraph mode toggle
    document.querySelectorAll(".passage-mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const box = btn.closest(".passage-box");
        if (!box) return;
        const isPara = box.classList.toggle("para-mode");
        btn.textContent = isPara ? "🔢 Mode Baris TOEFL" : "📄 Mode Paragraf";
      });
    });

    // Global mode toggle
    document.querySelectorAll(".mode-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        saveState();
        applyMode();
      });
    });

    // Theme & font size
    document.getElementById("btnDark")?.addEventListener("click", () => {
      state.dark = !state.dark;
      saveState();
      applyTheme();
    });
    document.getElementById("btnFontDown")?.addEventListener("click", () => {
      state.fontScale = Math.max(0.85, +(state.fontScale - 0.08).toFixed(2));
      saveState();
      applyTheme();
    });
    document.getElementById("btnFontUp")?.addEventListener("click", () => {
      state.fontScale = Math.min(1.3, +(state.fontScale + 0.08).toFixed(2));
      saveState();
      applyTheme();
    });

    // Reset progress
    document.getElementById("btnResetAll")?.addEventListener("click", () => {
      if (!confirm("Hapus semua riwayat jawaban dan tanda bookmark? (Bisa mulai latihan dari nol lagi)")) return;
      state.answers = {};
      state.bookmarks = {};
      saveState();
      document.querySelectorAll(".q-card[data-qid]").forEach(c => {
        c.classList.remove("show-exp", "show-script");
        applyCardState(c);
      });
      updateStats();
      renderReviewDeck();
    });
  });
})();
