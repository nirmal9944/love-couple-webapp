/* app.js
   Full app logic: tabs, localStorage data, map (Leaflet), weather (OpenWeatherMap),
   playlist embed, voice notes (MediaRecorder), album, notes, goals, journal, chat.
   Mobile-first demo (no backend). */

(() => {
  // ---------- Helpers ----------
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const LS = localStorage;
  const load = (k, d) => {
    try {
      const v = LS.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch {
      return d;
    }
  };
  const save = (k, v) => LS.setItem(k, JSON.stringify(v));
  const now = () => Date.now();

  // ---------- LocalStorage keys ----------
  const K_CHAT = 'briefly_chat';
  const K_ALBUM = 'briefly_album';
  const K_NOTES = 'briefly_notes';
  const K_DATES = 'briefly_dates';
  const K_GOALS = 'briefly_goals';
  const K_JOURNAL = 'briefly_journal';
  const K_MEMORIES = 'briefly_memories';
  const K_VOICE = 'briefly_voice_meta';
  const K_PLAYLIST = 'briefly_playlist';

  // ---------- UI boot ----------
  const app = $('#app');
  const main = $('#main');

  // Floating hearts background (animated)
  const heartContainer = document.createElement('div');
  heartContainer.className = 'floating-hearts';
  app.appendChild(heartContainer);

  function spawnHearts(n = 15) {
    heartContainer.innerHTML = '';
    const hearts = ['💖', '💗', '💓', '💕'];
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'heart';
      el.style.left = (Math.random() * 100) + '%';
      el.style.fontSize = (14 + Math.random() * 28) + 'px';
      el.style.animationDuration = (5 + Math.random() * 8) + 's';
      el.style.animationDelay = (Math.random() * 5) + 's';
      el.textContent = hearts[Math.floor(Math.random() * hearts.length)];
      heartContainer.appendChild(el);
    }
  }
  spawnHearts();

  // Render home template (index.html includes tpl-home template)
  const tpl = document.getElementById('tpl-home').content.cloneNode(true);
  main.appendChild(tpl);

  // ---------- Navigation ----------
  const navItems = $$('.nav-item');
  navItems.forEach(it => it.addEventListener('click', () => {
    navItems.forEach(i => i.classList.remove('active'));
    it.classList.add('active');
    const nav = it.dataset.nav;
    if (nav === 'home') showHome();
    else showSection(nav);
  }));

  // Tab click handling (delegated)
  document.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (tab) {
      $$('.tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activateTab(tab.dataset.tab);
    }
  });

  function showHome() {
    main.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function showSection(name) {
    if (name === 'chat') activateTab('chat');
    else if (name === 'album') activateTab('album');
    else if (name === 'map') activateTab('map');
    else if (name === 'more') activateTab('playlist');
  }

  // Tab contents container
  const tabContents = $('#tabContents');

  // Build panes (created once)
  const panes = {
    chat: buildChatPane(),
    dates: buildDatesPane(),
    album: buildAlbumPane(),
    notes: buildNotesPane(),
    goals: buildGoalsPane(),
    journal: buildJournalPane(),
    playlist: buildPlaylistPane(),
    voice: buildVoicePane(),
    map: buildMapPane(),
    weather: buildWeatherPane()
  };

  // Insert panes to DOM (hide all except chat)
  Object.entries(panes).forEach(([k, el]) => {
    el.id = 'tab-' + k;
    if (k !== 'chat') el.classList.add('hidden');
    tabContents.appendChild(el);
  });

  // Activate tab function
  function activateTab(name) {
    $$('#tabContents > div').forEach(d => d.classList.add('hidden'));
    const el = $('#tab-' + name);
    if (el) el.classList.remove('hidden');
    if (name === 'map') setTimeout(() => initMapIfNeeded(), 120);
    if (name === 'weather') fetchWeather();
  }

  // ---------- Chat Pane ----------
  function buildChatPane() {
    const card = document.createElement('div');
    card.className = 'card chat-card';
    const div = document.createElement('div');
    div.className = 'chat-window';
    const msgs = document.createElement('div');
    msgs.className = 'msgs';
    msgs.id = 'messages';
    const inputRow = document.createElement('div');
    inputRow.className = 'chat-input';
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'chatInput';
    input.placeholder = 'Send a message...';
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.textContent = 'Send';
    btn.addEventListener('click', () => {
      const v = input.value.trim();
      if (!v) return;
      sendChat(v);
      input.value = '';
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btn.click();
    });
    inputRow.appendChild(input);
    inputRow.appendChild(btn);
    div.appendChild(msgs);
    div.appendChild(inputRow);
    card.appendChild(div);
    renderChat();
    return card;
  }

  function renderChat() {
    const list = load(K_CHAT, []);
    const msgs = $('#messages');
    if (!msgs) return;
    msgs.innerHTML = '';
    list.forEach(m => {
      const d = document.createElement('div');
      d.className = 'bubble ' + (m.me ? 'me' : 'them');
      d.innerHTML = `
        <div class="chat-text">${escapeHtml(m.text)}</div>
        <div class="small chat-time">${new Date(m.ts).toLocaleTimeString()}</div>
      `;
      msgs.appendChild(d);
    });
    msgs.scrollTop = msgs.scrollHeight;
  }

  function sendChat(text) {
    const list = load(K_CHAT, []);
    list.push({ text, ts: now(), me: true });
    save(K_CHAT, list);
    renderChat();
  }

  // ---------- Dates Pane ----------
  function buildDatesPane() {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <h4>Important dates</h4>
      <div class="form-row">
        <label for="date-name">Anniversary / Event name</label>
        <input type="text" id="date-name" placeholder="e.g. Anniversary" />
        <label for="date-dt">Date & time</label>
        <input type="datetime-local" id="date-dt" />
        <div class="row">
          <button class="btn" id="addDateBtn">Add</button>
          <button class="btn ghost" id="clearDatesBtn">Clear</button>
        </div>
      </div>
      <div id="datesList" style="margin-top:12px"></div>
    `;
    setTimeout(() => {
      el.querySelector('#addDateBtn').addEventListener('click', () => {
        const n = el.querySelector('#date-name').value.trim();
        const dt = el.querySelector('#date-dt').value;
        if (!n || !dt) return alert('Enter name & date');
        const arr = load(K_DATES, []);
        arr.push({ name: n, dt });
        save(K_DATES, arr);
        el.querySelector('#date-name').value = '';
        el.querySelector('#date-dt').value = '';
        renderDates(el.querySelector('#datesList'));
      });
      el.querySelector('#clearDatesBtn').addEventListener('click', () => {
        save(K_DATES, []);
        renderDates(el.querySelector('#datesList'));
      });
      renderDates(el.querySelector('#datesList'));
    }, 50);
    return el;
  }

  function renderDates(container) {
    const arr = load(K_DATES, []);
    container.innerHTML = '';
    if (arr.length === 0) {
      container.textContent = 'No important dates added yet.';
      return;
    }
    arr.forEach(d => {
      const row = document.createElement('div');
      row.className = 'row';
      row.style.justifyContent = 'space-between';
      row.innerHTML = `
        <div>
          <strong>${escapeHtml(d.name)}</strong>
          <div class="small">${new Date(d.dt).toLocaleString()}</div>
        </div>
        <div class="small countdown">${countdownTo(d.dt)}</div>
      `;
      container.appendChild(row);
    });
  }

  // ---------- Album Pane ----------
  function buildAlbumPane() {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:center">
        <h4>Shared Album</h4>
      </div>
      <input type="file" id="albumUploadInput" accept="image/*" />
      <div class="grid" id="albumGrid" style="margin-top:8px"></div>
    `;
    setTimeout(() => {
      const up = el.querySelector('#albumUploadInput');
      up.addEventListener('change', () => {
        const f = up.files[0];
        if (!f) return;
        if (!f.type.startsWith('image/')) {
          alert('Only image files allowed!');
          up.value = '';
          return;
        }
        const fr = new FileReader();
        fr.onload = () => {
          const arr = load(K_ALBUM, []);
          arr.unshift({ data: fr.result, ts: now() });
          save(K_ALBUM, arr);
          renderAlbum(el.querySelector('#albumGrid'));
          up.value = '';
        };
        fr.readAsDataURL(f);
      });
      renderAlbum(el.querySelector('#albumGrid'));
    }, 50);
    return el;
  }

  function renderAlbum(grid) {
    const arr = load(K_ALBUM, []);
    grid.innerHTML = '';
    if (arr.length === 0) {
      grid.textContent = 'No photos uploaded yet.';
      return;
    }
    arr.forEach(it => {
      const d = document.createElement('div');
      d.className = 'thumb';
      const img = document.createElement('img');
      img.src = it.data;
      img.alt = 'Photo';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      d.appendChild(img);
      grid.appendChild(d);
      d.addEventListener('click', () => {
        const w = window.open('');
        w.document.write(`<html><head><title>Photo</title></head><body style="margin:0;display:flex;align-items:center;justify-content:center;background:#000;"><img src="${it.data}" style="max-width:100vw;max-height:100vh;" /></body></html>`);
        w.document.close();
      });
    });
  }

  // ---------- Notes Pane ----------
  function buildNotesPane() {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <h4>Love Notes</h4>
      <div style="display:flex;gap:8px;overflow:auto;padding:6px" id="notesWrap"></div>
      <div style="margin-top:8px" class="row">
        <input type="text" id="noteText" placeholder="Write a quick note..." />
        <button class="btn" id="addNoteBtn">Add</button>
      </div>
    `;
    setTimeout(() => {
      renderNotes(el.querySelector('#notesWrap'));
      el.querySelector('#addNoteBtn').addEventListener('click', () => {
        const v = el.querySelector('#noteText').value.trim();
        if (!v) return;
        const arr = load(K_NOTES, []);
        arr.unshift({ text: v, ts: now() });
        save(K_NOTES, arr);
        el.querySelector('#noteText').value = '';
        renderNotes(el.querySelector('#notesWrap'));
      });
    }, 50);
    return el;
  }

  function renderNotes(wrap) {
    const arr = load(K_NOTES, []);
    wrap.innerHTML = '';
    if (arr.length === 0) {
      wrap.textContent = 'No notes yet.';
      return;
    }
    arr.forEach(n => {
      const d = document.createElement('div');
      d.className = 'note';
      d.innerHTML = `
        <div class="small">${new Date(n.ts).toLocaleDateString()}</div>
        <div style="margin-top:6px">${escapeHtml(n.text)}</div>
      `;
      wrap.appendChild(d);
    });
  }

  // ---------- Goals Pane ----------
  function buildGoalsPane() {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <h4>Couple Goals</h4>
      <div id="goalsList"></div>
      <div class="row" style="margin-top:8px">
        <input type="text" id="goalInput" placeholder="Add a romantic goal..." />
        <button class="btn" id="addGoalBtn">Add</button>
      </div>
    `;
    setTimeout(() => {
      renderGoals(el.querySelector('#goalsList'));
      el.querySelector('#addGoalBtn').addEventListener('click', () => {
        const v = el.querySelector('#goalInput').value.trim();
        if (!v) return;
        const arr = load(K_GOALS, []);
        arr.unshift({ text: v, done: false });
        save(K_GOALS, arr);
        el.querySelector('#goalInput').value = '';
        renderGoals(el.querySelector('#goalsList'));
      });
    }, 50);
    return el;
  }

  function renderGoals(container) {
    const arr = load(K_GOALS, []);
    container.innerHTML = '';
    if (arr.length === 0) {
      container.textContent = 'No goals added yet.';
      return;
    }
    arr.forEach((g, i) => {
      const row = document.createElement('div');
      row.className = 'row';
      row.style.justifyContent = 'space-between';
      row.style.alignItems = 'center';
      row.style.padding = '8px 0';
      row.innerHTML = `
        <div>
          <input type="checkbox" ${g.done ? 'checked' : ''} data-idx="${i}" />
          <strong>${escapeHtml(g.text)}</strong>
        </div>
        <div class="small">${g.done ? '♥' : ''}</div>
      `;
      container.appendChild(row);
      row.querySelector('input').addEventListener('change', (e) => {
        g.done = e.target.checked;
        save(K_GOALS, arr);
        renderGoals(container);
      });
    });
  }

  // ---------- Journal Pane ----------
  function buildJournalPane() {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <h4>Shared Journal</h4>
      <textarea id="journalEntry" rows="4" placeholder="Write today's feelings..."></textarea>
      <div class="row" style="margin-top:8px">
        <button class="btn" id="saveJournalBtn">Save</button>
        <button class="btn ghost" id="viewJournalBtn">View entries</button>
      </div>
      <div id="journalList" style="margin-top:8px"></div>
    `;
    setTimeout(() => {
      el.querySelector('#saveJournalBtn').addEventListener('click', () => {
        const v = el.querySelector('#journalEntry').value.trim();
        if (!v) return;
        const arr = load(K_JOURNAL, []);
        arr.unshift({ text: v, ts: now() });
        save(K_JOURNAL, arr);
        el.querySelector('#journalEntry').value = '';
        renderJournal(el.querySelector('#journalList'));
      });
      el.querySelector('#viewJournalBtn').addEventListener('click', () => renderJournal(el.querySelector('#journalList')));
      renderJournal(el.querySelector('#journalList'));
    }, 50);
    return el;
  }

  function renderJournal(container) {
    const arr = load(K_JOURNAL, []);
    container.innerHTML = '';
    if (arr.length === 0) {
      container.textContent = 'No journal entries yet.';
      return;
    }
    arr.forEach(j => {
      const c = document.createElement('div');
      c.className = 'card journal-entry';
      c.style.marginBottom = '8px';
      c.innerHTML = `
        <div class="small">${new Date(j.ts).toLocaleString()}</div>
        <div style="margin-top:6px">${escapeHtml(j.text)}</div>
      `;
      container.appendChild(c);
    });
  }

  // ---------- Playlist Pane ----------
  function buildPlaylistPane() {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <h4>Shared Playlist</h4>
      <div class="small">Paste a YouTube or Spotify embed/share URL below.</div>
      <input type="text" id="playlistUrl" placeholder="https://www.youtube.com/playlist?list=..." />
      <div style="margin-top:8px">
        <button class="btn" id="loadPlaylistBtn">Load</button>
      </div>
      <div id="playlistFrame" style="margin-top:8px"></div>
    `;
    setTimeout(() => {
      const btn = el.querySelector('#loadPlaylistBtn');
      btn.addEventListener('click', () => {
        const v = el.querySelector('#playlistUrl').value.trim();
        if (!v) return alert('Paste playlist URL');
        const frame = el.querySelector('#playlistFrame');
        let embed = '';
        // simple YouTube playlist embed
        if (v.includes('youtube.com/playlist?list=')) {
          const listId = new URL(v).searchParams.get('list');
          embed = `<iframe width="100%" height="200" src="https://www.youtube.com/embed/videoseries?list=${listId}" frameborder="0" allowfullscreen></iframe>`;
        } else if (v.includes('spotify.com/playlist')) {
          // Spotify playlist embed (convert URL)
          const spId = v.split('playlist/')[1].split('?')[0];
          embed = `<iframe src="https://open.spotify.com/embed/playlist/${spId}" width="100%" height="380" frameborder="0" allowtransparency="true" allow="encrypted-media"></iframe>`;
        } else {
          embed = 'Unsupported playlist URL';
        }
        frame.innerHTML = embed;
      });
    }, 50);
    return el;
  }

  // ---------- Voice Pane ----------
  function buildVoicePane() {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <h4>Voice Messages</h4>
      <div class="row">
        <button class="btn" id="startRecBtn">Start Recording</button>
        <button class="btn ghost" id="stopRecBtn" disabled>Stop</button>
      </div>
      <div id="voiceList" style="margin-top:12px"></div>
    `;
    setTimeout(() => {
      let mediaRecorder;
      let chunks = [];
      const startBtn = el.querySelector('#startRecBtn');
      const stopBtn = el.querySelector('#stopRecBtn');
      const voiceList = el.querySelector('#voiceList');

      startBtn.addEventListener('click', () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          alert('Your browser does not support audio recording.');
          return;
        }
        navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
          mediaRecorder = new MediaRecorder(stream);
          mediaRecorder.start();
          chunks = [];
          mediaRecorder.ondataavailable = e => chunks.push(e.data);
          mediaRecorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'audio/webm' });
            const reader = new FileReader();
            reader.onload = () => {
              const arr = load(K_VOICE, []);
              arr.unshift({ data: reader.result, ts: now() });
              save(K_VOICE, arr);
              renderVoiceList();
            };
            reader.readAsDataURL(blob);
          };
          startBtn.disabled = true;
          stopBtn.disabled = false;
        }).catch(() => alert('Permission denied or error accessing microphone.'));
      });

      stopBtn.addEventListener('click', () => {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
          startBtn.disabled = false;
          stopBtn.disabled = true;
        }
      });

      function renderVoiceList() {
        const arr = load(K_VOICE, []);
        voiceList.innerHTML = '';
        if (arr.length === 0) {
          voiceList.textContent = 'No voice messages recorded yet.';
          return;
        }
        arr.forEach(v => {
          const d = document.createElement('div');
          d.style.marginBottom = '8px';
          d.innerHTML = `
            <audio controls src="${v.data}"></audio>
            <div class="small">${new Date(v.ts).toLocaleString()}</div>
          `;
          voiceList.appendChild(d);
        });
      }
      renderVoiceList();
    }, 50);
    return el;
  }

  // ---------- Map Pane ----------
  let mapInstance = null;
  function buildMapPane() {
    const el = document.createElement('div');
    el.className = 'card map-card';
    el.innerHTML = `<h4>Nearby Places</h4><div id="map" style="height:300px;"></div>`;
    return el;
  }

  function initMapIfNeeded() {
    if (mapInstance) return;
    if (!window.L) {
      alert('Leaflet library missing.');
      return;
    }
    mapInstance = L.map('map').setView([27.7, 85.3], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(mapInstance);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        mapInstance.setView([lat, lon], 14);
        L.marker([lat, lon]).addTo(mapInstance).bindPopup('You are here').openPopup();
      });
    }
  }

  // ---------- Weather Pane ----------
  const WEATHER_API_KEY = 'f27234ddc57e37de04cdaf148a184cc2'; // Replace with your API key

  function buildWeatherPane() {
    const el = document.createElement('div');
    el.className = 'card weather-card';
    el.innerHTML = `
      <h4>Current Weather</h4>
      <div id="weatherStatus">Click "Update" to fetch weather.</div>
      <button class="btn" id="updateWeatherBtn">Update</button>
    `;
    setTimeout(() => {
      el.querySelector('#updateWeatherBtn').addEventListener('click', fetchWeather);
    }, 50);
    return el;
  }

  function fetchWeather() {
    const status = $('#tab-weather #weatherStatus');
    if (!navigator.geolocation) {
      status.textContent = 'Geolocation not supported.';
      return;
    }
    status.textContent = 'Fetching location...';
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      status.textContent = 'Fetching weather...';
      fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${WEATHER_API_KEY}&units=metric`)
        .then(res => res.json())
        .then(data => {
          if (data.cod !== 200) {
            status.textContent = 'Weather fetch failed: ' + data.message;
            return;
          }
          status.innerHTML = `
            <div><strong>${data.name}</strong></div>
            <div>${data.weather[0].description}</div>
            <div>Temp: ${data.main.temp} °C</div>
            <div>Humidity: ${data.main.humidity}%</div>
            <div>Wind: ${data.wind.speed} m/s</div>
          `;
        })
        .catch(() => {
          status.textContent = 'Error fetching weather.';
        });
    }, () => {
      status.textContent = 'Permission denied for geolocation.';
    });
  }

  // ---------- Utilities ----------
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Countdown helper: returns string like "2d 4h left"
  function countdownTo(dateStr) {
    const nowTs = Date.now();
    const target = new Date(dateStr).getTime();
    let diff = target - nowTs;
    if (diff < 0) return 'Passed';
    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    diff -= d * (1000 * 60 * 60 * 24);
    const h = Math.floor(diff / (1000 * 60 * 60));
    diff -= h * (1000 * 60 * 60);
    const m = Math.floor(diff / (1000 * 60));
    return `${d}d ${h}h ${m}m left`;
  }

  // ---------- Initial tab activate ----------
  activateTab('chat');

  // ---------- CSS styles for hearts, bubbles, cards etc (optional) ----------
  const style = document.createElement('style');
  style.textContent = `
  .floating-hearts {
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 0;
  }
  .floating-hearts .heart {
    position: absolute;
    animation-name: floatUp;
    animation-timing-function: ease-in-out;
    animation-iteration-count: infinite;
    user-select: none;
  }
  @keyframes floatUp {
    0% { transform: translateY(0) scale(1); opacity: 1; }
    100% { transform: translateY(-150vh) scale(1.5); opacity: 0; }
  }
  .chat-window {
    display: flex; flex-direction: column; height: 400px;
    border: 1px solid #ccc; border-radius: 8px;
    background: #fff;
  }
  .msgs {
    flex: 1; overflow-y: auto; padding: 12px;
  }
  .bubble {
    max-width: 70%; margin: 6px 0; padding: 8px 12px;
    border-radius: 12px; font-size: 14px;
    word-wrap: break-word;
  }
  .bubble.me {
    background: #fde2e2; align-self: flex-end;
    color: #a00;
  }
  .bubble.them {
    background: #eee; align-self: flex-start;
    color: #444;
  }
  .chat-input {
    display: flex; padding: 8px; border-top: 1px solid #ccc;
  }
  .chat-input input[type=text] {
    flex: 1; padding: 6px 10px; border: 1px solid #ccc; border-radius: 20px;
  }
  .chat-input button {
    margin-left: 8px; border-radius: 20px; border: none; background: #f66; color: white; padding: 6px 16px;
  }
  .card {
    background: #fff; border-radius: 8px; padding: 16px; margin: 12px 0;
    box-shadow: 0 0 6px #ccc;
  }
  .small {
    font-size: 11px; color: #666;
  }
  .row {
    display: flex; align-items: center; gap: 12px;
  }
  .row.justify-between {
    justify-content: space-between;
  }
  .btn {
    background: #f66; color: white; border: none; padding: 8px 16px;
    border-radius: 20px; cursor: pointer;
  }
  .btn.ghost {
    background: transparent; border: 1px solid #f66; color: #f66;
  }
  .hidden {
    display: none !important;
  }
  .thumb {
    width: 90px; height: 90px; border-radius: 8px; overflow: hidden;
    box-shadow: 0 0 4px #ccc; cursor: pointer;
  }
  .note {
    background: #fee; border-radius: 6px; padding: 8px; margin-right: 8px; min-width: 120px;
    box-shadow: 0 0 4px #d88;
  }
  .map-card {
    padding: 0;
  }
  .map-card #map {
    height: 300px;
    border-radius: 0 0 8px 8px;
  }
  .journal-entry {
    background: #fef6f6;
  }
  `;
  document.head.appendChild(style);

})();
