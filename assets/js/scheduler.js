/**
 * Vetspire Scheduler front-end widget.
 * Vanilla JS, no dependencies. Talks only to the WP REST proxy
 * (never to the Vetspire API directly).
 *
 * Layouts: full (default), bar (horizontal strip), calendar (month
 * picker), float (compact "first available" card). All layouts share
 * the same booking modal and analytics events.
 */
(function () {
	'use strict';

	var CFG = window.vspsConfig || { restUrl: '/wp-json/vetspire/v1', analytics: 1 };

	var I18N_DEFAULTS = {
		loading: 'Loading available times…',
		lookingUp: 'Looking up your account…',
		noOptions: 'Online booking is not available right now. Please call the clinic.',
		loadFailed: 'Could not load booking options. Please call the clinic.',
		timesFailed: 'Could not load times. Please try again later.',
		noTimes: 'No online times available in the next %d days. Please call the clinic.',
		apptType: 'Appointment Type',
		selectOne: 'Select One',
		selectTypeFirst: 'Please select an appointment type first.',
		open: 'open',
		today: 'Today',
		tomorrow: 'Tomorrow',
		firstName: 'First name',
		lastName: 'Last name',
		email: 'Email',
		phone: 'Phone',
		petName: 'Pet name',
		species: 'Pet type',
		dog: 'Dog',
		cat: 'Cat',
		other: 'Other',
		reason: 'Reason for visit',
		requiredNote: 'Indicates a required field',
		errorPrefix: 'Error:',
		errRequired: 'Please fill in {label}.',
		errChoose: 'Please choose an option for {label}.',
		errSex: "Please choose your pet's sex from the dropdown options.",
		errEmailRequired: 'Please enter your email address.',
		errEmail: 'Please enter a valid email address, like name@example.com.',
		errPhone: 'Please enter a valid 10-digit phone number, beginning with the area code.',
		errLast4: 'Please enter the last 4 digits of the primary phone number the clinic has on file, using numbers only.',
		errNumber: 'Please enter a number from {min} to {max} for {label}.',
		errDate: 'Please enter a complete date for {label}.',
		errDateFuture: 'Please enter a date that is not in the future for {label}.',
		errDateRange: 'Please enter a valid date for {label}.',
		errBirthDate: "Please enter a valid date for your pet's birth.",
		errFormat: 'Please check the format of {label}.',
		errWhole: 'Please enter a whole number for {label}, like 3.',
		errAge: "Please enter your pet's age in years, months or both. A best guess is fine.",
		address1: 'Street address',
		address2: 'Apt / Suite',
		city: 'City',
		state: 'State',
		zip: 'ZIP code',
		phoneAlt: 'Emergency phone',
		emailSecondary: 'Secondary email',
		referral: 'How did you hear about us?',
		title: 'Title',
		pronouns: 'Pronouns',
		ownerDob: 'Your date of birth',
		businessName: 'Business name',
		clientNotes: 'Notes for the clinic',
		mixed: 'Mixed breed?',
		birthDate: "Pet's birth date",
		weight: 'Weight',
		weightUnit: 'Unit',
		color: 'Color',
		microchip: 'Microchip number',
		petNotes: 'Notes about your pet',
		cancel: 'Cancel',
		confirm: 'Confirm Booking',
		booking: 'Booking…',
		booked: "✅ You're booked!",
		requested: '✅ Request sent!',
		requestedNote: 'The clinic will confirm your appointment by email or phone.',
		confirmationTo: 'A confirmation will be sent to your email. See you soon!',
		close: 'Close',
		bookingFailed: 'Booking failed. Please try another time or call the clinic.',
		at: 'at',
		viewAll: 'View All',
		bookOnline: 'Book Online',
		firstAvailable: 'Book First Available Appointment',
		firstAvailableType: 'Book First Available %s',
		moreAppointments: 'More available appointments »',
		showingTimesFor: 'Showing available times for',
		back: '‹ Back',
		nextAvailable: 'Next Available Appointment',
		nextAvailableType: 'Next Available %s',
		typeConfirmText: 'The time you have selected is for the following appointment type: %s. Please confirm this choice or select another:',
		typeConfirmYes: 'Yes, book %s',
		sending: 'Sending\u2026 this can take a few seconds.',
		serverError: 'Something went wrong on our side. Please try again in a moment, or call the clinic.',
		typeChooseAnother: 'Choose another appointment type',
		chooseAnother: 'Choose Another Time',
		slotGoneMessage: 'The appointment time you selected is no longer available. Please choose another.',
		earlierDates: 'Earlier dates',
		laterDates: 'Later dates',
		moreDates: 'More dates',
		searchingDates: 'Looking for open times %s…',
		hoursTitle: 'Hours',
		reviews: 'Google Reviews',
		directions: 'Get Directions',
		callUs: 'Call Us',
		breed: 'Breed',
		sexLabel: 'Sex',
		male: 'Male',
		female: 'Female',
		ageYears: 'Age in years',
		ageMonths: 'Age in months',
		petAge: "Pet's age",
		ageYearsUnit: 'years',
		ageMonthsUnit: 'months',
		ageHint: 'Whole numbers. A best guess is fine.',
		ageHintRequired: 'Required: years, months or both. A best guess is fine.',
		errAgeMonths: 'Please add the months for a pet under 1 year old.',
		neuteredQ: 'Spayed / Neutered?',
		yes: 'Yes',
		no: 'No',
		haveVisited: 'Have you visited us before?',
		returningClient: "Yes \u2014 I'm a returning client",
		newClient: "No \u2014 I'm a new client",
		emailAtClinic: 'Email you use at the clinic',
		continueBtn: 'Continue',
		notFoundEmail: "We couldn't find that email \u2014 let's book you as a new client.",
		lookupFailed: 'Lookup is unavailable right now \u2014 you can continue as a new client.',
		whosVisit: 'Who is this visit for?',
		aNewPet: '+ A new pet',
		bookingFor: 'Booking for',
		addingPetTo: 'Adding a new pet to the account for',
		last4Label: 'Last 4 digits of the primary phone on file',
		cantVerify: "Can't verify? Book with the full form instead"
	};
	var I18N = {};
	(function () {
		var src = CFG.i18n || {};
		Object.keys(I18N_DEFAULTS).forEach(function (k) {
			I18N[k] = src[k] || I18N_DEFAULTS[k];
		});
	})();

	var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
		'August', 'September', 'October', 'November', 'December'];
	var DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
	// Client-facing short months ("Sept 15") — the abbreviations the clinics asked for.
	var SHORT_MONTHS = ['Jan', 'Feb', 'March', 'April', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

	/* ---------- analytics ---------- */

	function track(eventName, payload) {
		var data = payload || {};
		try {
			document.dispatchEvent(new CustomEvent('vetspire:' + eventName, { detail: data }));
		} catch (e) { /* older browsers */ }
		if (CFG.analytics) {
			window.dataLayer = window.dataLayer || [];
			var entry = { event: 'vsps_' + eventName };
			Object.keys(data).forEach(function (k) { entry['vsps_' + k] = data[k]; });
			window.dataLayer.push(entry);
		}
	}

	/* ---------- funnel events for the Vetcelerator hub ---------- */

	/*
	 * The funnel events (widget_view → booking_completed, plus form_abandoned)
	 * are also queued for the hub and posted in batches to the plugin's own
	 * REST route, which keeps them until the hub has them. One request per
	 * batch: on page hide (sendBeacon), right away for a booking's outcome, else
	 * at most every 15 s while events wait. Ids, page path and field KEYS only:
	 * never a value, name, email or phone; sessionStorage only, no cookies.
	 * Nothing here may ever get in the way of a booking, so every step is
	 * wrapped and every failure ignored. Pages with no widget do no work at all
	 * (nothing is queued, no listener is added).
	 */
	var HUB_EVENT_NAMES = ['widget_view', 'slot_selected', 'form_started', 'booking_submitted', 'booking_completed', 'booking_failed', 'form_abandoned'];
	// booking_submitted waits in the queue and goes with its outcome: no extra
	// request next to /book.
	var HUB_FLUSH_NOW = ['booking_completed', 'booking_failed'];
	var HUB_FLUSH_MS = 15000;
	var HUB_MAX_PER_CALL = 50;
	var HUB_EVENTS = { queue: [], timer: null, listening: false, sid: '' };
	// Bookings forms currently open (checked for form_abandoned when the page hides).
	var OPEN_FORMS = [];

	function randomId() {
		var hex = '';
		try {
			var bytes = new Uint8Array(16);
			window.crypto.getRandomValues(bytes);
			for (var i = 0; i < bytes.length; i++) { hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16); }
			return hex;
		} catch (e) { /* no Web Crypto */ }
		while (hex.length < 32) { hex += Math.floor(Math.random() * 0x100000000).toString(16); }
		return hex.slice(0, 32);
	}

	/** One id per browser tab (sessionStorage), so the hub can count visitors, not clicks. */
	function sessionId() {
		if (HUB_EVENTS.sid) { return HUB_EVENTS.sid; }
		var sid = '';
		try {
			sid = window.sessionStorage.getItem('vsps_sid') || '';
			if (!/^[0-9a-f]{32}$/.test(sid)) {
				sid = randomId();
				window.sessionStorage.setItem('vsps_sid', sid);
			}
		} catch (e) {
			sid = sid && /^[0-9a-f]{32}$/.test(sid) ? sid : randomId();
		}
		HUB_EVENTS.sid = sid;
		return sid;
	}

	/** 'mobile' | 'tablet' | 'desktop' (also sent with every booking). */
	var DEVICE = null;
	function deviceType() {
		if (null !== DEVICE) { return DEVICE; }
		try {
			var nav = window.navigator;
			var ua = nav.userAgent || '';
			if (/iPad/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ||
				(/Macintosh/.test(ua) && nav.maxTouchPoints > 1)) {
				DEVICE = 'tablet';
			} else if (nav.userAgentData && 'boolean' === typeof nav.userAgentData.mobile) {
				DEVICE = nav.userAgentData.mobile ? 'mobile' : 'desktop';
			} else {
				DEVICE = /Mobi|iPhone|Android/.test(ua) ? 'mobile' : 'desktop';
			}
		} catch (e) {
			DEVICE = '';
		}
		return DEVICE;
	}

	function hubEventsOn() {
		return !!(CFG.events && CFG.restUrl);
	}

	/* channel-classifier:start (pure: no window/document; tests/channel-unit.js loads this block) */
	/**
	 * GA4-style traffic channel + source of a session, from the landing page's
	 * query string, its referrer and the site's own host. Returns
	 * { channel, source }; source is the lowercase utm_source, else the referrer
	 * host without "www.", else '' (never a path or a query).
	 */
	function classifyChannel(search, referrer, ownHost) {
		var CHANNEL_AI_HOSTS = ['chatgpt.com', 'chat.openai.com', 'perplexity.ai', 'gemini.google.com', 'copilot.microsoft.com', 'claude.ai'];
		var CHANNEL_SEARCH_HOSTS = ['bing.com', 'duckduckgo.com', 'ecosia.org', 'baidu.com', 'search.brave.com'];
		// google.com, google.de, google.co.uk, google.com.mx (never google.xyz.co).
		var CHANNEL_SEARCH_PATTERNS = [/(^|\.)google\.([a-z]{2,3}|(co|com|org|net|ac|gov)\.[a-z]{2})$/, /(^|\.)yahoo\.([a-z]{2,3}|(co|com|org|net|ac|gov)\.[a-z]{2})$/, /(^|\.)yandex\.([a-z]{2,3}|(co|com|org|net|ac|gov)\.[a-z]{2})$/];
		var CHANNEL_SOCIAL_HOSTS = ['facebook.com', 'instagram.com', 't.co', 'twitter.com', 'x.com', 'linkedin.com', 'lnkd.in', 'tiktok.com', 'youtube.com', 'reddit.com', 'nextdoor.com'];
		var CHANNEL_SOCIAL_PATTERNS = [/(^|\.)pinterest\.([a-z]{2,3}|(co|com|org|net|ac|gov)\.[a-z]{2})$/];
		// utm_source names (no dot) of social networks / search engines / AI assistants.
		var SOCIAL_NAMES = /^(facebook|fb|meta|instagram|ig|twitter|x|linkedin|pinterest|tiktok|youtube|reddit|nextdoor|snapchat|threads)$/;
		var SEARCH_NAMES = /^(google|bing|yahoo|duckduckgo|ecosia|baidu|yandex|brave)$/;
		var AI_NAMES = /^(chatgpt|openai|perplexity|gemini|copilot|claude)$/;

		function clean(value) {
			// An "@" means an email (a merge tag in utm_source): never kept.
			if (/@/.test(String(value || ''))) { return ''; }
			return String(value || '').toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 64);
		}
		function hostOf(url) {
			var m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@\/?#]*@)?([^\/?#:]+)/i.exec(String(url || ''));
			return m ? m[1].toLowerCase().replace(/^www\./, '').replace(/\.$/, '') : '';
		}
		function onList(host, hosts, patterns) {
			for (var i = 0; i < hosts.length; i++) {
				if (host === hosts[i] || host.slice(-(hosts[i].length + 1)) === '.' + hosts[i]) { return true; }
			}
			for (var j = 0; j < (patterns || []).length; j++) {
				if (patterns[j].test(host)) { return true; }
			}
			return false;
		}
		function byHost(host) {
			if (onList(host, CHANNEL_AI_HOSTS)) { return 'AI Assistant'; }
			if (onList(host, CHANNEL_SEARCH_HOSTS, CHANNEL_SEARCH_PATTERNS)) { return 'Organic Search'; }
			if (onList(host, CHANNEL_SOCIAL_HOSTS, CHANNEL_SOCIAL_PATTERNS)) { return 'Organic Social'; }
			return 'Referral';
		}
		function isSocial(src) {
			return SOCIAL_NAMES.test(src) || onList(src, CHANNEL_SOCIAL_HOSTS, CHANNEL_SOCIAL_PATTERNS);
		}
		function param(name) {
			var m = new RegExp('[?&]' + name + '=([^&#]*)', 'i').exec(String(search || ''));
			if (!m) { return ''; }
			try { return decodeURIComponent(m[1].replace(/\+/g, ' ')).trim(); } catch (e) { return m[1].trim(); }
		}

		/** Registrable domain: the last two labels, or three under co/com/org/net/ac/gov.xx (.co.uk, .com.au). */
		function siteOf(host) {
			var labels = String(host || '').toLowerCase().replace(/\.$/, '').split('.');
			var n = labels.length;
			var three = n >= 3 && /^(co|com|org|net|ac|gov)$/.test(labels[n - 2]) && 2 === labels[n - 1].length;
			return labels.slice(three ? -3 : -2).join('.');
		}

		var own = String(ownHost || '').toLowerCase().replace(/^www\./, '');
		var refHost = hostOf(referrer);
		// Internal navigation, including another subdomain of the same site
		// (easyvet.com → iowacolony.easyvet.com).
		if (refHost && own && siteOf(refHost) === siteOf(own)) { refHost = ''; }
		var utmSource = clean(param('utm_source'));
		var medium = param('utm_medium').toLowerCase();
		var source = utmSource || clean(refHost);

		if (medium) {
			var channel = 'Unassigned';
			if (/^(email|e-mail|newsletter)$/.test(medium)) { channel = 'Email'; }
			else if (/^(cpc|ppc|paid|paidsearch|paid-search)$/.test(medium)) { channel = isSocial(utmSource) ? 'Paid Social' : 'Paid Search'; }
			else if (/^(paid_social|paidsocial|social-paid|paid-social)$/.test(medium)) { channel = 'Paid Social'; }
			else if (/^(social|social-network|sm|social-media)$/.test(medium)) { channel = 'Organic Social'; }
			else if ('organic' === medium) { channel = 'Organic Search'; }
			else if ('referral' === medium) { channel = 'Referral'; }
			return { channel: channel, source: source };
		}
		if (param('gclid') || param('gbraid') || param('wbraid') || param('msclkid')) {
			return { channel: 'Paid Search', source: source };
		}
		if (param('fbclid')) {
			return { channel: 'Organic Social', source: source };
		}
		if (utmSource) {
			// utm_source without utm_medium: GA4 groups it by the source alone.
			if (AI_NAMES.test(utmSource) || onList(utmSource, CHANNEL_AI_HOSTS)) { return { channel: 'AI Assistant', source: source }; }
			if (SEARCH_NAMES.test(utmSource) || onList(utmSource, CHANNEL_SEARCH_HOSTS, CHANNEL_SEARCH_PATTERNS)) { return { channel: 'Organic Search', source: source }; }
			if (isSocial(utmSource)) { return { channel: 'Organic Social', source: source }; }
			return { channel: 'Unassigned', source: source };
		}
		if (refHost) {
			return { channel: byHost(refHost), source: source };
		}
		return { channel: 'Direct', source: '' };
	}
	/* channel-classifier:end */

	/**
	 * The session's channel, computed once per tab (sessionStorage, same
	 * lifetime as the session id) from the first page the script runs on, and
	 * reused for every event after that: a later page's own-site referrer never
	 * overrides it.
	 */
	var CHANNEL = null;
	function sessionChannel() {
		if (CHANNEL) { return CHANNEL; }
		var stored = null;
		try {
			stored = JSON.parse(window.sessionStorage.getItem('vsps_ch') || 'null');
		} catch (e) { stored = null; }
		if (stored && 'string' === typeof stored.channel && 'string' === typeof stored.source) {
			CHANNEL = { channel: stored.channel, source: stored.source };
			return CHANNEL;
		}
		try {
			CHANNEL = classifyChannel(window.location.search, document.referrer, window.location.hostname);
		} catch (e) {
			CHANNEL = { channel: 'Unassigned', source: '' };
		}
		try { window.sessionStorage.setItem('vsps_ch', JSON.stringify(CHANNEL)); } catch (e) { /* private mode */ }
		return CHANNEL;
	}

	/** ctx: { layout, variant, location_id, appointment_type_id, fields? } */
	function queueHubEvent(name, ctx) {
		try {
			if (!hubEventsOn() || -1 === HUB_EVENT_NAMES.indexOf(name)) { return; }
			ctx = ctx || {};
			var ch = sessionChannel();
			var event = {
				event_id: randomId(),
				session_id: sessionId(),
				name: name,
				device: deviceType(),
				channel: ch.channel,
				source: ch.source,
				layout: String(ctx.layout || ''),
				variant: String(ctx.variant || ''),
				location_id: null == ctx.location_id ? '' : String(ctx.location_id),
				appointment_type_id: null == ctx.appointment_type_id ? '' : String(ctx.appointment_type_id),
				page_path: String(window.location.pathname || '').slice(0, 255)
			};
			if ('form_abandoned' === name) { event.fields = ctx.fields || []; }
			HUB_EVENTS.queue.push(event);
			listenForPageHide();
			if (-1 !== HUB_FLUSH_NOW.indexOf(name)) {
				flushHubEvents();
			} else if (!HUB_EVENTS.timer) {
				HUB_EVENTS.timer = window.setTimeout(flushHubEvents, HUB_FLUSH_MS);
			}
		} catch (e) { /* never in the way of the widget */ }
	}

	function flushHubEvents() {
		try {
			if (HUB_EVENTS.timer) {
				window.clearTimeout(HUB_EVENTS.timer);
				HUB_EVENTS.timer = null;
			}
			var url = CFG.restUrl + '/events';
			while (HUB_EVENTS.queue.length) {
				// text/plain (sendBeacon's own type for a string): no CORS preflight anywhere.
				var body = JSON.stringify({ events: HUB_EVENTS.queue.splice(0, HUB_MAX_PER_CALL) });
				var sent = false;
				try {
					sent = !!(window.navigator.sendBeacon && window.navigator.sendBeacon(url, body));
				} catch (e) { sent = false; }
				if (!sent && window.fetch) {
					window.fetch(url, {
						method: 'POST',
						body: body,
						keepalive: true,
						credentials: 'same-origin',
						headers: { 'Content-Type': 'text/plain;charset=UTF-8' }
					}).catch(function () { /* analytics only */ });
				}
			}
		} catch (e) { /* analytics only */ }
	}

	function onPageHide() {
		try {
			OPEN_FORMS.slice().forEach(function (entry) { entry.widget.abandonForm(entry.bk, true); });
		} catch (e) { /* analytics only */ }
		flushHubEvents();
	}

	function listenForPageHide() {
		if (HUB_EVENTS.listening) { return; }
		HUB_EVENTS.listening = true;
		window.addEventListener('pagehide', onPageHide);
		document.addEventListener('visibilitychange', function () {
			if ('hidden' === document.visibilityState) { onPageHide(); }
		});
	}

	// Form input name → field registry key (VSPS_Fields::REGISTRY). Names not
	// listed are already registry keys; SKIP_INPUTS are not visitor fields.
	var FIELD_KEY_BY_INPUT = {
		address_line1: 'address', address_line2: 'address', address_city: 'address',
		address_state: 'address', address_postal: 'address',
		referral_id: 'referral', notes: 'reason', lookup_email: 'email', age_months: 'age'
	};
	var SKIP_INPUTS = ['vsps_hp', 'weight_unit', 'phone_last4'];

	function controlFilled(node) {
		if ('checkbox' === node.type || 'radio' === node.type) { return !!node.checked; }
		if ('SELECT' === node.tagName) {
			if ('' === node.value) { return false; }
			// A select with no "Select One" choice (pet type) always holds a value:
			// it only counts once the visitor changed it from what the form showed.
			var hasBlank = false;
			var initial = 0;
			for (var i = 0; i < node.options.length; i++) {
				if ('' === node.options[i].value) { hasBlank = true; }
				if (node.options[i].defaultSelected) { initial = i; }
			}
			return hasBlank || node.selectedIndex !== initial;
		}
		return '' !== String(node.value || '').trim();
	}

	/** Registry keys of the fields holding a value, in the form's DOM order (never the values). */
	function filledFieldKeys(container, carriedEmail) {
		var keys = [];
		function add(key) {
			if (-1 === keys.indexOf(key) && keys.length < 40) { keys.push(key); }
		}
		var nodes = container ? container.querySelectorAll('input[name], select[name], textarea[name]') : [];
		var emailOnScreen = false;
		Array.prototype.forEach.call(nodes, function (node) {
			if ('email' === node.name || 'lookup_email' === node.name) { emailOnScreen = true; }
		});
		// A returning client's email was entered on an earlier step (no longer on screen).
		if (carriedEmail && !emailOnScreen) { add('email'); }
		Array.prototype.forEach.call(nodes, function (node) {
			if (-1 !== SKIP_INPUTS.indexOf(node.name) || 'hidden' === node.type || !controlFilled(node)) { return; }
			add(FIELD_KEY_BY_INPUT[node.name] || node.name);
		});
		return keys;
	}

	/* ---------- helpers ---------- */

	function el(tag, className, text) {
		var node = document.createElement(tag);
		if (className) { node.className = className; }
		if (text !== undefined) { node.textContent = text; }
		return node;
	}

	/** Page-unique id ("vsps-type-3"): label `for`, aria-describedby targets. */
	var UID_SEQ = 0;
	function uid(prefix) {
		UID_SEQ++;
		return 'vsps-' + prefix + '-' + UID_SEQ;
	}

	/**
	 * Wires standard popup accessibility onto an overlay already appended to
	 * the page: marks the dialog for assistive tech, traps Tab/Shift+Tab so
	 * keyboard focus can't wander into the hidden page behind it (every
	 * overlay already closes on Escape and on an outside click, so this
	 * never becomes a trap the visitor can't get OUT of, only one they can't
	 * accidentally tab out of), and moves focus onto the popup's own first
	 * control. Returns a function the caller's own close() should call so
	 * focus lands back on whatever opened the popup instead of <body>.
	 *
	 * `openerOverride`: pass this whenever the caller tears down (removes)
	 * ANOTHER overlay right before building this one -- e.g. picking a slot
	 * closes the lightbox picker before the booking form opens, and "Back"
	 * closes the form before the picker reopens. By the time this function's
	 * own `document.activeElement` read would run, that prior overlay (and
	 * whatever had focus inside it) is already gone from the DOM, so the
	 * default capture would silently restore focus to nothing useful. The
	 * caller captures the real opener BEFORE tearing the old overlay down
	 * and hands it in here instead.
	 */
	// Every currently-open popup's overlay, shared across all Widget
	// instances. A page can have more than one widget (and so more than one
	// popup momentarily open, e.g. mid close-then-reopen transition, or two
	// separate shortcode instances): each popup's own focus-escape safety
	// nets below must only correct an escape into the page BEHIND every open
	// popup, never treat landing inside a DIFFERENT, still-open popup as an
	// escape to fight over.
	var OPEN_OVERLAYS = [];
	function insideAnyOpenOverlay(node) {
		for (var i = 0; i < OPEN_OVERLAYS.length; i++) {
			if (OPEN_OVERLAYS[i].contains(node)) { return true; }
		}
		return false;
	}

	/*
	 * The page behind an open popup must not scroll (on phones a swipe inside
	 * the popup used to drag the page along). overflow:hidden alone doesn't
	 * stop iOS Safari, so the body is also pinned with position:fixed at the
	 * current offset, and the exact scroll position comes back on unlock.
	 */
	var SCROLL_LOCK = null;
	function lockPageScroll() {
		if (SCROLL_LOCK) { return; }
		var html = document.documentElement;
		var body = document.body;
		var y = window.pageYOffset || html.scrollTop || 0;
		var gutter = window.innerWidth - html.clientWidth; // the scrollbar that disappears
		SCROLL_LOCK = { y: y, html: html.style.cssText, body: body.style.cssText };
		html.style.overflow = 'hidden';
		body.style.overflow = 'hidden';
		body.style.position = 'fixed';
		body.style.top = (-y) + 'px';
		body.style.left = '0';
		body.style.right = '0';
		body.style.width = '100%';
		if (gutter > 0) { body.style.paddingRight = gutter + 'px'; }
	}
	function unlockPageScroll() {
		// Next tick: a popup that replaces another (picker → booking form)
		// registers right after the first one closes; keep the lock across it.
		setTimeout(function () {
			// anyOverlayOpen(): a popup a theme removed without closing it must
			// not keep the page pinned forever.
			if (anyOverlayOpen() || !SCROLL_LOCK) { return; }
			var lock = SCROLL_LOCK;
			SCROLL_LOCK = null;
			var html = document.documentElement;
			html.style.cssText = lock.html;
			document.body.style.cssText = lock.body;
			var smooth = html.style.scrollBehavior;
			html.style.scrollBehavior = 'auto'; // no smooth-scroll animation back to the spot
			window.scrollTo(0, lock.y);
			html.style.scrollBehavior = smooth;
		}, 0);
	}

	/**
	 * A dialog needs a name (WCAG 4.1.2): its own heading via aria-labelledby,
	 * else "Book Online". Re-run when the content is replaced (the success view).
	 */
	function nameDialog(dialogEl) {
		var ref = dialogEl.getAttribute('aria-labelledby');
		var target = ref ? document.getElementById(ref) : null;
		if (target && dialogEl.contains(target)) { return; }
		var heading = dialogEl.querySelector('h1, h2, h3, h4, .vsps-modal-title');
		if (heading) {
			if (!heading.id) { heading.id = uid('dlg'); }
			dialogEl.removeAttribute('aria-label');
			dialogEl.setAttribute('aria-labelledby', heading.id);
		} else {
			dialogEl.removeAttribute('aria-labelledby');
			if (!dialogEl.getAttribute('aria-label')) { dialogEl.setAttribute('aria-label', I18N.bookOnline); }
		}
	}

	function makeAccessibleModal(overlay, dialogEl, openerOverride) {
		OPEN_OVERLAYS.push(overlay);
		lockPageScroll();
		dialogEl.setAttribute('role', 'dialog');
		dialogEl.setAttribute('aria-modal', 'true');
		nameDialog(dialogEl);
		// So the "no focusable content yet" fallback below can actually focus
		// the dialog itself -- a plain <div>/<aside> isn't focusable otherwise.
		if (!dialogEl.hasAttribute('tabindex')) { dialogEl.setAttribute('tabindex', '-1'); }
		var opener = openerOverride || document.activeElement;

		/** First control that isn't the × close button (falls back to × if nothing else). */
		function firstControl(items) {
			return items.filter(function (node) { return !/(^|\s)vsps-(modal|drawer)-close(\s|$)/.test(node.className); })[0] || items[0];
		}

		function focusable() {
			var items = overlay.querySelectorAll(
				'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]'
			);
			return Array.prototype.filter.call(items, function (node) {
				return (node.offsetWidth || node.offsetHeight) && '-1' !== node.getAttribute('tabindex')
					&& node !== sentinelStart && node !== sentinelEnd;
			});
		}

		/**
		 * Two invisible, zero-size focus sentinels bracket the overlay's real
		 * content. An earlier version tried to predict "is this Tab press
		 * about to leave the boundary" on every keydown by comparing
		 * document.activeElement against a freshly-queried first/last -- that
		 * breaks while the widget's content is still loading asynchronously:
		 * right after opening, "the last focusable element right now" can be
		 * a temporary one (e.g. the type dropdown, before dates/slots exist
		 * yet), so tabbing forward from it wrongly wrapped back to the very
		 * first control, over and over, until loading finished. A visitor
		 * (or anyone using a screen reader, who typically tabs immediately
		 * rather than waiting to look first) could get stuck bouncing between
		 * just those two controls indefinitely. Sentinels sidestep the
		 * prediction entirely: they only redirect once the browser's own
		 * native Tab has ALREADY landed on one, i.e. a boundary was
		 * genuinely just crossed, at which point re-querying focusable()
		 * reflects whatever has actually finished loading by then.
		 */
		function sentinel() {
			var s = document.createElement('div');
			s.className = 'vsps-focus-sentinel';
			s.setAttribute('tabindex', '0');
			s.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
			return s;
		}
		var sentinelStart = sentinel();
		var sentinelEnd = sentinel();
		overlay.insertBefore(sentinelStart, overlay.firstChild);
		overlay.appendChild(sentinelEnd);
		sentinelStart.addEventListener('focus', function () {
			var items = focusable();
			(items[items.length - 1] || dialogEl).focus();
		});
		sentinelEnd.addEventListener('focus', function () {
			var items = focusable();
			(items[0] || dialogEl).focus();
		});

		// Once restoreFocus() below has run, both safety nets must stop
		// correcting anything -- restoreFocus() itself moves focus outside
		// the overlay ON PURPOSE (back to opener), and a focusout/focusin
		// pair already queued from a moment earlier (e.g. the very click on
		// the close button) can still fire its callback on a LATER tick,
		// after this flag is set, and would otherwise yank focus straight
		// back in and undo the restore.
		var closed = false;

		// Safety net on top of the sentinels: content that's still loading
		// asynchronously right as a Tab lands can make the browser's OWN
		// native tab-order calculation (not this file's code) skip past a
		// sentinel that's momentarily zero-size mid-reflow, escaping straight
		// to the page behind the popup. Anything reaching focus outside the
		// overlay while it's still open gets pulled back immediately.
		function onFocusin(e) {
			if (!closed && !insideAnyOpenOverlay(e.target)) {
				(firstControl(focusable()) || dialogEl).focus();
			}
		}
		document.addEventListener('focusin', onFocusin, true);

		// A second, complementary safety net: the widget re-renders parts of
		// itself (a new page of dates loading in, availability refreshing,
		// ...) by clearing and rebuilding DOM nodes -- if the element that
		// currently has focus is one of the ones removed, the browser resets
		// focus to <body> as an intrinsic side effect of the removal itself,
		// WITHOUT necessarily firing a focusin event for onFocusin above to
		// catch (there's no new element actively receiving focus, just the
		// old one disappearing). `focusout` reliably fires for that instead;
		// checking one tick later (after the browser settles on wherever
		// focus really ended up, not mid-transition) and correcting if it
		// landed outside the overlay closes this gap.
		function onFocusOut() {
			window.setTimeout(function () {
				if (!closed && !insideAnyOpenOverlay(document.activeElement)) {
					(firstControl(focusable()) || dialogEl).focus();
				}
			}, 0);
		}
		overlay.addEventListener('focusout', onFocusOut);

		// A tick so the just-inserted content has real layout (offsetWidth
		// checks above) before anything tries to focus it. If the content
		// already put focus on its own first field (the booking forms do),
		// leave it there; otherwise start on the first control that isn't the
		// × close button (WCAG focus order: keyboard users land on what they
		// need to fill in, not on "close").
		window.setTimeout(function () {
			if (closed) { return; }
			if (dialogEl.contains(document.activeElement) && document.activeElement !== dialogEl) { return; }
			(firstControl(focusable()) || dialogEl).focus();
		}, 0);

		return function restoreFocus() {
			closed = true;
			document.removeEventListener('focusin', onFocusin, true);
			overlay.removeEventListener('focusout', onFocusOut);
			sentinelStart.remove();
			sentinelEnd.remove();
			var idx = OPEN_OVERLAYS.indexOf(overlay);
			if (-1 !== idx) { OPEN_OVERLAYS.splice(idx, 1); }
			unlockPageScroll();
			if (opener && 'function' === typeof opener.focus && document.body.contains(opener)) {
				// preventScroll: the page is still pinned this tick; it gets its spot back on unlock.
				opener.focus({ preventScroll: true });
			}
			// A layout switch that waited for this popup. Next tick: a form that
			// replaces a lightbox registers its own overlay right after this one closes.
			if (PENDING_RELAYOUT.length) { setTimeout(runPendingRelayouts, 0); }
		};
	}

	function escHtml(str) {
		var div = document.createElement('div');
		div.textContent = str;
		return div.innerHTML;
	}

	function escAttr(str) {
		return escHtml(str).replace(/"/g, '&quot;');
	}

	function fetchJson(url, options) {
		options = options || {};
		if (CFG.nonce) {
			options.headers = options.headers || {};
			options.headers['X-WP-Nonce'] = CFG.nonce;
		}
		return window.fetch(url, options).then(function (res) {
			return res.text().then(function (text) {
				// A reply that isn't JSON (a proxy or server error page) must not reach
				// the visitor as "Unexpected token '<'": show a plain message instead.
				var json = null;
				try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
				if (!res.ok || null === json) {
					var err = new Error((json && json.message) || I18N.serverError);
					err.status = res.status;
					err.code = (json && json.code) || '';
					err.data = (json && json.data) || {};
					throw err;
				}
				return json;
			});
		});
	}

	/**
	 * While a booking is sending, the form is locked and says so. The button is
	 * NOT disabled: disabling the focused button drops focus to <body>, and the
	 * popup's focus safety net then jumps to the first field, scrolling the form
	 * to the top while the visitor waits (QC 2026-11-19). aria-disabled + the
	 * bk.submitting guard stop a second submission instead.
	 */
	function setFormBusy(form, btn, busy) {
		form.classList.toggle('vsps-busy', busy);
		form.setAttribute('aria-busy', busy ? 'true' : 'false');
		// Read-only, not disabled (disabled would drop focus too): an edit typed
		// while sending would be silently ignored, the request is already built.
		form.querySelectorAll('input, textarea').forEach(function (f) {
			if (busy) {
				if (!f.readOnly) { f.readOnly = true; f.setAttribute('data-vsps-busy-ro', '1'); }
			} else if (f.hasAttribute('data-vsps-busy-ro')) {
				f.readOnly = false;
				f.removeAttribute('data-vsps-busy-ro');
			}
		});
		btn.setAttribute('aria-disabled', busy ? 'true' : 'false');
		btn.disabled = false;
		btn.textContent = busy ? I18N.booking : I18N.confirm;
		var note = form.querySelector('.vsps-sending');
		if (busy && !note) {
			note = el('p', 'vsps-sending', I18N.sending);
			note.setAttribute('role', 'status');
			var actions = form.querySelector('.vsps-actions');
			form.insertBefore(note, actions ? actions.nextSibling : null);
		} else if (!busy && note) {
			note.remove();
		}
	}

	function dateFromIso(iso) {
		return new Date(iso + 'T12:00:00');
	}

	function sameDay(a, b) {
		return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
	}

	function addDaysIso(iso, n) {
		var d = dateFromIso(iso);
		d.setDate(d.getDate() + n);
		return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
	}

	function todayIso() {
		var d = new Date();
		return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
	}


	function formatDateLabel(iso) {
		var d = dateFromIso(iso);
		var today = new Date();
		var tomorrow = new Date(today.getTime() + 86400000);
		if (sameDay(d, today)) { return I18N.today; }
		if (sameDay(d, tomorrow)) { return I18N.tomorrow; }
		return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
	}

	/** "Sept 15" — used by the "Next Available Appointment" line. */
	function formatNextDate(iso) {
		var d = dateFromIso(iso);
		return SHORT_MONTHS[d.getMonth()] + ' ' + d.getDate();
	}

	function formatShortDate(iso) {
		var d = dateFromIso(iso);
		return (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();
	}

	function formatLongDate(iso) {
		return dateFromIso(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
	}

	function formatTime(hhmm) {
		var parts = hhmm.split(':');
		var h = parseInt(parts[0], 10);
		var suffix = h >= 12 ? 'PM' : 'AM';
		var h12 = h % 12 === 0 ? 12 : h % 12;
		return h12 + ':' + parts[1] + ' ' + suffix;
	}

	/* ---------- widget ---------- */

	// Registry of live widget instances, for the #vsps-book external trigger below.
	var WIDGETS = [];

	// Phones: the breakpoint scheduler.css already uses for its compact styles.
	var PHONE_QUERY = '(max-width: 640px)';
	var phoneMedia = null;
	try { phoneMedia = window.matchMedia ? window.matchMedia(PHONE_QUERY) : null; } catch (e) { phoneMedia = null; }

	/** The layout a widget shows right now: `layoutMobile` at phone widths, else `layout`. */
	function layoutFor(config) {
		var desktop = config.layout || 'full';
		if (config.layoutMobile && !config._embedded && phoneMedia && phoneMedia.matches) {
			return config.layoutMobile;
		}
		return desktop;
	}

	/**
	 * A widget with a phone layout redraws when the width crosses the
	 * breakpoint (rotation, resize). Never under an open popup: the booking
	 * form and the picker lightbox hold a reference to the widget that opened
	 * them, so the switch waits until the last popup closes.
	 */
	function watchPhoneLayout(root) {
		if (!phoneMedia || root.__vspsWatching) { return; }
		root.__vspsWatching = true;
		var onChange = function () { relayoutWhenFree(root); };
		if (phoneMedia.addEventListener) { phoneMedia.addEventListener('change', onChange); }
		else if (phoneMedia.addListener) { phoneMedia.addListener(onChange); }
	}

	var PENDING_RELAYOUT = [];

	/** A popup still on the page (one a theme removed without closing it doesn't count). */
	function anyOverlayOpen() {
		for (var i = 0; i < OPEN_OVERLAYS.length; i++) {
			if (document.body.contains(OPEN_OVERLAYS[i])) { return true; }
		}
		return false;
	}

	function relayoutWhenFree(root) {
		if (anyOverlayOpen()) {
			if (-1 === PENDING_RELAYOUT.indexOf(root)) { PENDING_RELAYOUT.push(root); }
			return;
		}
		// Rebuilding under the keyboard focus would drop it to <body>
		// (WCAG 2.4.3): switch once focus leaves the widget.
		var active = document.activeElement;
		if (active && active !== document.body && root.contains(active)) {
			if (!root.__vspsFocusWait) {
				root.__vspsFocusWait = true;
				root.addEventListener('focusout', function onOut() {
					setTimeout(function () {
						if (root.contains(document.activeElement)) { return; }
						root.removeEventListener('focusout', onOut);
						root.__vspsFocusWait = false;
						relayoutWhenFree(root);
					}, 0);
				});
			}
			return;
		}
		relayout(root);
	}

	function runPendingRelayouts() {
		if (anyOverlayOpen()) { return; }
		var roots = PENDING_RELAYOUT.splice(0, PENDING_RELAYOUT.length);
		roots.forEach(relayoutWhenFree);
	}

	function relayout(root) {
		var widget = root.__vspsWidget;
		if (!widget || !document.body.contains(root)) { return; }
		if (layoutFor(widget.config) === widget.layout) { return; }
		var idx = WIDGETS.indexOf(widget);
		// Its in-flight requests land in detached nodes; stop the paging loops.
		widget._retired = true;
		root.classList.remove('vsps-layout-' + widget.layout);
		root.innerHTML = root.__vspsMarkup;
		var fresh = new Widget(root);
		// Keep page order: the #vsps-book trigger opens the first widget.
		var end = WIDGETS.indexOf(fresh);
		if (-1 !== idx && -1 !== end) {
			WIDGETS.splice(end, 1);
			WIDGETS.splice(idx, 1, fresh);
		}
	}

	function Widget(root) {
		this.root = root;
		this._createdAt = Date.now();
		try {
			this.config = JSON.parse(root.getAttribute('data-vsps-config'));
		} catch (e) {
			return;
		}
		this.layout = layoutFor(this.config);
		// The bar keeps its own layout on phones (compact strip via CSS);
		// `layoutMobile` swaps the whole layout there instead.
		if (this.config.layoutMobile && !this.config._embedded) {
			// The server markup, to redraw from when the layout switches.
			if (null == root.__vspsMarkup) { root.__vspsMarkup = root.innerHTML; }
			root.__vspsWidget = this;
			watchPhoneLayout(root);
		}
		this.body = root.querySelector('.vsps-body');
		this.state = { types: [], typeId: null, days: [], selectedDate: null, calMonth: null };
		this.root.classList.add('vsps-layout-' + this.layout);
		WIDGETS.push(this);
		this.init();
	}

	/** All widget events go through here so the A/B variant tags every one. */
	Widget.prototype.track = function (name, data) {
		data = data || {};
		if (this.config.variant) { data.variant = this.config.variant; }
		track(name, data);
		if ('widget_view' === name) {
			// Once per widget per page load (the admin preview re-inits the same root).
			if (this.root.__vspsViewed) { return; }
			this.root.__vspsViewed = true;
		}
		queueHubEvent(name, this.hubContext(data.appointment_type_id));
	};

	/** What every hub event says about this widget (a lightbox reports the layout of the widget that opened it). */
	Widget.prototype.hubContext = function (typeId) {
		var type = null == typeId || '' === typeId ? this.state.typeId : typeId;
		return {
			layout: this.host ? (this.host.layout || '') : this.layout,
			variant: this.config.variant || '',
			location_id: this.config.locationId,
			appointment_type_id: null == type ? '' : type
		};
	};

	/**
	 * form_abandoned: once per booking form, when it closes (×, Back, Escape,
	 * Cancel, outside click) or the page hides, unless the booking went
	 * through. `onHide`: a page hide while a booking request is in flight is
	 * not an abandon (the booking may well complete).
	 */
	Widget.prototype.abandonForm = function (bk, onHide) {
		try {
			if (!bk || bk.abandonSent || !bk.started || bk.completed) { return; }
			if (onHide && bk.submitting) { return; }
			bk.abandonSent = true;
			var ctx = this.hubContext(bk.typeId);
			ctx.fields = filledFieldKeys(bk.step, bk.email);
			queueHubEvent('form_abandoned', ctx);
		} catch (e) { /* analytics only */ }
	};

	function forgetOpenForm(bk) {
		for (var i = OPEN_FORMS.length - 1; i >= 0; i--) {
			if (OPEN_FORMS[i].bk === bk) { OPEN_FORMS.splice(i, 1); }
		}
	}

	Widget.prototype.init = function () {
		var self = this;
		// One view per widget per page load: a phone/desktop layout switch
		// rebuilds the widget on the same root and is not a new view.
		if (!this.config._embedded && !this.root.__vspsViewed) {
			this.track('widget_view', { location_id: this.config.locationId, layout: this.layout });
		}
		fetchJson(CFG.restUrl + '/types?location_id=' + this.config.locationId)
			.then(function (data) {
				var types = data.types || [];
				if (self.config.typeIds && self.config.typeIds.length) {
					types = types.filter(function (t) {
						return self.config.typeIds.map(String).indexOf(String(t.id)) !== -1;
					});
				}
				if (!types.length) {
					self.showMessage(I18N.noOptions);
					return;
				}
				// Admin-chosen primary type goes first (bar/float book it; it also
				// leads the dropdown in full/calendar).
				if (self.config.defaultTypeId) {
					var primary = types.filter(function (t) {
						return String(t.id) === String(self.config.defaultTypeId);
					})[0];
					if (primary) {
						types = [primary].concat(types.filter(function (t) { return t !== primary; }));
					}
				}
				self.state.types = types;
				// The dropdown starts on "Select One" so visitors choose the type
				// themselves; only a type they already picked (carried back from
				// the booking form via _typeId) is preselected.
				var carried = self.config._typeId;
				delete self.config._typeId;
				if (self.usesTypeSelect()) {
					var match = carried ? types.filter(function (t) { return String(t.id) === String(carried); })[0] : null;
					self.state.typeId = match ? match.id : null;
				} else {
					self.state.typeId = types[0].id;
				}
				self.renderShell();
				self.loadAvailability();
				self.loadLocationInfo();
			})
			.catch(function () {
				self.showMessage(I18N.loadFailed);
			});
	};

	Widget.prototype.loadLocationInfo = function () {
		var self = this;
		if (this.config._embedded) { return; }
		fetchJson(CFG.restUrl + '/location-info?location_id=' + this.config.locationId)
			.then(function (info) {
				self.locInfo = info;
				self.applyLocationInfo();
			})
			.catch(function () { /* optional enrichment; stay silent */ });
	};

	/** First fetched day that still has open slots (null while loading / none). */
	Widget.prototype.firstAvailableDate = function () {
		var first = null;
		(this.state.days || []).forEach(function (d) {
			if (!first && d.slots && d.slots.length) { first = d.date; }
		});
		return first;
	};

	/**
	 * A label naming the type these times belong to ("Book First Available
	 * Wellness Appointment"), or the generic one while no type is chosen.
	 */
	Widget.prototype.typedLabel = function (template, fallback) {
		var type = this.currentType();
		return type && type.name ? template.replace('%s', type.name) : fallback;
	};

	/** "Next Available Wellness Appointment · Sept 15" — shared by the bar and the drawer. */
	Widget.prototype.nextAvailableLine = function (className, iso) {
		var date = iso || this.firstAvailableDate();
		var line = el('div', className);
		line.appendChild(el('span', 'vsps-next-title', this.typedLabel(I18N.nextAvailableType, I18N.nextAvailable)));
		if (date) { line.appendChild(el('span', 'vsps-next-date', formatNextDate(date))); }
		return line;
	};

	Widget.prototype.applyLocationInfo = function () {
		var self = this;
		if (!this.locInfo) { return; }
		if ('bar' === this.layout) {
			if (this.barLabel) { this.fillBarLabel(this.barLabel); }
			return;
		}
		if ('float' === this.layout) { return; }
		// full / calendar: one compact line under the title.
		if (this.locLine) { return; }
		var line = el('div', 'vsps-locline');
		var nameBtn = el('button', 'vsps-locline-name', '');
		nameBtn.setAttribute('data-vsps-key', 'locline-name');
		nameBtn.type = 'button';
		nameBtn.appendChild(el('span', null, '\ud83d\udccd ' + this.locInfo.name));
		nameBtn.appendChild(el('span', 'vsps-locline-arrow', '\u203a'));
		nameBtn.addEventListener('click', function () { self.openDrawer(); });
		line.appendChild(nameBtn);
		this.locLine = line;
		this.body.insertBefore(line, this.body.firstChild ? this.body.firstChild.nextSibling : null);
	};

	Widget.prototype.fillBarLabel = function (label) {
		var self = this;
		label.innerHTML = '';
		// "Next Available Appointment · Sept 15" (the date of the quick-pick chips),
		// then the clinic name as the way into the details drawer.
		label.appendChild(this.nextAvailableLine('vsps-bar-next', this.barDate));
		if (this.locInfo) {
			var nameBtn = el('button', 'vsps-bar-name', '');
			nameBtn.setAttribute('data-vsps-key', 'bar-name');
			nameBtn.type = 'button';
			nameBtn.appendChild(el('span', null, this.locInfo.name));
			nameBtn.appendChild(el('span', 'vsps-locline-arrow', '\u203a'));
			nameBtn.addEventListener('click', function () { self.openDrawer(); });
			label.appendChild(nameBtn);
		}
	};

	/** Slide-in drawer with map, contact info and hours. */
	Widget.prototype.openDrawer = function () {
		var self = this;
		var info = this.locInfo;
		if (!info) { return; }
		this.track('location_details_open', { location_id: this.config.locationId });

		var overlay = el('div', 'vsps-overlay vsps-drawer-overlay');
		var drawer = el('aside', 'vsps-drawer');
		overlay.appendChild(drawer);
		try {
			var primary = window.getComputedStyle(this.root).getPropertyValue('--vsps-primary');
			if (primary) { overlay.style.setProperty('--vsps-primary', primary.trim()); }
		} catch (e) { /* non-blocking */ }

		var restoreFocus;
		function onKeydown(e) { if (e.key === 'Escape' && OPEN_OVERLAYS[OPEN_OVERLAYS.length - 1] === overlay) { close(); } }
		function close() {
			document.removeEventListener('keydown', onKeydown);
			if (restoreFocus) { restoreFocus(); }
			overlay.remove();
		}
		document.addEventListener('keydown', onKeydown);
		overlay.addEventListener('click', function (e) { if (e.target === overlay) { close(); } });

		var closeBtn = el('button', 'vsps-modal-close', '\u00d7');
		closeBtn.type = 'button';
		closeBtn.setAttribute('aria-label', I18N.close);
		closeBtn.addEventListener('click', close);
		drawer.appendChild(closeBtn);

		// Map (keyless Google embed; lat/long when present, address otherwise).
		var query = (info.latitude && info.longitude)
			? info.latitude + ',' + info.longitude
			: (info.address || info.name).replace(/\n/g, ', ');
		if (query) {
			var map = document.createElement('iframe');
			map.className = 'vsps-drawer-map';
			map.title = (info.name || 'Clinic') + ' map';
			map.setAttribute('loading', 'lazy');
			map.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
			map.src = 'https://maps.google.com/maps?q=' + encodeURIComponent(query) + '&z=14&output=embed';
			drawer.appendChild(map);
		}

		drawer.appendChild(el('h4', 'vsps-drawer-name', info.name));
		if (info.address) {
			var addr = el('p', 'vsps-drawer-address', info.address);
			drawer.appendChild(addr);
		}
		drawer.appendChild(this.nextAvailableLine('vsps-drawer-next'));

		if (info.weekly && info.weekly.length) {
			drawer.appendChild(el('h5', 'vsps-drawer-hours-title', I18N.hoursTitle));
			var table = el('table', 'vsps-drawer-hours');
			var todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
			info.weekly.forEach(function (row) {
				var tr = el('tr', row[0] === todayName ? 'is-today' : null);
				tr.appendChild(el('td', null, row[0]));
				tr.appendChild(el('td', null, row[1]));
				table.appendChild(tr);
			});
			drawer.appendChild(table);
		}

		var book = el('button', 'vsps-btn-primary vsps-drawer-book', I18N.bookOnline);
		book.type = 'button';
		book.addEventListener('click', function () {
			// Capture before close() removes the drawer (and this very
			// button) from the DOM -- otherwise openFullModal()'s own default
			// capture runs after the button is already gone (likely landing
			// on <body>, which isn't focusable, so restoreFocus() would
			// later silently do nothing).
			var opener = document.activeElement;
			close();
			self.openFullModal(null, '', opener);
		});
		drawer.appendChild(book);

		if (info.phone) {
			var call = el('a', 'vsps-drawer-call', I18N.callUs + ' ' + info.phone);
			call.href = 'tel:' + info.phone.replace(/[^0-9+]/g, '');
			drawer.appendChild(call);
		}

		var links = el('p', 'vsps-drawer-links', '');
		function addLink(href, text) {
			var a = el('a', null, text);
			a.href = href;
			a.target = '_blank';
			a.rel = 'noopener';
			links.appendChild(a);
		}
		if (info.address) {
			addLink('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(info.address.replace(/\n/g, ', ')), I18N.directions);
		}
		// No "Visit Website" link: the widget already lives on the clinic's site.
		if (info.googleLink) { addLink(info.googleLink, I18N.reviews); }
		if (links.childNodes.length) { drawer.appendChild(links); }

		document.body.appendChild(overlay);
		restoreFocus = makeAccessibleModal(overlay, drawer);
	};

	Widget.prototype.showMessage = function (text) {
		this.body.innerHTML = '';
		this.body.appendChild(el('p', 'vsps-message', text));
	};

	/** bar/float use the first type and hide the selector to stay compact. */
	Widget.prototype.usesTypeSelect = function () {
		return ('full' === this.layout || 'calendar' === this.layout) && this.state.types.length > 1;
	};

	Widget.prototype.renderShell = function () {
		var self = this;
		this.body.innerHTML = '';
		if (this.config._notice) {
			// e.g. "That time is no longer available" when re-opened from the booking form.
			this.body.appendChild(el('p', 'vsps-notice', this.config._notice));
		}

		if (this.usesTypeSelect()) {
			var select = el('select', 'vsps-type-select');
			// Its visible "Appointment Type" label is wired with for/id; the id is
			// unique per render, so several widgets can share a page.
			select.id = uid('type');
			var placeholder = el('option', null, I18N.selectOne);
			placeholder.value = '';
			placeholder.disabled = true;
			placeholder.selected = !this.state.typeId;
			select.appendChild(placeholder);
			this.state.types.forEach(function (t) {
				var opt = el('option', null, t.name);
				opt.value = t.id;
				opt.selected = String(t.id) === String(self.state.typeId);
				select.appendChild(opt);
			});
			if (!this.state.typeId) { select.classList.add('vsps-type-empty'); }
			select.addEventListener('change', function () {
				if (!select.value) { return; }
				select.classList.remove('vsps-type-empty');
				// Keep the day the visitor was looking at (falls back to the
				// first open day when the new type has nothing that day).
				if (self.state.selectedDate) { self.config._initialDate = self.state.selectedDate; }
				self.state.typeId = select.value;
				self.loadAvailability();
			});
			var typeWrap = el('div', 'vsps-type-wrap');
			var typeLabel = el('label', 'vsps-label', I18N.apptType);
			typeLabel.htmlFor = select.id;
			typeWrap.appendChild(typeLabel);
			typeWrap.appendChild(select);
			this.body.appendChild(typeWrap);
		} else if ('full' === this.layout || 'calendar' === this.layout) {
			this.body.appendChild(el('p', 'vsps-single-type', this.state.types[0].name));
		}

		this.contentEl = el('div', 'vsps-content');
		this.body.appendChild(this.contentEl);
		this.takeInitialFocus();
	};

	/**
	 * Inside a popup (the full picker) the content arrives after the popup
	 * opened, so at that moment × was the only thing focusable. Once the real
	 * controls exist, move focus from × to the first one (the type dropdown,
	 * else the selected day) — only while the visitor hasn't moved it yet.
	 */
	Widget.prototype.takeInitialFocus = function () {
		if (!this.config._embedded || this._initialFocusDone) { return; }
		if (Date.now() - this._createdAt > 5000) { this._initialFocusDone = true; return; }
		var modal = this.root.closest ? this.root.closest('.vsps-modal') : null;
		var active = document.activeElement;
		if (!modal || !(active === modal || active === document.body || (modal.contains(active) && /vsps-modal-close/.test(active.className)))) {
			if (modal && modal.contains(active) && !/vsps-modal-close/.test(active.className)) { this._initialFocusDone = true; }
			return;
		}
		var target = this.body.querySelector('.vsps-type-select') ||
			this.contentEl.querySelector('.vsps-date-btn.is-active, .vsps-cal-day.is-active, .vsps-date-btn:not([disabled]), .vsps-cal-day:not([disabled])');
		if (target) {
			target.focus({ preventScroll: true });
			revealInStrip(target);
			this._initialFocusDone = true;
		}
	};

	Widget.prototype.currentType = function () {
		var id = this.state.typeId;
		return this.state.types.filter(function (t) { return t.id === id; })[0];
	};

	/** How many more days may still be fetched before the horizon (max_days). */
	Widget.prototype.horizonLeft = function () {
		return Math.max(0, (this.config.horizonDays || 30) - this.state.days.length);
	};

	Widget.prototype.pageSize = function () {
		var size = Math.max(1, this.config.days || 7);
		// The month picker fills the horizon in the background: bigger pages, fewer round-trips.
		return 'calendar' === this.layout ? Math.max(14, size) : size;
	};

	/** One page of availability (each day is one Vetspire query server-side). */
	Widget.prototype.fetchDays = function (startIso, count) {
		var url = CFG.restUrl + '/availability?location_id=' + this.config.locationId +
			'&appointment_type_id=' + this.state.typeId + '&days=' + count +
			(startIso ? '&start_date=' + startIso : '');
		return fetchJson(url).then(function (data) { return data.days || []; });
	};

	/** Appends a page, dropping any day already loaded (defensive: the server
	 * resets an out-of-range start_date to today). Returns the days actually added. */
	Widget.prototype.appendDays = function (days) {
		var last = this.lastLoadedDate();
		var fresh = last ? days.filter(function (d) { return d.date > last; }) : days;
		this.state.days = this.state.days.concat(fresh);
		return fresh;
	};

	Widget.prototype.lastLoadedDate = function () {
		var days = this.state.days;
		return days.length ? days[days.length - 1].date : null;
	};

	/**
	 * Loads availability in pages (config.days at a time) up to the horizon.
	 * Keeps paging while nothing bookable has shown up yet, or until the day
	 * the visitor was looking at (re-open from the booking form) is covered.
	 */
	Widget.prototype.loadAvailability = function () {
		var self = this;
		if (!this.state.typeId) {
			this.showTypeRequired();
			return;
		}
		// Race guard: only the latest request may update state (type can be
		// switched while a slower fetch is still in flight).
		var requestId = (this.lastRequestId = (this.lastRequestId || 0) + 1);
		this.contentEl.innerHTML = '';
		var loadingEl = el('p', 'vsps-loading', I18N.loading);
		loadingEl.setAttribute('role', 'status');
		this.contentEl.appendChild(loadingEl);
		this.state.days = [];
		this.state.loadingMore = false;
		this.state.exhausted = false;

		var page = this.pageSize();
		var wanted = this.config._initialDate || null;
		delete this.config._initialDate;

		function step() {
			var count = Math.min(page, self.horizonLeft());
			var last = self.lastLoadedDate();
			if (last) {
				// Still looking beyond the first page: say which week is being checked.
				var from = addDaysIso(last, 1);
				var label = formatNextDate(from) + ' \u2013 ' + formatNextDate(addDaysIso(from, count - 1));
				var loading = self.contentEl.querySelector('.vsps-loading');
				if (loading) { loading.textContent = I18N.searchingDates.replace('%s', label); }
			}
			return self.fetchDays(last ? addDaysIso(last, 1) : null, count).then(function (days) {
				if (requestId !== self.lastRequestId) { return; }
				days = self.appendDays(days);
				if (!days.length) { self.state.exhausted = true; }
				var first = self.firstAvailableDate();
				var wantedOk = wanted && self.state.days.some(function (d) { return d.date === wanted && d.slots.length; });
				var wantedAhead = wanted && !wantedOk && wanted > (self.lastLoadedDate() || '');
				var canLoad = days.length && self.horizonLeft() > 0;
				if (canLoad && (!first || wantedAhead)) { return step(); }
				if (!first) {
					self.contentEl.innerHTML = '';
					self.contentEl.appendChild(el('p', 'vsps-message', I18N.noTimes.replace('%d', String(self.state.days.length))));
					return;
				}
				self.state.selectedDate = wantedOk ? wanted : first;
				self.state.calMonth = null;
				self.renderLayout();
				// The month picker wants the whole horizon; fill it in the background.
				if ('calendar' === self.layout) { self.fillHorizon(); }
			});
		}
		step().catch(function () {
			if (requestId !== self.lastRequestId) { return; }
			self.contentEl.innerHTML = '';
			self.contentEl.appendChild(el('p', 'vsps-message', I18N.timesFailed));
		});
	};

	/**
	 * No appointment type chosen yet: availability depends on the type, so no
	 * request is made. The upcoming days are still shown (and can be picked)
	 * without open counts, and the times area asks for a type first.
	 */
	Widget.prototype.showTypeRequired = function () {
		// Invalidate any availability request still in flight.
		this.lastRequestId = (this.lastRequestId || 0) + 1;
		var wanted = this.config._initialDate || null;
		delete this.config._initialDate;
		var count = 'calendar' === this.layout ? Math.max(this.pageSize(), this.config.horizonDays || 30) : this.pageSize();
		var start = todayIso();
		var days = [];
		for (var i = 0; i < count; i++) {
			days.push({ date: addDaysIso(start, i), slots: [] });
		}
		this.state.days = days;
		this.state.loadingMore = false;
		this.state.exhausted = true;
		this.state.selectedDate = (wanted && days.some(function (d) { return d.date === wanted; })) ? wanted : days[0].date;
		this.state.calMonth = null;
		this.renderLayout();
	};

	Widget.prototype.typeRequiredMessage = function () {
		var msg = el('p', 'vsps-type-required', I18N.selectTypeFirst);
		msg.setAttribute('role', 'status');
		return msg;
	};

	/** Appends the next page of days (called by the date strip when it runs out). */
	Widget.prototype.loadMoreDays = function () {
		var self = this;
		if (this._retired || this.state.loadingMore || this.state.exhausted || this.horizonLeft() <= 0 || !this.state.days.length) {
			return Promise.resolve(false);
		}
		var requestId = this.lastRequestId;
		var count = Math.min(this.pageSize(), this.horizonLeft());
		this.state.loadingMore = true;
		// The placeholder render must not jump the strip back to the active day
		// (that would also overwrite datesScroll through the scroll listener).
		this.keepDatesScroll = true;
		this.renderLayout();
		return this.fetchDays(addDaysIso(this.lastLoadedDate(), 1), count).then(function (days) {
			if (requestId !== self.lastRequestId) { return false; }
			self.state.loadingMore = false;
			days = self.appendDays(days);
			if (!days.length) { self.state.exhausted = true; }
			self.keepDatesScroll = true;
			self.renderLayout();
			return days.length > 0;
		}).catch(function () {
			if (requestId !== self.lastRequestId) { return false; }
			self.state.loadingMore = false;
			self.keepDatesScroll = true;
			self.renderLayout();
			return false;
		});
	};

	/** Calendar: keep paging quietly until the horizon is covered. */
	Widget.prototype.fillHorizon = function () {
		var self = this;
		if (this._retired) { return; }
		this.loadMoreDays().then(function (more) { if (more && !self._retired) { self.fillHorizon(); } });
	};

	/**
	 * Re-rendering rebuilds every button, which drops keyboard focus (to the ×
	 * close button via the popup's safety net, or to <body> on the page).
	 * Remember which control had focus by its data-vsps-key and put focus
	 * back on its replacement (WCAG 2.4.3 / 2.4.7). Seen live: tabbing along
	 * the date strip scrolls it, which pages in more days and re-renders.
	 */
	Widget.prototype.renderLayout = function () {
		var focused = document.activeElement;
		var hadFocus = !!focused && focused !== document.body && this.contentEl.contains(focused);
		var focusKey = hadFocus ? focused.getAttribute('data-vsps-key') : null;
		this.renderLayoutInner();
		if (hadFocus && focusKey) { this.restoreFocus(focusKey); } else if (!hadFocus) { this.takeInitialFocus(); }
	};

	Widget.prototype.restoreFocus = function (key) {
		var root = this.contentEl;
		var target = key ? root.querySelector('[data-vsps-key="' + key.replace(/"/g, '') + '"]') : null;
		if (!target || target.disabled) {
			// "More dates" is disabled while it loads: stay on the last loaded day.
			var days = root.querySelectorAll('.vsps-date-btn:not(.vsps-date-more):not([disabled])');
			target = ('more-dates' === key && days.length) ? days[days.length - 1]
				: root.querySelector('.vsps-date-btn.is-active, .vsps-cal-day.is-active') ||
				root.querySelector('button:not([disabled]), select, input, a[href]');
		}
		if (target) {
			target.focus({ preventScroll: true });
			revealInStrip(target);
		}
	};

	/** Scrolls the date strip just enough that the focused day is fully visible (WCAG 2.4.11). */
	function revealInStrip(node) {
		var strip = node && node.closest ? node.closest('.vsps-dates') : null;
		if (!strip) { return; }
		var r = node.getBoundingClientRect();
		var box = strip.getBoundingClientRect();
		if (r.left < box.left + 6) {
			strip.scrollLeft -= (box.left + 8) - r.left;
		} else if (r.right > box.right - 6) {
			strip.scrollLeft += r.right - (box.right - 8);
		}
	}

	Widget.prototype.renderLayoutInner = function () {
		this.contentEl.innerHTML = '';
		if (this.inlineNotice) {
			this.contentEl.appendChild(el('p', 'vsps-notice', this.inlineNotice));
			this.inlineNotice = '';
		}
		if ('bar' === this.layout) {
			this.renderBar();
		} else if ('calendar' === this.layout) {
			this.renderCalendar();
		} else if ('float' === this.layout) {
			this.renderFloat();
		} else {
			this.renderDates();
			this.renderSlots();
		}
	};

	/**
	 * Builds the full-picker lightbox (overlay + modal + a disposable inner
	 * widget) and appends it to <body>. Shared by Widget.prototype.openFullModal
	 * (sourced from an existing on-page widget) and the standalone version
	 * used when the #vsps-book trigger fires on a page with no widget/shortcode
	 * at all -- this file's own history is full of subtle bugs fixed in
	 * exactly this overlay/close/brand-color logic, so it's built once here
	 * instead of keeping two copies that could drift.
	 */
	function buildFullPickerLightbox(cfg, primaryColor, title, host, initialDate, notice, openerOverride, typeId) {
		// Captured once, up front, so both the trap setup below AND the
		// embedded widget's own _opener (openForm/backToPicker read this back
		// once THIS lightbox itself gets torn down) agree on the same stable
		// element -- see the _opener comment further down.
		var opener = openerOverride || document.activeElement;
		var overlay = el('div', 'vsps-overlay');
		var modal = el('div', 'vsps-modal vsps-modal-wide');
		overlay.appendChild(modal);
		if (primaryColor) { overlay.style.setProperty('--vsps-primary', primaryColor); }

		var restoreFocus;
		function onKeydown(e) { if (e.key === 'Escape' && OPEN_OVERLAYS[OPEN_OVERLAYS.length - 1] === overlay) { close(); } }
		function close() {
			document.removeEventListener('keydown', onKeydown);
			if (restoreFocus) { restoreFocus(); }
			overlay.remove();
		}
		document.addEventListener('keydown', onKeydown);
		overlay.addEventListener('click', function (e) { if (e.target === overlay) { close(); } });

		var closeBtn = el('button', 'vsps-modal-close', '×');
		closeBtn.type = 'button';
		closeBtn.setAttribute('aria-label', I18N.close);
		closeBtn.addEventListener('click', close);
		modal.appendChild(closeBtn);

		var inner = el('div', 'vsps-widget vsps-embedded');
		// The .vsps-widget class defines a default --vsps-primary, which would
		// override the overlay's inherited value — set it inline like the
		// shortcode does so the brand color survives into the modal.
		if (primaryColor) { inner.style.setProperty('--vsps-primary', primaryColor); }
		var innerCfg = {};
		Object.keys(cfg).forEach(function (k) { innerCfg[k] = cfg[k]; });
		innerCfg.layout = 'full';
		delete innerCfg.layoutMobile;
		innerCfg._embedded = true;
		innerCfg._initialDate = initialDate || null;
		innerCfg._notice = notice || '';
		// A type the visitor already chose (Back / "Choose another time" from the
		// booking form); a fresh picker starts on "Select One".
		innerCfg._typeId = typeId || null;
		inner.setAttribute('data-vsps-config', JSON.stringify(innerCfg));
		inner.innerHTML = '<h3 class="vsps-title"></h3><div class="vsps-body"><p class="vsps-loading"></p></div>';
		inner.querySelector('.vsps-title').textContent = title || 'Book an Appointment';
		inner.querySelector('.vsps-loading').textContent = I18N.loading;
		modal.appendChild(inner);
		document.body.appendChild(overlay);
		restoreFocus = makeAccessibleModal(overlay, modal, opener);

		var embedded = new Widget(inner);
		// When a slot is picked inside the lightbox, close it before the form opens.
		embedded.onBeforeForm = close;
		embedded.host = host;
		// The slot button the visitor is about to click lives inside THIS
		// lightbox and will be destroyed the moment it closes (onBeforeForm),
		// so it can never be a valid focus-restore target for the form that
		// opens next -- openForm()/backToPicker() read this stable opener
		// back instead of capturing document.activeElement themselves
		// whenever config._embedded is true.
		embedded._opener = opener;
	}

	/**
	 * Opens the FULL picker in a lightbox (View All / Book Online / More).
	 * Choosing a slot closes the picker and opens the booking form modal.
	 *
	 * `openerOverride`: see makeAccessibleModal — backToPicker() passes this
	 * when it's reopening the picker right after closing the booking form,
	 * since by the time this function ran that form (and whatever inside it
	 * had focus, e.g. its own Back button) would already be gone from the DOM.
	 */
	Widget.prototype.openFullModal = function (initialDate, notice, openerOverride, typeId) {
		var primaryColor = '';
		try {
			primaryColor = window.getComputedStyle(this.root).getPropertyValue('--vsps-primary').trim();
		} catch (e) { /* non-blocking */ }
		var titleEl = this.root.querySelector('.vsps-title');
		buildFullPickerLightbox(
			this.config, primaryColor, titleEl ? titleEl.textContent : 'Book an Appointment',
			this.host || this, initialDate, notice, openerOverride, typeId
		);
	};

	/**
	 * Close the booking form and get back to the time picker: the lightbox for
	 * bar/float (and for forms opened from a lightbox); in place for the full and
	 * calendar layouts, whose picker is already on the page.
	 */
	Widget.prototype.backToPicker = function (notice) {
		// The Back button about to be clicked lives inside the form, which
		// bk.close() below is about to remove -- reuse the same stable opener
		// openForm() resolved (and persisted onto this._opener) rather than
		// capturing document.activeElement here, which would just be that
		// soon-to-be-destroyed Back button itself.
		var opener = this._opener || document.activeElement;
		var bk = this._bk;
		if (bk) { bk.close(); }
		var inline = !this.host && ('full' === this.layout || 'calendar' === this.layout);
		if (!inline) {
			(this.host || this).openFullModal(bk ? bk.date : null, notice || '', opener, this.state.typeId);
			return;
		}
		if (notice) {
			this.inlineNotice = notice;
			this.config._initialDate = bk ? bk.date : null;
			this.loadAvailability();
		}
	};

	Widget.prototype.day = function (iso) {
		return this.state.days.filter(function (d) { return d.date === iso; })[0];
	};

	Widget.prototype.slotButton = function (dayIso, slot, className) {
		var self = this;
		var btn = el('button', className || 'vsps-slot-btn', formatTime(slot.time));
		btn.type = 'button';
		btn.setAttribute('data-vsps-key', 'slot:' + dayIso + ':' + slot.time + ':' + (slot.providerId || '') + ':' + (className || 'vsps-slot-btn'));
		// The visible text is just "9:30 AM": say which day too (WCAG 2.4.6 / 4.1.2).
		btn.setAttribute('aria-label', formatTime(slot.time) + ', ' + formatLongDate(dayIso) +
			(slot.provider && slot.provider.name ? ', ' + slot.provider.name : ''));
		if (slot.provider && slot.provider.name) { btn.title = slot.provider.name; }
		btn.addEventListener('click', function () {
			self.track('slot_selected', {
				location_id: self.config.locationId,
				appointment_type_id: self.state.typeId,
				date: dayIso,
				time: slot.time,
				layout: self.layout
			});
			if (self.config.mode === 'link' && self.config.linkUrl) {
				window.location.href = self.config.linkUrl;
				return;
			}
			self.pickSlot(dayIso, slot);
		});
		return btn;
	};

	/**
	 * The bar/float quick times on the page always belong to the primary type
	 * (no dropdown there), so when the clinic offers more than one type the
	 * visitor confirms it first. Times picked inside the full picker skip this:
	 * the visitor chose the type there themselves.
	 */
	Widget.prototype.needsTypeConfirm = function () {
		return ('bar' === this.layout || 'float' === this.layout) &&
			!this.config._embedded && this.state.types.length > 1;
	};

	Widget.prototype.pickSlot = function (date, slot) {
		if (this.needsTypeConfirm()) {
			this.openTypeConfirm(date, slot);
			return;
		}
		this.openForm(date, slot);
	};

	/**
	 * "The time you have selected is for a wellness appointment…" — Yes goes on
	 * to the booking form; "Choose another appointment type" and Back open the
	 * full picker on "Select One" (the clicked day stays selected there).
	 */
	Widget.prototype.openTypeConfirm = function (date, slot) {
		var self = this;
		var type = this.currentType();
		// The type's own name, as the clinic wrote it ("Wellness", "Wellness Exam -
		// Established Clients"): no article or lower-casing guessed around it.
		var phrase = String(type.name).trim();
		var opener = document.activeElement;
		var primary = '';
		try {
			primary = window.getComputedStyle(this.root).getPropertyValue('--vsps-primary');
		} catch (e) { /* non-blocking */ }
		var overlay = el('div', 'vsps-overlay');
		var modal = el('div', 'vsps-modal vsps-type-confirm');
		overlay.appendChild(modal);
		if (primary) { overlay.style.setProperty('--vsps-primary', primary.trim()); }

		var restoreFocus;
		function onKeydown(e) { if (e.key === 'Escape' && OPEN_OVERLAYS[OPEN_OVERLAYS.length - 1] === overlay) { close(); } }
		function close() {
			document.removeEventListener('keydown', onKeydown);
			if (restoreFocus) { restoreFocus(); }
			overlay.remove();
		}
		document.addEventListener('keydown', onKeydown);
		overlay.addEventListener('click', function (e) { if (e.target === overlay) { close(); } });

		var closeBtn = el('button', 'vsps-modal-close', '×');
		closeBtn.type = 'button';
		closeBtn.setAttribute('aria-label', I18N.close);
		closeBtn.addEventListener('click', function () { close(); });
		modal.appendChild(closeBtn);
		modal.appendChild(el('p', 'vsps-step-q', I18N.typeConfirmText.replace('%s', function () { return phrase; })));

		var yes = el('button', 'vsps-btn-primary vsps-btn-block', I18N.typeConfirmYes.replace('%s', function () { return phrase; }));
		yes.type = 'button';
		yes.addEventListener('click', function () {
			close();
			self.openForm(date, slot);
		});
		function chooseAnother() {
			close();
			self.openFullModal(date, '', opener);
		}
		var other = el('button', 'vsps-btn-secondary vsps-btn-block', I18N.typeChooseAnother);
		other.type = 'button';
		other.addEventListener('click', chooseAnother);
		modal.appendChild(yes);
		modal.appendChild(other);
		modal.appendChild(this.backLink(chooseAnother));

		document.body.appendChild(overlay);
		restoreFocus = makeAccessibleModal(overlay, modal, opener);
	};

	/* ---------- layout: full ---------- */

	Widget.prototype.renderDates = function () {
		var self = this;
		var wrap = el('div', 'vsps-dates-wrap');
		var datesEl = el('div', 'vsps-dates');
		var prev = el('button', 'vsps-dates-arrow vsps-dates-prev', '\u2039');
		var next = el('button', 'vsps-dates-arrow vsps-dates-next', '\u203a');
		prev.type = 'button';
		next.type = 'button';
		prev.setAttribute('data-vsps-key', 'dates-prev');
		next.setAttribute('data-vsps-key', 'dates-next');
		prev.setAttribute('aria-label', I18N.earlierDates);
		next.setAttribute('aria-label', I18N.laterDates);
		function nearEnd() { return datesEl.scrollLeft + datesEl.clientWidth >= datesEl.scrollWidth - 60; }
		prev.addEventListener('click', function () { datesEl.scrollBy({ left: -Math.max(120, datesEl.clientWidth * 0.8), behavior: 'smooth' }); });
		next.addEventListener('click', function () {
			datesEl.scrollBy({ left: Math.max(120, datesEl.clientWidth * 0.8), behavior: 'smooth' });
			// Reaching the end of what is loaded fetches the next page.
			window.setTimeout(function () { if (nearEnd()) { self.loadMoreDays(); } }, 400);
		});
		datesEl.addEventListener('scroll', function () {
			self.datesScroll = datesEl.scrollLeft;
			if (nearEnd()) { self.loadMoreDays(); }
		});
		datesEl.addEventListener('focusin', function (e) {
			var keyboard = true;
			try { keyboard = e.target.matches(':focus-visible'); } catch (err) { /* old browsers: keep revealing */ }
			if (keyboard) { revealInStrip(e.target); }
		});
		var total = this.state.days.length;
		// No type chosen: open counts are unknown, every day stays pickable.
		var pending = !this.state.typeId;
		this.state.days.forEach(function (d, idx) {
			var btn = el('button', 'vsps-date-btn', '');
			btn.type = 'button';
			btn.setAttribute('data-vsps-key', 'date:' + d.date);
			btn.setAttribute('aria-pressed', d.date === self.state.selectedDate ? 'true' : 'false');
			btn.appendChild(el('span', 'vsps-date-label', formatDateLabel(d.date)));
			var countText = pending ? ' ' : (d.slots.length ? d.slots.length + ' ' + I18N.open : '—');
			btn.appendChild(el('span', 'vsps-date-count', countText));
			if (!pending && !d.slots.length) { btn.disabled = true; }
			if (d.date === self.state.selectedDate) { btn.classList.add('is-active'); }
			btn.addEventListener('click', function () {
				self.state.selectedDate = d.date;
				self.keepDatesScroll = true;
				self.datesScroll = datesEl.scrollLeft;
				self.renderLayout();
				// Picking one of the last loaded days pulls in the following ones.
				if (idx >= total - 2) { self.loadMoreDays(); }
			});
			datesEl.appendChild(btn);
		});
		if (this.horizonLeft() > 0 && !this.state.exhausted) {
			var more = el('button', 'vsps-date-btn vsps-date-more', '');
			more.type = 'button';
			more.setAttribute('data-vsps-key', 'more-dates');
			more.appendChild(el('span', 'vsps-date-label', this.state.loadingMore ? '\u2026' : '\u203a'));
			more.appendChild(el('span', 'vsps-date-count', I18N.moreDates));
			more.disabled = !!this.state.loadingMore;
			more.addEventListener('click', function () { self.loadMoreDays(); });
			datesEl.appendChild(more);
		}
		wrap.appendChild(prev);
		wrap.appendChild(datesEl);
		wrap.appendChild(next);
		this.contentEl.appendChild(wrap);
		// Keep the strip where the visitor left it after paging; otherwise bring
		// the selected day into view. Hide the arrows when everything fits.
		var active = datesEl.querySelector('.is-active');
		if (this.keepDatesScroll) {
			datesEl.scrollLeft = this.datesScroll || 0;
			this.keepDatesScroll = false;
		} else if (active) {
			datesEl.scrollLeft = Math.max(0, active.offsetLeft - 8);
		}
		if (datesEl.scrollWidth <= datesEl.clientWidth + 2) { wrap.classList.add('vsps-dates-fit'); }
	};

	Widget.prototype.renderSlots = function () {
		var self = this;
		if (!this.state.typeId) {
			this.contentEl.appendChild(this.typeRequiredMessage());
			return;
		}
		var day = this.day(this.state.selectedDate);
		if (!day) { return; }
		var grid = el('div', 'vsps-slot-grid');
		day.slots.forEach(function (slot) {
			grid.appendChild(self.slotButton(day.date, slot));
		});
		this.contentEl.appendChild(grid);
	};

	/* ---------- layout: bar (horizontal strip) ---------- */

	Widget.prototype.renderBar = function () {
		var self = this;
		var day = this.day(this.state.selectedDate);
		var bar = el('div', 'vsps-bar');

		var label = el('div', 'vsps-bar-label');
		this.barLabel = label;
		this.barDate = day.date;
		this.fillBarLabel(label);
		bar.appendChild(label);

		var chips = el('div', 'vsps-bar-chips');
		day.slots.slice(0, 5).forEach(function (slot) {
			chips.appendChild(self.slotButton(day.date, slot, 'vsps-bar-chip'));
		});
		var viewAll = el('button', 'vsps-bar-viewall', I18N.viewAll);
		viewAll.type = 'button';
		viewAll.setAttribute('data-vsps-key', 'viewall');
		viewAll.addEventListener('click', function () { self.openFullModal(); });
		chips.appendChild(viewAll);
		bar.appendChild(chips);

		var cta = el('button', 'vsps-bar-cta', I18N.bookOnline);
		cta.type = 'button';
		cta.setAttribute('data-vsps-key', 'cta');
		cta.addEventListener('click', function () { self.openFullModal(); });
		bar.appendChild(cta);

		this.contentEl.appendChild(bar);
	};

	/* ---------- layout: calendar (month picker) ---------- */

	Widget.prototype.renderCalendar = function () {
		var self = this;
		var selected = dateFromIso(this.state.selectedDate);
		if (null === this.state.calMonth) {
			this.state.calMonth = { y: selected.getFullYear(), m: selected.getMonth() };
		}
		var y = this.state.calMonth.y;
		var m = this.state.calMonth.m;

		var wrap = el('div', 'vsps-cal');

		// Header: month name + prev/next (bounded by the fetched date range).
		var head = el('div', 'vsps-cal-head');
		head.appendChild(el('span', 'vsps-cal-month', MONTHS[m] + ' ' + y));
		var nav = el('span', 'vsps-cal-nav');
		var months = {};
		this.state.days.forEach(function (d) {
			var dd = dateFromIso(d.date);
			months[dd.getFullYear() + '-' + dd.getMonth()] = true;
		});
		var prev = el('button', 'vsps-cal-arrow', '‹');
		var next = el('button', 'vsps-cal-arrow', '›');
		prev.type = 'button';
		next.type = 'button';
		prev.setAttribute('data-vsps-key', 'cal-prev');
		next.setAttribute('data-vsps-key', 'cal-next');
		prev.disabled = !months[(m === 0 ? (y - 1) + '-11' : y + '-' + (m - 1))];
		next.disabled = !months[(m === 11 ? (y + 1) + '-0' : y + '-' + (m + 1))];
		prev.addEventListener('click', function () {
			self.state.calMonth = m === 0 ? { y: y - 1, m: 11 } : { y: y, m: m - 1 };
			self.renderLayout();
		});
		next.addEventListener('click', function () {
			self.state.calMonth = m === 11 ? { y: y + 1, m: 0 } : { y: y, m: m + 1 };
			self.renderLayout();
		});
		nav.appendChild(prev);
		nav.appendChild(next);
		head.appendChild(nav);
		wrap.appendChild(head);

		// Grid.
		var grid = el('div', 'vsps-cal-grid');
		DOW.forEach(function (d) { grid.appendChild(el('span', 'vsps-cal-dow', d)); });
		var firstDow = new Date(y, m, 1).getDay();
		for (var i = 0; i < firstDow; i++) { grid.appendChild(el('span', 'vsps-cal-pad', '')); }
		var daysInMonth = new Date(y, m + 1, 0).getDate();
		var byDate = {};
		this.state.days.forEach(function (d) { byDate[d.date] = d; });
		for (var n = 1; n <= daysInMonth; n++) {
			var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(n).padStart(2, '0');
			var entry = byDate[iso];
			var cell = el('button', 'vsps-cal-day', String(n));
			cell.type = 'button';
			cell.setAttribute('data-vsps-key', 'cal:' + iso);
			cell.setAttribute('aria-label', formatLongDate(iso));
			cell.setAttribute('aria-pressed', iso === this.state.selectedDate ? 'true' : 'false');
			// No type chosen yet: every upcoming day stays pickable.
			if (!entry || (!entry.slots.length && this.state.typeId)) {
				cell.disabled = true;
			} else {
				if (iso === this.state.selectedDate) { cell.classList.add('is-active'); }
				(function (isoCopy) {
					cell.addEventListener('click', function () {
						self.state.selectedDate = isoCopy;
						self.renderLayout();
					});
				})(iso);
			}
			grid.appendChild(cell);
		}
		wrap.appendChild(grid);

		if (!this.state.typeId) {
			wrap.appendChild(this.typeRequiredMessage());
			this.contentEl.appendChild(wrap);
			return;
		}

		wrap.appendChild(el('p', 'vsps-cal-caption', I18N.showingTimesFor + ' ' + formatLongDate(this.state.selectedDate)));
		var day = this.day(this.state.selectedDate);
		var chips = el('div', 'vsps-cal-slots');
		if (day) {
			day.slots.forEach(function (slot) {
				chips.appendChild(self.slotButton(day.date, slot, 'vsps-cal-chip'));
			});
		}
		wrap.appendChild(chips);
		this.contentEl.appendChild(wrap);
	};

	/* ---------- layout: float (compact card) ---------- */

	Widget.prototype.renderFloat = function () {
		var self = this;
		var card = el('div', 'vsps-float');
		card.appendChild(el('h4', 'vsps-float-title', this.typedLabel(I18N.firstAvailableType, I18N.firstAvailable)));

		var firsts = [];
		this.state.days.forEach(function (d) {
			d.slots.forEach(function (slot) {
				if (firsts.length < 3) { firsts.push({ date: d.date, slot: slot }); }
			});
		});

		var row = el('div', 'vsps-float-row');
		firsts.forEach(function (f) {
			var btn = el('button', 'vsps-float-slot', '');
			btn.type = 'button';
			btn.setAttribute('data-vsps-key', 'float:' + f.date + ':' + f.slot.time);
			btn.appendChild(el('span', 'vsps-float-time', formatTime(f.slot.time).toLowerCase()));
			btn.appendChild(el('span', 'vsps-float-date', formatShortDate(f.date)));
			btn.addEventListener('click', function () {
				self.track('slot_selected', {
					location_id: self.config.locationId,
					appointment_type_id: self.state.typeId,
					date: f.date,
					time: f.slot.time,
					layout: 'float'
				});
				if (self.config.mode === 'link' && self.config.linkUrl) {
					window.location.href = self.config.linkUrl;
					return;
				}
				self.pickSlot(f.date, f.slot);
			});
			row.appendChild(btn);
		});
		card.appendChild(row);

		var more = el('button', 'vsps-float-more', I18N.moreAppointments);
		more.type = 'button';
		more.setAttribute('data-vsps-key', 'float-more');
		more.addEventListener('click', function () { self.openFullModal(); });
		card.appendChild(more);

		this.contentEl.appendChild(card);
	};

	/* ---------- booking modal (new vs existing client) ---------- */

	Widget.prototype.openForm = function (date, slot) {
		var self = this;
		// Capture the brand color BEFORE closing whatever opened this form:
		// closing a lightbox picker (onBeforeForm) detaches this.root, so
		// getComputedStyle() can no longer resolve custom properties after
		// that (silently fell back to the default green).
		//
		// The focus-restore target needs more care than just "whatever's
		// focused right now": if this widget is itself disposable (embedded
		// in a lightbox that onBeforeForm is about to remove), the clicked
		// slot button is about to be destroyed along with its container, so
		// it can never be a valid restore target -- inherit the STABLE
		// opener that lightbox itself was given instead (buildFullPickerLightbox
		// set this._opener when it created this widget). Otherwise (an
		// on-page full/calendar widget; nothing here gets removed) the
		// clicked slot button survives and IS the right target. Persisted
		// back onto _opener either way so backToPicker() can read the same
		// value back later without re-capturing a since-destroyed node.
		var opener = (this.config._embedded && this._opener) ? this._opener : document.activeElement;
		this._opener = opener;
		var primary = '';
		try {
			primary = window.getComputedStyle(this.root).getPropertyValue('--vsps-primary');
		} catch (e) { /* non-blocking */ }
		if (this.onBeforeForm) { this.onBeforeForm(); }
		var type = this.currentType();
		var overlay = el('div', 'vsps-overlay');
		var modal = el('div', 'vsps-modal');
		overlay.appendChild(modal);
		if (primary) { overlay.style.setProperty('--vsps-primary', primary.trim()); }

		var restoreFocus;
		var bk;
		function onKeydown(e) { if (e.key === 'Escape' && OPEN_OVERLAYS[OPEN_OVERLAYS.length - 1] === overlay) { close(); } }
		function close() {
			// Every way out of the form (×, Back, Escape, Cancel, outside click).
			if (bk) {
				self.abandonForm(bk);
				forgetOpenForm(bk);
			}
			document.removeEventListener('keydown', onKeydown);
			if (restoreFocus) { restoreFocus(); }
			overlay.remove();
		}
		document.addEventListener('keydown', onKeydown);
		overlay.addEventListener('click', function (e) { if (e.target === overlay) { close(); } });

		var closeBtn = el('button', 'vsps-modal-close', '\u00d7');
		closeBtn.type = 'button';
		closeBtn.setAttribute('aria-label', I18N.close);
		closeBtn.addEventListener('click', function () { close(); });
		modal.appendChild(closeBtn);
		modal.appendChild(el('h4', 'vsps-modal-title', type.name));
		modal.appendChild(el('p', 'vsps-modal-sub', formatDateLabel(date) + ' ' + I18N.at + ' ' + formatTime(slot.time) +
			(slot.provider && slot.provider.name ? ' \u00b7 ' + slot.provider.name : '')));
		var step = el('div', 'vsps-step');
		modal.appendChild(step);

		bk = this._bk = { date: date, slot: slot, type: type, modal: modal, step: step, close: close, clientType: 'new', typeId: this.state.typeId };
		document.body.appendChild(overlay);
		restoreFocus = makeAccessibleModal(overlay, modal, opener);
		this.track('form_started', {
			location_id: this.config.locationId,
			appointment_type_id: this.state.typeId,
			date: date,
			time: slot.time,
			layout: this.layout
		});
		bk.started = true;
		OPEN_FORMS.push({ widget: this, bk: bk });
		this.renderChoiceStep();
	};

	Widget.prototype.renderChoiceStep = function () {
		var self = this;
		var step = this._bk.step;
		step.innerHTML = '';
		step.appendChild(el('p', 'vsps-step-q', I18N.haveVisited));
		var ret = el('button', 'vsps-btn-primary vsps-btn-block', I18N.returningClient);
		ret.type = 'button';
		ret.addEventListener('click', function () {
			self._bk.clientType = 'existing';
			self.renderEmailStep();
		});
		var fresh = el('button', 'vsps-btn-secondary vsps-btn-block', I18N.newClient);
		fresh.type = 'button';
		fresh.addEventListener('click', function () {
			self._bk.clientType = 'new';
			self.renderNewForm('');
		});
		step.appendChild(ret);
		step.appendChild(fresh);
		// First step: Back returns to the time picker instead of forcing the ×.
		step.appendChild(this.backLink(function () { self.backToPicker(); }));
		this.focusStep();
	};

	Widget.prototype.backLink = function (handler) {
		var a = el('button', 'vsps-back', I18N.back);
		a.type = 'button';
		a.addEventListener('click', handler);
		return a;
	};

	Widget.prototype.renderEmailStep = function () {
		var self = this;
		var step = this._bk.step;
		step.innerHTML = '';
		var form = el('form', 'vsps-form');
		form.innerHTML = requiredNote() + '<div class="vsps-row">' + fieldInput('lookup_email', I18N.emailAtClinic, 2, 'email', ' autocomplete="email"') + '</div>' +
			'<p class="vsps-error" role="alert" style="display:none;"></p>' +
			'<div class="vsps-actions"><button type="submit" class="vsps-btn-primary">' + escHtml(I18N.continueBtn) + '</button></div>';
		wireForm(form);
		step.appendChild(form);
		step.appendChild(this.backLink(function () { self.renderChoiceStep(); }));
		if (this._bk.email) { form.querySelector('[name="lookup_email"]').value = this._bk.email; }

		form.addEventListener('submit', function (e) {
			e.preventDefault();
			if (self._bk && self._bk.submitting) { return; } // a booking is already sending
			if (!validateForm(form)) { return; }
			var email = form.querySelector('[name="lookup_email"]').value.trim();
			var errorEl = form.querySelector('.vsps-error');
			var btn = form.querySelector('.vsps-btn-primary');
			errorEl.style.display = 'none';
			btn.disabled = true;
			btn.textContent = I18N.lookingUp;
			fetchJson(CFG.restUrl + '/lookup', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ location_id: self.config.locationId, email: email, vsps_hp: '' })
			}).then(function (data) {
				if (!data.found) {
					self._bk.clientType = 'new';
					self.renderNewForm(email, I18N.notFoundEmail);
					return;
				}
				self._bk.email = email;
				self._bk.pets = data.pets || [];
				if (data.pets && data.pets.length) {
					self.renderPetStep(data.pets);
				} else {
					self.renderNewPetForm();
				}
			}).catch(function (err) {
				btn.disabled = false;
				btn.textContent = I18N.continueBtn;
				if (showServerFieldErrors(form, err)) { return; }
				showFormError(errorEl, err.message || I18N.lookupFailed);
			});
		});
		form.querySelector('[name="lookup_email"]').focus();
	};

	Widget.prototype.renderPetStep = function (pets) {
		var self = this;
		var step = this._bk.step;
		this._bk.pets = pets;
		step.innerHTML = '';
		step.appendChild(el('p', 'vsps-step-q', I18N.whosVisit));
		var list = el('div', 'vsps-pet-list');
		pets.forEach(function (name) {
			var chip = el('button', 'vsps-pet-chip', '\ud83d\udc3e ' + name);
			chip.type = 'button';
			chip.addEventListener('click', function () { self.renderConfirmStep(name); });
			list.appendChild(chip);
		});
		var np = el('button', 'vsps-pet-chip vsps-pet-new', I18N.aNewPet);
		np.type = 'button';
		np.addEventListener('click', function () { self.renderNewPetForm(); });
		list.appendChild(np);
		step.appendChild(list);
		step.appendChild(this.backLink(function () { self.renderEmailStep(); }));
		this.focusStep();
	};

	/** Back target after the lookup: the pet chips when the account has pets, else the email step. */
	Widget.prototype.renderPetChoice = function () {
		if (this._bk.pets && this._bk.pets.length) {
			this.renderPetStep(this._bk.pets);
		} else {
			this.renderEmailStep();
		}
	};

	Widget.prototype.renderConfirmStep = function (petName) {
		var self = this;
		var step = this._bk.step;
		step.innerHTML = '';
		step.appendChild(el('p', 'vsps-step-q', I18N.bookingFor + ': \ud83d\udc3e ' + petName));
		var form = el('form', 'vsps-form');
		form.innerHTML = (this.fieldFlags().reason === 2 ? requiredNote() : '') + this.reasonHtml() +
			'<p class="vsps-error" role="alert" style="display:none;"></p>' +
			'<div class="vsps-actions"><button type="submit" class="vsps-btn-primary">' + escHtml(I18N.confirm) + '</button></div>';
		wireForm(form);
		step.appendChild(form);
		step.appendChild(this.backLink(function () { self.renderPetChoice(); }));
		this.focusStep();
		form.addEventListener('submit', function (e) {
			e.preventDefault();
			if (self._bk && self._bk.submitting) { return; } // a booking is already sending
			if (!validateForm(form)) { return; }
			self.submitBooking(form, {
				client_type: 'existing',
				pet_is_new: false,
				client: { given_name: '', family_name: '', email: self._bk.email, phone: '' },
				patient: { name: petName, species: '', breed: '', sex: '', age: '', neutered: '' },
				notes: (form.querySelector('[name="notes"]').value || '').trim()
			});
		});
	};

	/**
	 * Settings → Booking Form flags per field: 0 hidden, 1 optional, 2 required.
	 * Pages cached before the full field list existed only carry the old
	 * four pet toggles (petFields); those map to "optional".
	 */
	Widget.prototype.fieldFlags = function () {
		if (this.config.fields) { return this.config.fields; }
		var pf = this.config.petFields || {};
		return { breed: pf.breed ? 1 : 0, sex: pf.sex ? 1 : 0, age: pf.age ? 1 : 0, neutered: pf.neutered ? 1 : 0, reason: 1 };
	};

	/**
	 * Every form field gets a VISIBLE label (WCAG 1.3.1 / 3.3.2: a placeholder
	 * alone disappears while typing and isn't a reliable accessible name),
	 * wired to its control with for/id by wireForm(). The field's error text
	 * goes under the control, outside the label, so it never becomes part of
	 * the control's name. Required fields show a red asterisk (aria-hidden:
	 * screen readers get "required" from the attribute itself).
	 */
	function fieldWrap(text, flag, control, extraClass) {
		return '<div class="vsps-field' + (extraClass ? ' ' + extraClass : '') + '"><label class="vsps-field-label">' + escHtml(text) +
			(flag === 2 ? '<span class="vsps-req" aria-hidden="true"> *</span>' : '') + '</label>' + control + '</div>';
	}

	function fieldInput(name, text, flag, type, extra) {
		return fieldWrap(text, flag, '<input name="' + name + '" type="' + (type || 'text') + '"' + (flag === 2 ? ' required' : '') + (extra || '') + '>');
	}

	/** options: [{id, name}]; the first option is an empty "Select…" choice. */
	function fieldSelect(name, text, flag, options, noBlank, extra) {
		var html = '<select name="' + name + '"' + (flag === 2 ? ' required' : '') + (extra || '') + '>' +
			(noBlank ? '' : '<option value="">' + escHtml(I18N.selectOne) + '</option>');
		options.forEach(function (o) {
			html += '<option value="' + escAttr(o.id) + '">' + escHtml(o.name) + '</option>';
		});
		return fieldWrap(text, flag, html + '</select>');
	}

	function fieldDate(name, text, flag, extra, maxYears) {
		// The visitor's own calendar day (toISOString() would be the UTC day).
		var now = new Date();
		var md = '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
		var today = now.getFullYear() + md;
		// Oldest date the server accepts (VSPS_Fields::valid_past_date); one day
		// of slack so a timezone difference never refuses a date the server takes.
		var floor = new Date(now.getFullYear() - maxYears, now.getMonth(), now.getDate() + 1);
		var min = ('000' + floor.getFullYear()).slice(-4) + '-' + ('0' + (floor.getMonth() + 1)).slice(-2) + '-' + ('0' + floor.getDate()).slice(-2);
		return fieldInput(name, text, flag, 'date', ' min="' + min + '" max="' + today + '"' + (extra || ''));
	}

	/** Ten digits, with or without a leading US country code (1 / +1). */
	function isTenDigitPhone(value) {
		var digits = String(value || '').replace(/\D/g, '');
		if (11 === digits.length && '1' === digits.charAt(0)) { digits = digits.slice(1); }
		return 10 === digits.length;
	}

	/**
	 * Pet's age: whole years and whole months side by side ("3 years", "0 years
	 * 6 months"). Required means at least ONE of them (a 6-month-old kitten
	 * leaves years empty), so neither box is required on its own. The boxes
	 * sit in a group named by the visible "Pet's age" label; each box has its
	 * own name ("Age in years"); the visible hint, linked to the group and to
	 * both boxes, says what is needed, starting with "Required:" when it is.
	 */
	function ageField(flag) {
		var labelId = uid('agelabel');
		var hintId = uid('agehint');
		var req = flag === 2 ? ' data-vsps-age-required="1"' : '';
		function part(name, max, aria, unit) {
			return '<span class="vsps-age-part"><input name="' + name + '" type="number" min="0" max="' + max + '" step="1" inputmode="numeric"' +
				' data-vsps-int="1" aria-label="' + escAttr(aria) + '" aria-describedby="' + hintId + '"' + req + '>' +
				'<span class="vsps-age-unit" aria-hidden="true">' + escHtml(unit) + '</span></span>';
		}
		return '<div class="vsps-field"><label class="vsps-field-label" id="' + labelId + '">' + escHtml(I18N.petAge) +
			(flag === 2 ? '<span class="vsps-req" aria-hidden="true"> *</span>' : '') + '</label>' +
			'<span class="vsps-age" role="group" aria-labelledby="' + labelId + '" aria-describedby="' + hintId + '">' +
			part('age', 40, I18N.ageYears, I18N.ageYearsUnit) + part('age_months', 11, I18N.ageMonths, I18N.ageMonthsUnit) + '</span>' +
			'<span class="vsps-age-hint" id="' + hintId + '">' + escHtml(flag === 2 ? I18N.ageHintRequired : I18N.ageHint) + '</span></div>';
	}

	function fieldTextarea(name, text, flag) {
		return fieldWrap(text, flag, '<textarea name="' + name + '" rows="2"' + (flag === 2 ? ' required' : '') + '></textarea>');
	}

	/** Two fields per row; anything marked wide (dates, notes) takes a row of its own. */
	function fieldRows(items) {
		var html = '';
		var pair = [];
		function flush() {
			if (pair.length) { html += '<div class="vsps-row">' + pair.join('') + '</div>'; pair = []; }
		}
		items.forEach(function (item) {
			if (item.wide) {
				flush();
				html += '<div class="vsps-row">' + item.html + '</div>';
				return;
			}
			pair.push(item.html);
			if (pair.length === 2) { flush(); }
		});
		flush();
		return html;
	}

	/** "* Indicates a required field" legend at the top of any form that has a required field (WCAG 3.3.2). */
	function requiredNote() {
		return '<p class="vsps-req-note"><span class="vsps-req" aria-hidden="true">*</span> ' + escHtml(I18N.requiredNote) + '</p>';
	}

	/**
	 * Gives every control a unique id and its visible label a matching `for`,
	 * mirrors `required` as aria-required, and switches the browser's own
	 * validation bubbles off: validateForm() writes text errors instead.
	 * Ids carry a per-form number, so several widgets and re-rendered steps
	 * never collide.
	 */
	function wireForm(form) {
		var n = uid('f');
		form.setAttribute('novalidate', '');
		Array.prototype.forEach.call(form.querySelectorAll('.vsps-field'), function (field) {
			var label = field.querySelector('label.vsps-field-label');
			Array.prototype.forEach.call(field.querySelectorAll('input, select, textarea'), function (control, i) {
				control.id = n + '-' + (control.name || 'field');
				if (0 === i && label) { label.htmlFor = control.id; }
			});
			// A second control in the field (the weight unit) brings its own visible
			// label, named by data-vsps-for = the control's name.
			Array.prototype.forEach.call(field.querySelectorAll('label[data-vsps-for]'), function (sub) {
				var control = field.querySelector('[name="' + sub.getAttribute('data-vsps-for') + '"]');
				if (control) { sub.htmlFor = control.id; }
			});
		});
		Array.prototype.forEach.call(form.querySelectorAll('[required]'), function (control) {
			control.setAttribute('aria-required', 'true');
		});
		// After the first submit, an error goes away as soon as its field is
		// fixed (never added while the visitor is still typing).
		var recheck = function (e) {
			// The age boxes answer one question: typing months clears "enter the age" on years.
			var group = e.target.closest && e.target.closest('.vsps-age');
			var controls = group ? group.querySelectorAll('input') : [e.target];
			Array.prototype.forEach.call(controls, function (control) {
				if (!form.hasAttribute('data-vsps-tried') || 'true' !== control.getAttribute('aria-invalid')) { return; }
				if (!controlError(control)) { clearFieldError(control); }
			});
		};
		form.addEventListener('input', recheck);
		form.addEventListener('change', recheck);
		// Whole numbers only (age): number inputs would otherwise take "2.5", "1e2", "-1".
		form.addEventListener('keydown', function (e) {
			if (e.ctrlKey || e.metaKey || e.altKey) { return; } // zoom (Ctrl +/-) and other shortcuts
			if (e.target.hasAttribute && e.target.hasAttribute('data-vsps-int') && /^[.,eE+\-]$/.test(e.key || '')) {
				e.preventDefault();
			}
		});
	}

	/* ---------- field errors (WCAG 3.3.1 / 3.3.3 / 1.4.1) ---------- */

	function fill(template, map) {
		return template.replace(/\{(\w+)\}/g, function (m, k) { return k in map ? map[k] : m; });
	}

	/** The control's visible label text without the asterisk, lower-cased mid-sentence ("first name", "ZIP code"). */
	function labelText(control) {
		var label = control.id ? document.querySelector('label[for="' + control.id + '"]') : null;
		var own = control.getAttribute('aria-label');
		var text = own || (label ? label.textContent.replace('*', '').trim() : control.name);
		return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
	}

	/**
	 * What is wrong with one control, as an actionable sentence, or '' when it
	 * is fine. The rules come from the control's own attributes (required,
	 * type, pattern, min/max), the same ones the browser used to check.
	 */
	function controlError(control) {
		if (control.disabled || 'hidden' === control.type || 'vsps_hp' === control.name) { return ''; }
		var value = String(control.value || '').trim();
		var label = labelText(control);
		var bad = !!(control.validity && control.validity.badInput);
		if ('age' === control.name && control.hasAttribute('data-vsps-age-required') && !value && !bad) {
			var group = control.closest('.vsps-age');
			var months = group ? group.querySelector('[name="age_months"]') : null;
			var monthsBad = !!(months && months.validity && months.validity.badInput);
			if (!months || (!String(months.value || '').trim() && !monthsBad)) { return I18N.errAge; }
		}
		if (control.hasAttribute('data-vsps-int') && (bad || (value && !/^\d+$/.test(value)))) {
			return fill(I18N.errWhole, { label: label });
		}
		if ('age' === control.name && /^0+$/.test(value)) {
			// "0 years" alone would be stored as a newborn: a pet under a year needs its months.
			var sib = control.closest('.vsps-age');
			var mo = sib ? sib.querySelector('[name="age_months"]') : null;
			if (mo && !String(mo.value || '').trim() && !(mo.validity && mo.validity.badInput)) { return I18N.errAgeMonths; }
		}
		if (!value && !bad) {
			if (!control.required) { return ''; }
			if ('SELECT' === control.tagName) { return 'sex' === control.name ? I18N.errSex : fill(I18N.errChoose, { label: label }); }
			if ('email' === control.type) { return I18N.errEmailRequired; }
			if ('phone_last4' === control.name) { return I18N.errLast4; }
			return fill(I18N.errRequired, { label: label });
		}
		if ('email' === control.type && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { return I18N.errEmail; }
		// Only a required phone must be dialable; an optional one ("Emergency
		// phone") may hold an extension or "N/A" without blocking the booking.
		if ('tel' === control.type && control.required && !isTenDigitPhone(value)) { return I18N.errPhone; }
		if ('number' === control.type) {
			var num = Number(value);
			var min = control.getAttribute('min');
			var max = control.getAttribute('max');
			if (bad || isNaN(num) || (min !== null && num < Number(min)) || (max !== null && num > Number(max))) {
				return fill(I18N.errNumber, { min: min === null ? '0' : min, max: max === null ? '' : max, label: label });
			}
		}
		if ('date' === control.type) {
			// The pet's birth date has one message for every unusable date
			// (incomplete, in the future, or 01/01/0001; QC 2026-11-24).
			var isPetBirth = 'birth_date' === control.name;
			if (bad) { return isPetBirth ? I18N.errBirthDate : fill(I18N.errDate, { label: label }); }
			if (control.getAttribute('max') && value > control.getAttribute('max')) { return isPetBirth ? I18N.errBirthDate : fill(I18N.errDateFuture, { label: label }); }
			// The server refuses older dates; say so here instead of "please fill in".
			if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || (control.getAttribute('min') && value < control.getAttribute('min'))) {
				return isPetBirth ? I18N.errBirthDate : fill(I18N.errDateRange, { label: label });
			}
		}
		var pattern = control.getAttribute('pattern');
		if (pattern && !new RegExp('^(?:' + pattern + ')$').test(value)) {
			return 'phone_last4' === control.name ? I18N.errLast4 : fill(I18N.errFormat, { label: label });
		}
		return '';
	}

	/**
	 * Shows `message` under the control: text that starts with "Error:", an
	 * icon (not color alone), aria-invalid on the control and the error's id
	 * in its aria-describedby, so screen readers read it with the field.
	 */
	function showFieldError(control, message) {
		var errId = control.id + '-error';
		var err = document.getElementById(errId);
		if (!err) {
			err = el('p', 'vsps-field-error');
			err.id = errId;
			var field = control.closest('.vsps-field');
			(field || control.parentNode).appendChild(err);
		}
		err.innerHTML = '<span class="vsps-err-icon" aria-hidden="true">\u26a0</span> ';
		err.appendChild(document.createTextNode(I18N.errorPrefix + ' ' + message));
		control.setAttribute('aria-invalid', 'true');
		// "Enter the age" is about both age boxes: the months box reads it too.
		var targets = message === I18N.errAge && control.closest('.vsps-age')
			? Array.prototype.slice.call(control.closest('.vsps-age').querySelectorAll('input'))
			: [control];
		targets.forEach(function (node) { addDescribedBy(node, errId); });
	}

	function addDescribedBy(node, id) {
		var ids = (node.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
		if (ids.indexOf(id) === -1) { ids.push(id); }
		node.setAttribute('aria-describedby', ids.join(' '));
	}

	function removeDescribedBy(node, id) {
		var ids = (node.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (x) { return x && x !== id; });
		if (ids.length) { node.setAttribute('aria-describedby', ids.join(' ')); } else { node.removeAttribute('aria-describedby'); }
	}

	function clearFieldError(control) {
		var errId = control.id + '-error';
		var err = document.getElementById(errId);
		if (err) { err.parentNode.removeChild(err); }
		control.removeAttribute('aria-invalid');
		var group = control.closest('.vsps-age');
		var targets = group ? Array.prototype.slice.call(group.querySelectorAll('input')) : [control];
		targets.forEach(function (node) { removeDescribedBy(node, errId); });
	}

	/**
	 * The form's controls for the server's field keys (registry keys such as
	 * "address", "reason", "email"). When a key covers several inputs (address)
	 * only the ones still wrong are returned.
	 */
	function controlsForKeys(form, keys) {
		var out = [];
		(keys || []).forEach(function (key) {
			var matches = Array.prototype.filter.call(form.querySelectorAll('input[name], select[name], textarea[name]'), function (c) {
				return c.name === key || FIELD_KEY_BY_INPUT[c.name] === key;
			});
			var wrong = matches.filter(function (c) { return !!controlError(c) || (c.required && !String(c.value || '').trim()); });
			(wrong.length ? wrong : matches.slice(0, 1)).forEach(function (c) {
				if (out.indexOf(c) === -1) { out.push(c); }
			});
		});
		return out;
	}

	/**
	 * A server error that names fields goes to those fields; a single field
	 * gets the server's own sentence (e.g. the phone-on-file check). Returns
	 * false when the error names no field on this form.
	 */
	function showServerFieldErrors(form, err) {
		var controls = controlsForKeys(form, err.data && err.data.fields);
		if (!controls.length) { return false; }
		form.setAttribute('data-vsps-tried', '1');
		controls.forEach(function (control) {
			var own = controlError(control) || fill(I18N.errRequired, { label: labelText(control) });
			showFieldError(control, 1 === controls.length && 'vsps_required' !== err.code && err.message ? err.message : own);
		});
		controls[0].focus();
		return true;
	}

	/** The form-level error box (errors not tied to a field): icon + "Error:" text. */
	function showFormError(errorEl, message) {
		errorEl.innerHTML = '<span class="vsps-err-icon" aria-hidden="true">\u26a0</span> ';
		errorEl.appendChild(document.createTextNode(I18N.errorPrefix + ' ' + message));
		errorEl.style.display = 'block';
	}

	/** Checks every control; marks the bad ones and focuses the first. True when the form can be sent. */
	function validateForm(form) {
		form.setAttribute('data-vsps-tried', '1');
		// A previous attempt's form-level error no longer applies.
		var formError = form.querySelector('.vsps-error');
		if (formError) { formError.style.display = 'none'; }
		var first = null;
		Array.prototype.forEach.call(form.querySelectorAll('input, select, textarea'), function (control) {
			var message = controlError(control);
			if (message) {
				showFieldError(control, message);
				first = first || control;
			} else if ('true' === control.getAttribute('aria-invalid')) {
				clearFieldError(control);
			}
		});
		if (first) { first.focus(); }
		return !first;
	}

	var YES_NO = function () { return [{ id: 'yes', name: I18N.yes }, { id: 'no', name: I18N.no }]; };

	/** New-client owner core fields (always required). */
	function ownerCoreHtml() {
		return fieldRows([
			{ html: fieldInput('given_name', I18N.firstName, 2, 'text', ' autocomplete="given-name"') },
			{ html: fieldInput('family_name', I18N.lastName, 2, 'text', ' autocomplete="family-name"') },
			{ html: fieldInput('email', I18N.email, 2, 'email', ' autocomplete="email"') },
			{ html: fieldInput('phone', I18N.phone, 2, 'tel', ' autocomplete="tel"') }
		]);
	}

	/** New-client owner fields beyond name / email / phone. */
	Widget.prototype.ownerExtrasHtml = function () {
		var f = this.fieldFlags();
		var choices = CFG.choices || {};
		var items = [];
		if (f.address) {
			items.push({ wide: true, html: fieldInput('address_line1', I18N.address1, f.address, 'text', ' autocomplete="address-line1"') });
			items.push({ html: fieldInput('address_line2', I18N.address2, 1, 'text', ' autocomplete="address-line2"') });
			items.push({ html: fieldInput('address_city', I18N.city, f.address, 'text', ' autocomplete="address-level2"') });
			items.push({ html: fieldInput('address_state', I18N.state, f.address, 'text', ' autocomplete="address-level1"') });
			items.push({ html: fieldInput('address_postal', I18N.zip, f.address, 'text', ' autocomplete="postal-code" inputmode="numeric"') });
		}
		if (f.phone_alt) { items.push({ html: fieldInput('phone_alt', I18N.phoneAlt, f.phone_alt, 'tel', ' autocomplete="tel"') }); }
		if (f.email_secondary) { items.push({ html: fieldInput('email_secondary', I18N.emailSecondary, f.email_secondary, 'email', ' autocomplete="email"') }); }
		if (f.referral && choices.referral && choices.referral.length) {
			items.push({ wide: true, html: fieldSelect('referral_id', I18N.referral, f.referral, choices.referral) });
		}
		if (f.title) {
			items.push({ html: fieldSelect('title', I18N.title, f.title, (choices.titles || []).map(function (t) { return { id: t, name: t }; }), false, ' autocomplete="honorific-prefix"') });
		}
		if (f.pronouns) { items.push({ html: fieldSelect('pronouns', I18N.pronouns, f.pronouns, choices.pronouns || []) }); }
		if (f.business_name) { items.push({ html: fieldInput('business_name', I18N.businessName, f.business_name, 'text', ' autocomplete="organization"') }); }
		if (f.owner_dob) { items.push({ html: fieldDate('owner_dob', I18N.ownerDob, f.owner_dob, ' autocomplete="bday"', 120) }); }
		if (f.client_notes) { items.push({ wide: true, html: fieldTextarea('client_notes', I18N.clientNotes, f.client_notes) }); }
		return fieldRows(items);
	};

	/**
	 * "Pet type": the clinic's own species list from its PIMS when the site
	 * sends one (nothing preselected, so no pet is booked as the first entry
	 * by accident), otherwise Dog / Cat / Other. Canine and Feline are shown
	 * as Dog and Cat; the value sent is always the PIMS's own name.
	 */
	function speciesField() {
		var list = (CFG.choices || {}).species;
		if (!list || !list.length) {
			return fieldSelect('species', I18N.species, 2, [{ id: 'Canine', name: I18N.dog }, { id: 'Feline', name: I18N.cat }, { id: 'Other', name: I18N.other }], true);
		}
		var friendly = { canine: I18N.dog, feline: I18N.cat };
		return fieldSelect('species', I18N.species, 2, list.map(function (name) {
			return { id: name, name: friendly[String(name).toLowerCase()] || name };
		}));
	}

	/** Pet name + species (always) and the optional pet questions. */
	Widget.prototype.petFieldsHtml = function () {
		var f = this.fieldFlags();
		var items = [
			{ html: fieldInput('pet_name', I18N.petName, 2) },
			{ html: speciesField() }
		];
		if (f.breed) { items.push({ html: fieldInput('breed', I18N.breed, f.breed) }); }
		if (f.mixed) { items.push({ html: fieldSelect('mixed', I18N.mixed, f.mixed, YES_NO()) }); }
		if (f.sex) { items.push({ html: fieldSelect('sex', I18N.sexLabel, f.sex, [{ id: 'MALE', name: I18N.male }, { id: 'FEMALE', name: I18N.female }]) }); }
		if (f.neutered) { items.push({ html: fieldSelect('neutered', I18N.neuteredQ, f.neutered, YES_NO()) }); }
		if (f.age) { items.push({ html: ageField(f.age) }); }
		if (f.weight) {
			items.push({ html: fieldWrap(I18N.weight, f.weight, '<span class="vsps-weight"><input name="weight" type="number" min="0.1" max="2000" step="0.1"' +
				(f.weight === 2 ? ' required' : '') + '><span class="vsps-weight-unit"><label class="vsps-sub-label" data-vsps-for="weight_unit">' + escHtml(I18N.weightUnit) +
				'</label><select name="weight_unit"><option value="LB">lb</option><option value="KG">kg</option></select></span></span>') });
		}
		if (f.color) { items.push({ html: fieldInput('color', I18N.color, f.color) }); }
		if (f.microchip) { items.push({ html: fieldInput('microchip', I18N.microchip, f.microchip, 'text', ' inputmode="numeric"') }); }
		if (f.birth_date) { items.push({ html: fieldDate('birth_date', I18N.birthDate, f.birth_date, '', 40) }); }
		if (f.pet_notes) { items.push({ wide: true, html: fieldTextarea('pet_notes', I18N.petNotes, f.pet_notes) }); }
		return fieldRows(items);
	};

	/** Reason for visit: always shown and always required (QC 2026-11-24). */
	Widget.prototype.reasonHtml = function () {
		return '<div class="vsps-row">' + fieldTextarea('notes', I18N.reason, 2) + '</div>';
	};

	/** Focus the first control of the current booking step (WCAG 2.4.3: where the visitor starts, never ×). */
	Widget.prototype.focusStep = function () {
		var step = this._bk && this._bk.step;
		if (!step) { return; }
		var first = Array.prototype.filter.call(
			step.querySelectorAll('input, select, textarea, button'),
			function (n) { return !n.disabled && '-1' !== n.getAttribute('tabindex') && 'hidden' !== n.type && (n.offsetWidth || n.offsetHeight); }
		)[0];
		if (first) { first.focus(); }
	};

	function formValue(fd, name) {
		var v = fd.get(name);
		return v === null ? '' : String(v).trim();
	}

	/** Pet payload from the form (fields that aren't on it come back empty). */
	function collectPet(fd) {
		return {
			name: formValue(fd, 'pet_name'), species: formValue(fd, 'species'),
			breed: formValue(fd, 'breed'), sex: formValue(fd, 'sex'), age: formValue(fd, 'age'), age_months: formValue(fd, 'age_months'),
			neutered: formValue(fd, 'neutered'),
			mixed: formValue(fd, 'mixed'), birth_date: formValue(fd, 'birth_date'), weight: formValue(fd, 'weight'),
			weight_unit: formValue(fd, 'weight_unit'), color: formValue(fd, 'color'), microchip: formValue(fd, 'microchip'),
			notes: formValue(fd, 'pet_notes')
		};
	}

	/** New-client owner payload. */
	function collectOwner(fd) {
		return {
			given_name: formValue(fd, 'given_name'), family_name: formValue(fd, 'family_name'),
			email: formValue(fd, 'email'), phone: formValue(fd, 'phone'),
			address: {
				line1: formValue(fd, 'address_line1'), line2: formValue(fd, 'address_line2'), city: formValue(fd, 'address_city'),
				state: formValue(fd, 'address_state'), postal: formValue(fd, 'address_postal')
			},
			phone_alt: formValue(fd, 'phone_alt'), email_secondary: formValue(fd, 'email_secondary'),
			referral_id: formValue(fd, 'referral_id'), title: formValue(fd, 'title'), pronouns: formValue(fd, 'pronouns'),
			owner_dob: formValue(fd, 'owner_dob'), business_name: formValue(fd, 'business_name'), notes: formValue(fd, 'client_notes')
		};
	}

	/**
	 * Existing client adding a pet: pet fields + last-4-of-phone ownership
	 * verification (checked server-side against the number Vetspire has on
	 * file). No owner data is ever shown or prefilled.
	 */
	Widget.prototype.renderNewPetForm = function () {
		var self = this;
		var step = this._bk.step;
		step.innerHTML = '';
		step.appendChild(el('p', 'vsps-step-q', I18N.addingPetTo + ' ' + this._bk.email));
		var form = el('form', 'vsps-form');
		form.innerHTML = requiredNote() + this.petFieldsHtml() +
			'<div class="vsps-row">' + fieldInput('phone_last4', I18N.last4Label, 2, 'text', ' inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off"') + '</div>' +
			this.reasonHtml() +
			'<p class="vsps-error" role="alert" style="display:none;"></p>' +
			'<div class="vsps-actions"><button type="submit" class="vsps-btn-primary">' + escHtml(I18N.confirm) + '</button></div>';
		wireForm(form);
		step.appendChild(form);
		var fallback = el('button', 'vsps-back', I18N.cantVerify);
		fallback.type = 'button';
		fallback.addEventListener('click', function () {
			self._bk.clientType = 'new';
			self.renderNewForm(self._bk.email, '');
		});
		// "Can't verify? …" is this window's only way out besides × (Nicole's QC:
		// no "< Back" here, it sat on the same line and read as one link).
		step.appendChild(fallback);
		form.addEventListener('submit', function (e) {
			e.preventDefault();
			if (self._bk && self._bk.submitting) { return; } // a booking is already sending
			if (!validateForm(form)) { return; }
			var fd = new FormData(form);
			self.submitBooking(form, {
				client_type: 'existing',
				pet_is_new: true,
				phone_last4: formValue(fd, 'phone_last4'),
				client: { given_name: '', family_name: '', email: self._bk.email, phone: '' },
				patient: collectPet(fd),
				notes: formValue(fd, 'notes')
			});
		});
		form.querySelector('[name="pet_name"]').focus();
	};

	Widget.prototype.renderNewForm = function (prefillEmail, notice) {
		var self = this;
		var step = this._bk.step;
		step.innerHTML = '';
		if (notice) {
			step.appendChild(el('p', 'vsps-message', notice));
		}
		var form = el('form', 'vsps-form');
		form.innerHTML = requiredNote() + ownerCoreHtml() +
			this.ownerExtrasHtml() +
			this.petFieldsHtml() +
			this.reasonHtml() +
			'<input type="text" name="vsps_hp" tabindex="-1" autocomplete="nope-937" aria-hidden="true" style="position:absolute;left:-9999px;">' +
			'<p class="vsps-error" role="alert" style="display:none;"></p>' +
			'<div class="vsps-actions">' +
			'<button type="button" class="vsps-btn-secondary">__CANCEL__</button>' +
			'<button type="submit" class="vsps-btn-primary">__CONFIRM__</button></div>';
		form.innerHTML = form.innerHTML
			.replace('__CANCEL__', escHtml(I18N.cancel)).replace('__CONFIRM__', escHtml(I18N.confirm));
		wireForm(form);
		step.appendChild(form);
		step.appendChild(this.backLink(function () { self.renderChoiceStep(); }));
		if (prefillEmail) { form.querySelector('[name="email"]').value = prefillEmail; }
		form.querySelector('.vsps-btn-secondary').addEventListener('click', this._bk.close);
		form.addEventListener('submit', function (e) {
			e.preventDefault();
			if (self._bk && self._bk.submitting) { return; } // a booking is already sending
			if (!validateForm(form)) { return; }
			var fd = new FormData(form);
			self.submitBooking(form, {
				client_type: 'new',
				pet_is_new: true,
				vsps_hp: fd.get('vsps_hp') || '',
				client: collectOwner(fd),
				patient: collectPet(fd),
				notes: formValue(fd, 'notes')
			});
		});
		form.querySelector('[name="given_name"]').focus();
	};

	Widget.prototype.submitBooking = function (form, payload) {
		var self = this;
		var bk = this._bk;
		var errorEl = form.querySelector('.vsps-error');
		var submitBtn = form.querySelector('.vsps-btn-primary');
		if (bk.submitting) { return; } // a second click or Enter while sending
		errorEl.style.display = 'none';
		setFormBusy(form, submitBtn, true);
		// One submission at a time: freeze back-navigation and tag the request
		// so a stale response can never overwrite a newer screen.
		var reqToken = (bk.reqToken = (bk.reqToken || 0) + 1);
		bk.step.querySelectorAll('.vsps-back').forEach(function (b) { b.disabled = true; b.style.opacity = '0.4'; });

		payload.location_id = this.config.locationId;
		payload.appointment_type_id = String(this.state.typeId);
		payload.date = bk.date;
		payload.time = bk.slot.time;
		payload.provider_id = bk.slot.providerId || '';
		payload.schedule_id = bk.slot.scheduleId || '';
		// Source of the booking for the admin log (the lightbox reports the layout
		// of the on-page widget that opened it).
		payload.layout = (this.host || this).layout;
		payload.variant = this.config.variant || '';
		payload.page_url = (window.location.origin + window.location.pathname).slice(0, 255);
		payload.device = deviceType();
		if (!('vsps_hp' in payload)) { payload.vsps_hp = ''; }

		this.track('booking_submitted', {
			location_id: this.config.locationId,
			appointment_type_id: this.state.typeId,
			date: bk.date,
			time: bk.slot.time,
			client_type: payload.client_type
		});

		bk.submitting = true;
		fetchJson(CFG.restUrl + '/book', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		}).then(function (data) {
			if (reqToken !== bk.reqToken) { return; }
			bk.submitting = false;
			// Booked (or an already-booked retry confirmed): this form is not abandoned.
			bk.completed = true;
			forgetOpenForm(bk);
			// already_booked: a retry of a booking that went through earlier. Show
			// the confirmation, but it was already counted the first time.
			if (!data.already_booked) {
				self.track('booking_completed', {
					location_id: self.config.locationId,
					appointment_type_id: self.state.typeId,
					appointment_id: data.appointment_id,
					date: bk.date,
					time: bk.slot.time,
					client_type: payload.client_type,
					after_hours: data.after_hours,
					booked_at: data.booked_at
				});
			}
			bk.modal.innerHTML = '';
			var done = el('div', 'vsps-booked');
			done.setAttribute('role', 'status');
			bk.modal.appendChild(done);
			// Request-based platforms (Nectar): the clinic still has to confirm it.
			var isRequest = !!data.request;
			done.appendChild(el('h4', 'vsps-modal-title', isRequest ? I18N.requested : I18N.booked));
			done.appendChild(el('p', 'vsps-modal-sub', bk.type.name + ' \u2014 ' + formatDateLabel(bk.date) + ' ' + I18N.at + ' ' + formatTime(bk.slot.time)));
			done.appendChild(el('p', 'vsps-message', isRequest ? I18N.requestedNote : I18N.confirmationTo));
			nameDialog(bk.modal); // the old title went with the form
			var closeBtn = el('button', 'vsps-btn-primary', I18N.close);
			closeBtn.type = 'button';
			closeBtn.addEventListener('click', bk.close);
			bk.modal.appendChild(closeBtn);
			closeBtn.focus();
			self.loadAvailability();
		}).catch(function (err) {
			if (reqToken !== bk.reqToken) { return; }
			bk.submitting = false;
			self.track('booking_failed', {
				location_id: self.config.locationId,
				status: err.status || 0,
				client_type: payload.client_type
			});
			// The slot is gone: the visitor's next move is always "Choose Another
			// Time" — show that instead of the raw "no longer available" wording,
			// both on this form and on the notice atop the picker it reopens into.
			var slotGone = 'vsps_slot' === err.code;
			var message  = slotGone ? I18N.slotGoneMessage : ( err.message || I18N.bookingFailed );
			bk.step.querySelectorAll('.vsps-back').forEach(function (b) { b.disabled = false; b.style.opacity = ''; });
			setFormBusy(form, submitBtn, false);
			// A field the server rejected (e.g. the phone-on-file check) is shown at that field.
			if (!slotGone && showServerFieldErrors(form, err)) {
				return;
			}
			showFormError(errorEl, message);
			errorEl.removeAttribute('role');
			errorEl.setAttribute('tabindex', '-1');
			errorEl.focus();
			if (slotGone) {
				// Retrying the same time can never succeed, so the primary action
				// becomes "Choose Another Time" (re-opens the picker on the same day).
				submitBtn.type = 'button';
				submitBtn.disabled = false;
				submitBtn.textContent = I18N.chooseAnother;
				submitBtn.addEventListener('click', function (e) {
					e.preventDefault();
					self.backToPicker(message);
				});
				return;
			}
			submitBtn.disabled = false;
			submitBtn.textContent = I18N.confirm;
		});
	};

	/* ---------- boot ---------- */

	function boot() {
		// The session's channel comes from its FIRST page with this script (the
		// landing page may have no widget): one sessionStorage read, no request.
		if (hubEventsOn()) { sessionChannel(); }
		var widgets = document.querySelectorAll('.vsps-widget[data-vsps-config]');
		Array.prototype.forEach.call(widgets, function (root) {
			if (root.getAttribute('data-vsps-noinit')) { return; }
			new Widget(root);
		});
		scanForBookLinks();
		maybeOpenFromHash();
	}

	// Exposed for the admin preview (re-init after layout/location change).
	window.vspsInitWidget = function (root) { return new Widget(root); };

	/**
	 * External "Book Online" trigger: any link on the page whose URL ends in
	 * #vsps-book opens the widget's full picker instead of navigating away —
	 * install it on an existing button by pointing its link at "#vsps-book"
	 * (or "<page URL>#vsps-book"); no plugin config or per-site code needed,
	 * so the same convention works on every clinic site. Also honours a
	 * direct visit to a URL ending in #vsps-book (e.g. from an ad or email)
	 * by opening the picker on arrival.
	 */
	var BOOK_HASH_RE = /#vsps-book(?:[?&][^#]*)?$/i;

	function isBookHashHref(href) {
		return !!href && BOOK_HASH_RE.test(href);
	}

	/**
	 * A #vsps-book link is markup the SITE owns (a theme button, a menu item),
	 * not ours — on some host pages another fixed-position element (a cookie
	 * banner, a chat widget, a sticky bar) ends up layered on top of it,
	 * especially on narrow/mobile viewports, so a tap never reaches the link
	 * at all and nothing we listen for ever fires. Since the site owner
	 * pointed this specific link at us on purpose, keep it clickable
	 * regardless of what else is on the page: give it a stacking context
	 * (position must be non-static for z-index to apply) and a z-index far
	 * above anything a theme or plugin normally uses. This only affects
	 * hit-testing/stacking order, not layout, so it doesn't move the link.
	 * The value only needs to clear realistic theme/plugin chrome (cookie
	 * banners, chat widgets, sticky bars top out well under six digits) —
	 * deliberately NOT the highest possible z-index, so a page's own
	 * legitimate full-screen gate (an age check, a hard consent wall) still
	 * wins and isn't accidentally bypassable through this trigger. The
	 * plugin's own modal overlay (.vsps-overlay, scheduler.css) is set even
	 * higher so it always paints above this boosted link once it opens.
	 *
	 * Raising the LINK's own z-index only wins the fight against a sibling
	 * overlay if nothing between the link and <body> boxes it into a lower-
	 * ranked stacking context of its own — and that's common in practice:
	 * Elementor's flex "Container" layout gives every wrapping container
	 * `position:relative; z-index:0` (confirmed live on iowacolony.easyvet.com,
	 * where the button sits a few of those containers deep), which caps
	 * whatever z-index the link claims internally to that container's own
	 * z-index of 0 as far as anything OUTSIDE the container is concerned — a
	 * cookie banner at z-index 99999 still wins over the whole subtree. So
	 * boost every ancestor up to <body> that already establishes a stacking
	 * context (a non-static position with an explicit z-index, or a property
	 * that creates one implicitly) too, letting the escalation reach all the
	 * way out instead of being trapped one level up.
	 */
	function establishesStackingContext(node, cs) {
		// position:fixed/sticky always creates one, independent of z-index.
		if (cs.position === 'fixed' || cs.position === 'sticky') { return true; }
		if (cs.zIndex !== 'auto') {
			if (cs.position !== 'static') { return true; }
			// A flex/grid ITEM's z-index applies (and creates a context) even
			// while it stays position:static — no position change needed there.
			var parent = node.parentElement;
			if (parent && /flex|grid/.test(window.getComputedStyle(parent).display)) { return true; }
		}
		if (cs.isolation === 'isolate') { return true; }
		if (cs.contain && /layout|paint|strict|content/.test(cs.contain)) { return true; }
		if (cs.backdropFilter && cs.backdropFilter !== 'none') { return true; }
		// Deliberately NOT treating opacity<1 / transform / mix-blend-mode /
		// will-change as triggers here: those are exactly the properties CSS
		// entrance and scroll animations toggle transiently, and __vspsBoosted
		// below makes any match permanent — missing a rare animation-only
		// stacking context is a smaller risk than permanently pinning an
		// unrelated container's position/z-index mid-fade.
		return false;
	}

	function ensureBookLinkOnTop(a) {
		if (a.__vspsBoosted) { return; }
		a.__vspsBoosted = true;
		if (window.getComputedStyle(a).position === 'static') {
			a.style.position = 'relative';
		}
		a.style.zIndex = '999999';

		// Ancestor containers get the same treatment when THEY already box
		// their own children into a lower-ranked stacking context (see the
		// comment above) — this can, rarely, also change how such a
		// container stacks against its own unrelated siblings elsewhere on
		// the page, or make a previously-static one a new containing block
		// for its own absolutely-positioned descendants; an acceptable
		// trade-off for keeping this specific, site-owner-opted-in trigger
		// reliably clickable.
		var node = a.parentElement;
		while (node && node !== document.body && node !== document.documentElement) {
			if (!node.__vspsBoosted) {
				var cs = window.getComputedStyle(node);
				if (establishesStackingContext(node, cs)) {
					node.__vspsBoosted = true;
					if (cs.position === 'static') { node.style.position = 'relative'; }
					node.style.zIndex = '999999';
				}
			}
			node = node.parentElement;
		}
	}

	function scanForBookLinks() {
		var links = document.querySelectorAll('a[href]');
		for (var i = 0; i < links.length; i++) {
			if (isBookHashHref(links[i].getAttribute('href'))) { ensureBookLinkOnTop(links[i]); }
		}
	}

	// Menus built or duplicated by the theme's own JS (a mobile off-canvas
	// drawer, for example) can add a matching link after our initial scan —
	// watch for that and boost it too, debounced so a busy page's routine DOM
	// churn doesn't trigger a full rescan on every mutation.
	var scanPending = null;
	function scheduleScanForBookLinks() {
		if (scanPending) { return; }
		scanPending = window.setTimeout(function () { scanPending = null; scanForBookLinks(); }, 150);
	}
	if (window.MutationObserver) {
		new MutationObserver(scheduleScanForBookLinks).observe(document.documentElement, { childList: true, subtree: true });
	}

	/**
	 * Which on-page (non-lightbox) widget an external #vsps-book link should open:
	 * the one marked data-vsps-primary="1" (shortcode attribute primary="1") when a
	 * page has one, otherwise the first widget in the page's HTML.
	 */
	function primaryWidget() {
		var onPage = [];
		for (var i = 0; i < WIDGETS.length; i++) {
			if (!WIDGETS[i].config._embedded) { onPage.push(WIDGETS[i]); }
		}
		for (var j = 0; j < onPage.length; j++) {
			if (onPage[j].root.getAttribute('data-vsps-primary')) { return onPage[j]; }
		}
		return onPage.length ? onPage[0] : null;
	}

	/**
	 * Opens the full picker from scratch, with no existing widget/shortcode
	 * anywhere on the current page to borrow one from -- e.g. a "Book Online"
	 * nav link that shows on every page of the site while the shortcode
	 * itself only lives on the homepage. Built on the same shared
	 * buildFullPickerLightbox() as Widget.prototype.openFullModal, just
	 * sourced from a raw config object (CFG.defaultWidget, localized from
	 * the site's Settings) instead of an existing this/this.root.
	 */
	function openStandaloneBookingModal(rawConfig, initialDate, notice, openerOverride, typeId) {
		var host = {
			openFullModal: function (date, n, opener, tid) {
				// "Back" from the booking form re-opens this same standalone
				// picker (there's no real on-page widget to hand it back to).
				openStandaloneBookingModal(rawConfig, date, n, opener, tid);
			}
		};
		buildFullPickerLightbox(
			rawConfig, rawConfig.primaryColor || '', rawConfig.title,
			host, initialDate, notice, openerOverride, typeId
		);
	}

	function openBookHashTarget() {
		var w = primaryWidget();
		if (w && typeof w.openFullModal === 'function') {
			w.openFullModal();
			return;
		}
		// No shortcode/widget anywhere on this page -- still honor the
		// trigger using the site's default booking config, so a "Book
		// Online" link works from every page, not only the one or two
		// pages the shortcode happens to be embedded on.
		if (CFG.defaultWidget) { openStandaloneBookingModal(CFG.defaultWidget); }
	}

	document.addEventListener('click', function (e) {
		var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
		if (a && isBookHashHref(a.getAttribute('href'))) {
			e.preventDefault();
			openBookHashTarget();
		}
	}, true);

	function maybeOpenFromHash() {
		if (!isBookHashHref(window.location.hash)) { return; }
		// Widgets fetch their types asynchronously; give the first one a moment
		// to exist before opening its lightbox.
		window.setTimeout(function () {
			openBookHashTarget();
			if (window.history && history.replaceState) {
				history.replaceState(null, '', window.location.pathname + window.location.search);
			}
		}, 300);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', boot);
	} else {
		boot();
	}
})();
