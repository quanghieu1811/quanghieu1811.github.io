/*
 * Olympia Controller - intro videos for the full show (players.xml <intro>) and all 4 rounds
 * (khoidong.xml / vcnv.xml / tangtoc.xml / vedich.xml <intro>).
 *
 *   ← at a round's idle step (0)    plays that round's intro full screen (for Khởi động, the show
 *                                     intro plays first if not yet played); stays on its last frame
 *   ←                                 hides the intro (playing or over)
 *   ←                                 enters the round's first step, as without an intro
 *   I / "Intro chương trình"          plays or hides the full-show intro at any time
 *
 * Each intro plays once per game (again after that round is reset). It runs on the 'intro_<key>'
 * clock; the stage / audience screens follow that clock (AudienceMirror.js), the stage screen with
 * its sound. In a room the engine's own copy is muted (the hall hears the stage).
 */

function renderKdIntro() {
	var stage = document.querySelector('.stageContainerDiv');
	if (!stage || document.querySelector('.kdIntroDiv')) { return document.querySelector('.kdIntroDiv'); }
	var root = newElement('div', 'kdIntroDiv', stage);
	var video = newElement('video', 'kdIntroVideo', root);
	video.preload = 'auto';
	video.playsInline = true;
	video.muted = true;
	return root;
}

function kdIntroVideo() { return document.querySelector('.kdIntroDiv .kdIntroVideo'); }
function isKdIntroShowing() { return !!document.querySelector('.kdIntroDiv.on'); }

/* src ('' = none): loads it, does not show it */
function setKdIntro(src) {
	renderKdIntro();
	var video = kdIntroVideo();
	if (!video) { return; }
	if (!src) { try { video.pause(); } catch (e) { /* ignore */ } video.removeAttribute('src'); return; }
	src = window.GameVariables.localMedia(src);   /* the stage's downloaded copy (MediaPreload.js) */
	if (video.getAttribute('src') !== src) { video.src = src; video.load(); }
}

function showKdIntro() { var r = renderKdIntro(); if (r) { r.classList.add('on'); } }

function hideKdIntro() {
	var r = document.querySelector('.kdIntroDiv');
	if (!r) { return; }
	r.classList.remove('on');
	var video = kdIntroVideo();
	if (video) { try { video.pause(); } catch (e) { /* ignore */ } }
}

/* ---------- the engine's side ---------- */

function introPending(key) {
	var g = window.GameVariables;
	return !!(g.Intros && g.Intros[key] && !(g.IntroPlayed && g.IntroPlayed[key]) && !g.ActiveIntro);
}

function playIntro(key) {
	var g = window.GameVariables, video = kdIntroVideo();
	var src = g.Intros && g.Intros[key];
	if (!video || !src) { if (g.IntroPlayed) { g.IntroPlayed[key] = true; } return; }
	if (g.ActiveIntro && g.ActiveIntro !== key) { stopIntro(); }
	setKdIntro(src);
	g.ActiveIntro = key;
	g.IsIntroOver = false;
	showKdIntro();
	g.changed();
	function go() {
		if (g.ActiveIntro !== key) { return; }
		var dur = video.duration;
		if (!(dur > 0) || !isFinite(dur)) { console.warn('[Intro] cannot play', key); endIntro(key); return; }
		try { video.currentTime = 0; } catch (e) { /* ignore */ }
		video.muted = g.SoundAt === 'stage';   /* in a room the stage screens play it with sound */
		var p = video.play();
		if (p && p.catch) {
			p.catch(function (e) {   /* the browser refuses its sound (no tap started it): play it muted rather than not at all */
				if (!video.muted && e && e.name === 'NotAllowedError') { console.warn('[video] sound refused - playing muted'); video.muted = true; var q = video.play(); if (q && q.catch) { q.catch(function () {}); } }
			});
		}
		startClock({ mode: 'down', duration: dur, label: 'intro_' + key, onDone: function () { if (g.ActiveIntro === key) { g.IsIntroOver = true; g.changed(); } } });   /* stays on its last frame */
	}
	if (video.readyState >= 1) { go(); return; }
	var waited = clockTimeout(function () { video.removeEventListener('loadedmetadata', onMeta); go(); }, 5000);   /* gives up inside go() */
	function onMeta() { clearClockTimeout(waited); go(); }
	video.addEventListener('loadedmetadata', onMeta, { once: true });
}

/* ← (or I for show): the intro goes (over or not) and counts as played */
function endIntro(key) {
	var g = window.GameVariables;
	var active = g.ActiveIntro;
	if (!active || (key && active !== key)) { return; }
	if (g.TimerState && g.TimerState.label === 'intro_' + active && isClockRunning()) { stopClock(); }
	g.ActiveIntro = '';
	if (g.IntroPlayed) { g.IntroPlayed[active] = true; }
	g.IsIntroOver = false;
	hideKdIntro();
	g.changed();
}

/* leaving a round mid-intro (or resetting): it stops and counts as not played */
function stopIntro(key) {
	var g = window.GameVariables;
	var active = g.ActiveIntro;
	if (!active || (key && active !== key)) { return; }
	if (g.TimerState && g.TimerState.label === 'intro_' + active && isClockRunning()) { stopClock(); }
	g.ActiveIntro = '';
	g.IsIntroOver = false;
	hideKdIntro();
}

/* I / "Intro chương trình" button: toggle the full-show intro */
function toggleShowIntro() {
	var g = window.GameVariables;
	if (g.ActiveIntro === 'show') { endIntro('show'); return; }
	if (g.Intros && g.Intros.show) { playIntro('show'); }
}
