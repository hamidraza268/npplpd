'use strict';
(() => {
  const TEAMS = [
    'Bara Nakka Capitals', 'Nachrat Badshah', 'Changdar Kings',
    'Lundia Patti Stars', 'Royal Challenger Nakka', 'Pattia Panthers'
  ];
  const COLORS = ['#24558a', '#a7463c', '#3f795d', '#7951a1', '#bd8736', '#356b9c'];
  const ROUNDS = 15, PICKS_PER_ROUND = 6, TOTAL_PICKS = 90, SPIN_MS = 10000;
  const STORAGE_KEY = 'npl-draft-state-v1';
  const $ = id => document.getElementById(id);
  const canvas = $('wheelCanvas'), ctx = canvas.getContext('2d');
  let players = [], picks = [], selectedTeam = null, selectedPlayerId = null;
  let angle = 0, spinning = false, forceNext = false, squadTeam = null, deferredInstall = null;
  let toastTimer = null;

  function loadSaved() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || saved.version !== 1 || !Array.isArray(saved.picks)) return;
      const validIds = new Set(players.map(p => p.id));
      picks = saved.picks.filter(p => TEAMS.includes(p.team) && validIds.has(p.playerId) && Number.isInteger(p.round) && p.round >= 1 && p.round <= ROUNDS).slice(0, TOTAL_PICKS);
      // Defend against corrupted/old storage containing duplicate player or team-round picks.
      const usedPlayers = new Set(), usedTeams = new Set();
      picks = picks.filter(p => {
        const key = `${p.round}|${p.team}`;
        if (usedPlayers.has(p.playerId) || usedTeams.has(key)) return false;
        usedPlayers.add(p.playerId); usedTeams.add(key); return true;
      });
      angle = Number.isFinite(saved.angle) ? saved.angle : 0;
      forceNext = !!saved.forceNext;
      const expectedRound = currentRound();
      selectedTeam = TEAMS.includes(saved.selectedTeam) && availableTeams().includes(saved.selectedTeam) && picks.length < TOTAL_PICKS && expectedRound <= ROUNDS ? saved.selectedTeam : null;
    } catch (_) { picks = []; selectedTeam = null; }
  }
  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({version:1,picks,angle,forceNext,selectedTeam}));
      $('saveStatus').textContent = 'Saved locally';
    } catch (_) { $('saveStatus').textContent = 'Storage unavailable'; }
  }
  function currentRound() { return Math.min(ROUNDS, Math.floor(picks.length / PICKS_PER_ROUND) + 1); }
  function picksInRound(round=currentRound()) { return picks.filter(p => p.round === round); }
  function availableTeams() {
    if (picks.length >= TOTAL_PICKS) return [];
    const used = new Set(picksInRound().map(p => p.team));
    return TEAMS.filter(t => !used.has(t));
  }
  function pickedIds() { return new Set(picks.map(p => p.playerId)); }
  function availablePlayers() { const used = pickedIds(); return players.filter(p => !used.has(p.id)); }
  function teamPicks(team) { return picks.filter(p => p.team === team); }
  function playerById(id) { return players.find(p => p.id === id); }
  function showToast(message) {
    const el = $('toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }
  function drawWheel() {
    const size = canvas.width, center = size / 2, radius = size * .455, step = Math.PI * 2 / TEAMS.length;
    ctx.clearRect(0,0,size,size);
    TEAMS.forEach((team,i) => {
      const start = angle + i * step - Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(center,center); ctx.arc(center,center,radius,start,start+step); ctx.closePath();
      ctx.fillStyle = COLORS[i]; ctx.fill(); ctx.strokeStyle = '#f4e6c5'; ctx.lineWidth = 5; ctx.stroke();
      const isPicked = picksInRound().some(p => p.team === team);
      if (isPicked) { ctx.save(); ctx.beginPath(); ctx.moveTo(center,center); ctx.arc(center,center,radius,start,start+step); ctx.closePath(); ctx.fillStyle = '#07111f99'; ctx.fill(); ctx.restore(); }
      ctx.save(); ctx.translate(center,center); ctx.rotate(start + step/2); ctx.textAlign='right'; ctx.textBaseline='middle';
      ctx.fillStyle = isPicked ? '#c4cbd2' : '#fff'; ctx.shadowColor='#0008'; ctx.shadowBlur=3;
      const fontSize = team.length > 18 ? 22 : 25; ctx.font = `850 ${fontSize}px system-ui, sans-serif`;
      ctx.fillText(team, radius * .88, 0, radius * .70); ctx.restore();
    });
    ctx.beginPath(); ctx.arc(center,center,radius+3,0,Math.PI*2); ctx.strokeStyle='#f0d18c'; ctx.lineWidth=9; ctx.stroke();
  }
  function renderTeams() {
    const grid = $('teamGrid'); grid.innerHTML = '';
    TEAMS.forEach(team => {
      const squad = teamPicks(team), last = squad[squad.length-1];
      const card = document.createElement('button'); card.type='button'; card.className='team-card';
      card.setAttribute('aria-label', `${team}, ${squad.length} players selected. Open squad.`);
      const top = document.createElement('span'); top.className='team-card-top';
      const name = document.createElement('span'); name.className='team-name'; name.textContent=team;
      const count = document.createElement('span'); count.className='team-count'; count.textContent=`${squad.length}/15`;
      top.append(name,count);
      const lastLine = document.createElement('span'); lastLine.className='team-last';
      lastLine.innerHTML = ''; const label = document.createElement('span'); label.textContent = last ? 'Last pick: ' : 'Last pick: ';
      const player = document.createElement('b'); player.textContent = last ? last.playerName : '—';
      lastLine.append(label,player); card.append(top,lastLine);
      card.addEventListener('click', () => openSquad(team)); grid.append(card);
    });
  }
  function renderHistory() {
    const list = $('historyList'); list.innerHTML='';
    if (!picks.length) { const empty=document.createElement('div'); empty.className='empty-state'; empty.textContent='Your confirmed picks will appear here.'; list.append(empty); }
    picks.forEach((pick,index) => {
      const item=document.createElement('div'); item.className='history-item';
      const number=document.createElement('span'); number.className='history-number'; number.textContent=String(index+1).padStart(2,'0');
      const copy=document.createElement('span'); copy.className='history-copy';
      const player=document.createElement('strong'); player.textContent=pick.playerName;
      const team=document.createElement('span'); team.textContent=pick.team;
      const round=document.createElement('span'); round.className='history-round'; round.textContent=`R${pick.round}`;
      copy.append(player,team); item.append(number,copy,round); list.append(item);
    });
    $('historyCount').textContent=`${picks.length} picks`;
  }
  function renderCounters() {
    const round=currentRound(), roundDone=picksInRound(round).length, complete=picks.length>=TOTAL_PICKS;
    $('roundCounter').innerHTML = `${String(complete?ROUNDS:round).padStart(2,'0')} <small>/ 15</small>`;
    $('roundPicksCounter').innerHTML = `${complete?6:roundDone} <small>/ 6</small>`;
    $('totalCounter').innerHTML = `${picks.length} <small>/ 90</small>`;
    $('squadSummary').textContent=`${picks.length} / 90 selections`;
    $('availableCount').textContent=`${availablePlayers().length} available`;
    $('undoBtn').disabled=spinning || picks.length===0;
    $('exportBtn').disabled=picks.length===0;
    $('spinBtn').disabled=spinning || !!selectedTeam || complete || availableTeams().length===0;
    $('spinBtn').textContent=complete?'DRAFT COMPLETED':selectedTeam?'PLAYER PICK IN PROGRESS':'SPIN THE WHEEL · 10 SECONDS';
    $('wheelHeading').textContent=complete?'Draft completed':selectedTeam?'Team selected':'Spin to select a team';
    $('selectionStatus').textContent=complete?'All 90 selections are complete':selectedTeam?`${selectedTeam} — choose a player`:availableTeams().length===0?'Round complete — next round ready':'Ready to select a team';
    $('wheelHint').textContent=complete?'All six teams have completed their 15-player squads.':'Each team selects once per round.';
    $('testDot').classList.toggle('armed',forceNext);
  }
  function renderPlayerEntry() {
    $('playerSearch').disabled=!selectedTeam || spinning || picks.length>=TOTAL_PICKS;
    $('selectedTeamBanner').textContent=selectedTeam?`SELECTED TEAM: ${selectedTeam}`:'Spin the wheel to choose a team';
    $('confirmPickBtn').disabled=!selectedTeam || !selectedPlayerId || spinning;
    $('confirmPickBtn').textContent=selectedTeam?`CONFIRM PLAYER PICK`:'CONFIRM PLAYER PICK';
    $('chosenPlayer').classList.toggle('hidden',!selectedPlayerId);
    if (selectedPlayerId) {
      const p=playerById(selectedPlayerId); $('chosenPlayer').textContent=p?`${p.name} · ${p.role}`:'';
    }
  }
  function renderAll() { drawWheel(); renderTeams(); renderHistory(); renderCounters(); renderPlayerEntry(); renderSquadIfOpen(); persist(); }
  function renderSuggestions(query) {
    const box=$('suggestions'); box.innerHTML=''; selectedPlayerId=null; renderPlayerEntry();
    const q=query.trim().toLocaleLowerCase();
    if (!selectedTeam || q.length===0) { box.classList.add('hidden'); return; }
    const matches=availablePlayers().filter(p => p.name.toLocaleLowerCase().includes(q)).slice(0,12);
    if (!matches.length) { const none=document.createElement('div'); none.className='empty-state'; none.textContent='No available players match that name.'; box.append(none); box.classList.remove('hidden'); return; }
    matches.forEach(p => {
      const option=document.createElement('button'); option.type='button'; option.className='suggestion'; option.setAttribute('role','option');
      const info=document.createElement('span'); const name=document.createElement('strong'); name.textContent=p.name;
      const father=document.createElement('small'); father.textContent=`S/O ${p.father}`; info.append(name,father);
      const role=document.createElement('span'); role.className='role'; role.textContent=p.role; option.append(info,role);
      option.addEventListener('click', () => { selectedPlayerId=p.id; $('playerSearch').value=p.name; box.classList.add('hidden'); renderPlayerEntry(); });
      box.append(option);
    });
    box.classList.remove('hidden');
  }
  function openSquad(team) {
    squadTeam=team; $('draftScreen').classList.add('hidden'); $('squadScreen').classList.remove('hidden'); renderSquadIfOpen(); window.scrollTo({top:0,behavior:'instant'});
  }
  function renderSquadIfOpen() {
    if (!squadTeam || $('squadScreen').classList.contains('hidden')) return;
    const squad=teamPicks(squadTeam); $('squadTitle').textContent=squadTeam; $('squadCount').textContent=squad.length;
    const list=$('squadPlayerList'); list.innerHTML='';
    if (!squad.length) { const empty=document.createElement('div'); empty.className='empty-state'; empty.textContent='No players selected for this team yet.'; list.append(empty); return; }
    squad.forEach((pick,index) => {
      const row=document.createElement('div'); row.className='squad-player';
      const n=document.createElement('span'); n.className='squad-player-number'; n.textContent=String(index+1).padStart(2,'0');
      const info=document.createElement('span'); info.className='squad-player-info';
      const name=document.createElement('strong'); name.textContent=pick.playerName;
      const role=document.createElement('span'); role.textContent=pick.role;
      info.append(name,role); row.append(n,info); list.append(row);
    });
  }
  function spin() {
    const eligible=availableTeams();
    if (spinning || selectedTeam || !eligible.length || picks.length>=TOTAL_PICKS) return;
    spinning=true; renderCounters(); $('selectionStatus').textContent='The wheel is spinning…'; $('spinBtn').disabled=true;
    let chosen;
    if (forceNext) { chosen=eligible.includes(TEAMS[0]) ? TEAMS[0] : eligible[Math.floor(Math.random()*eligible.length)]; forceNext=false; }
    else chosen=eligible[Math.floor(Math.random()*eligible.length)];
    const index=TEAMS.indexOf(chosen), step=Math.PI*2/TEAMS.length;
    const normalized=((angle%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
    const desired=((-(index+.5)*step-normalized)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
    const start=angle, target=angle+Math.PI*2*10+desired, startTime=performance.now();
    function frame(now) {
      const elapsed=Math.min(SPIN_MS,now-startTime), t=elapsed/SPIN_MS;
      const eased=1-Math.pow(1-t,4); angle=start+(target-start)*eased; drawWheel();
      if (elapsed<SPIN_MS) requestAnimationFrame(frame);
      else {
        angle=((target%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
        selectedTeam=chosen; selectedPlayerId=null; $('playerSearch').value=''; $('suggestions').classList.add('hidden');
        spinning=false; renderAll(); $('playerSearch').focus({preventScroll:true});
      }
    }
    requestAnimationFrame(frame);
  }
  function confirmPick() {
    if (!selectedTeam || !selectedPlayerId || spinning) return;
    const player=playerById(selectedPlayerId);
    if (!player || pickedIds().has(player.id) || !availableTeams().includes(selectedTeam)) { showToast('That selection is no longer available.'); selectedPlayerId=null; renderAll(); return; }
    const round=currentRound();
    picks.push({pick:picks.length+1,round,team:selectedTeam,playerId:player.id,playerName:player.name,father:player.father,role:player.role});
    selectedTeam=null; selectedPlayerId=null; $('playerSearch').value=''; $('suggestions').classList.add('hidden');
    renderAll();
    if (picks.length===TOTAL_PICKS) showToast('NPL draft completed — all 90 picks confirmed.');
    else if (picks.length%PICKS_PER_ROUND===0) showToast(`Round ${round} completed. Round ${round+1} is ready.`);
    else showToast(`${player.name} selected successfully.`);
  }
  function undoPick() {
    if (spinning || !picks.length) return;
    const removed=picks.pop(); selectedTeam=null; selectedPlayerId=null; forceNext=false;
    $('playerSearch').value=''; $('suggestions').classList.add('hidden'); renderAll();
    showToast(`${removed.playerName} returned to the available players.`);
  }
  function resetDraft() {
    if (spinning) return;
    if (!window.confirm('Reset the entire NPL draft? All 90 selections will be cleared and all 114 players restored.')) return;
    picks=[]; selectedTeam=null; selectedPlayerId=null; angle=0; forceNext=false; $('playerSearch').value=''; $('suggestions').classList.add('hidden');
    squadTeam=null; $('squadScreen').classList.add('hidden'); $('draftScreen').classList.remove('hidden'); renderAll(); showToast('Draft reset. All 114 players are available.');
  }
  function exportCSV() {
    if (!picks.length) return;
    const rows=[['Overall Pick','Round','Team','Player Full Name','Father Name','Playing Role']];
    picks.forEach((p,i)=>rows.push([i+1,p.round,p.team,p.playerName,p.father,p.role]));
    const csv=rows.map(row=>row.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\r\n');
    const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}), url=URL.createObjectURL(blob);
    const a=document.createElement('a'); a.href=url; a.download='NPL_Draft_Results.csv'; document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url); showToast('Draft results exported to CSV.');
  }
  async function init() {
    try {
      if (Array.isArray(window.NPL_PLAYERS)) players = window.NPL_PLAYERS;
      else { const response=await fetch('data/players.json'); if (!response.ok) throw new Error('Player database could not be loaded'); players=await response.json(); }
      if (players.length!==114) throw new Error(`Expected 114 players; found ${players.length}`);
      if (new Set(players.map(p=>p.id)).size!==114) throw new Error('Player database contains duplicate IDs');
    } catch (err) {
      $('selectionStatus').textContent='Player database failed to load'; $('spinBtn').disabled=true; showToast('Player database could not be loaded. Check that all project files are present.'); console.error(err); return;
    }
    loadSaved(); renderAll();
    $('spinBtn').addEventListener('click',spin);
    $('testDot').addEventListener('click',()=>{if (spinning) return; forceNext=!forceNext; $('testDot').classList.toggle('armed',forceNext); persist();});
    $('playerSearch').addEventListener('input',e=>renderSuggestions(e.target.value));
    $('playerSearch').addEventListener('focus',e=>{if(e.target.value && selectedTeam) renderSuggestions(e.target.value);});
    $('confirmPickBtn').addEventListener('click',confirmPick);
    $('undoBtn').addEventListener('click',undoPick);
    $('resetBtn').addEventListener('click',resetDraft);
    $('exportBtn').addEventListener('click',exportCSV);
    $('backBtn').addEventListener('click',()=>{squadTeam=null;$('squadScreen').classList.add('hidden');$('draftScreen').classList.remove('hidden');window.scrollTo({top:0,behavior:'instant'});});
    document.addEventListener('click',e=>{if(!e.target.closest('.search-area')) $('suggestions').classList.add('hidden');});
    window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('installBtn').classList.remove('hidden');});
    $('installBtn').addEventListener('click',async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$('installBtn').classList.add('hidden');});
    if ('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('service-worker.js').catch(console.warn);
  }
  init();
})();
