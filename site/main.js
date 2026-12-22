(() => {
	// ── Theme toggle ──────────────────────────────────────────────────────────
	const themeToggle = document.getElementById("theme-toggle");
	if (themeToggle) {
		themeToggle.addEventListener("click", () => {
			const isDark = document.documentElement.classList.toggle("dark");
			localStorage.setItem("obsidianator-site-theme", isDark ? "dark" : "light");
		});
	}

	// ── Mobile navigation menu ────────────────────────────────────────────────
	const mobileMenuBtn = document.getElementById("mobile-menu-toggle");
	const mobileMenu = document.getElementById("mobile-menu");
	if (mobileMenuBtn && mobileMenu) {
		const setMenuOpen = (open) => {
			mobileMenu.hidden = !open;
			mobileMenuBtn.setAttribute("aria-expanded", String(open));
		};

		mobileMenuBtn.addEventListener("click", () => {
			setMenuOpen(mobileMenu.hidden);
		});

		for (const link of mobileMenu.querySelectorAll("a")) {
			link.addEventListener("click", () => setMenuOpen(false));
		}

		document.addEventListener("keydown", (e) => {
			if (e.key === "Escape" && !mobileMenu.hidden) {
				setMenuOpen(false);
				mobileMenuBtn.focus();
			}
		});

		const desktopMq = window.matchMedia("(min-width: 769px)");
		desktopMq.addEventListener("change", (e) => {
			if (e.matches) setMenuOpen(false);
		});
	}

	// ── Copy helper ───────────────────────────────────────────────────────────
	function copyWithFeedback(button, text) {
		if (!navigator.clipboard) return;
		navigator.clipboard.writeText(text).then(() => {
			const prev = button.textContent;
			button.textContent = "Copied";
			button.dataset.copied = "true";
			setTimeout(() => {
				button.textContent = prev;
				delete button.dataset.copied;
			}, 1800);
		});
	}

	const heroCopy = document.getElementById("hero-copy-cmd");
	if (heroCopy) {
		heroCopy.addEventListener("click", () => {
			copyWithFeedback(heroCopy, heroCopy.dataset.copy || "");
		});
	}

	// ── Live showcase tab switcher ────────────────────────────────────────────
	const showcaseTabs = document.querySelectorAll(".showcase-tab");
	const showcaseStage = document.getElementById("showcase-stage");
	const showcaseIframe = document.getElementById("showcase-iframe");
	const showcaseUrl = document.getElementById("showcase-url");
	const showcasePopout = document.getElementById("showcase-popout");

	let loadToken = 0;
	let activeObserver = null;
	let safetyTimer = null;

	function clearPendingReveal() {
		if (activeObserver) {
			activeObserver.disconnect();
			activeObserver = null;
		}
		if (safetyTimer) {
			clearTimeout(safetyTimer);
			safetyTimer = null;
		}
	}

	function revealShowcase(token) {
		if (token !== loadToken) return;
		clearPendingReveal();
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				if (token !== loadToken) return;
				if (showcaseStage) showcaseStage.classList.remove("is-loading");
			});
		});
	}

	function isShowcaseDocumentRendered(doc) {
		if (!doc || doc.readyState !== "complete") return false;
		const links = doc.querySelectorAll('link[rel="stylesheet"]');
		for (const link of links) {
			if (!link.sheet) return false;
		}
		// Wait until React has replaced the pre-rendered SEO <article> with the
		// styled app shell (<header>) and rendered the note/graph/canvas content.
		return Boolean(
			doc.querySelector("#root header") &&
				doc.querySelector(
					"#root main .markdown-body, #root main canvas, #root main [data-canvas-node]",
				),
		);
	}

	function waitForShowcaseReady(token) {
		if (token !== loadToken || !showcaseIframe) return;
		clearPendingReveal();

		// Safety fallback so the preview can never stay hidden if an error occurs.
		safetyTimer = setTimeout(() => revealShowcase(token), 2500);

		let doc = null;
		try {
			doc = showcaseIframe.contentDocument;
		} catch {
			revealShowcase(token);
			return;
		}

		if (isShowcaseDocumentRendered(doc)) {
			revealShowcase(token);
			return;
		}

		if (!doc) return;

		const target = doc.getElementById("root") || doc.body || doc.documentElement;
		if (!target) return;

		activeObserver = new MutationObserver(() => {
			if (isShowcaseDocumentRendered(doc)) {
				revealShowcase(token);
			}
		});
		activeObserver.observe(target, { childList: true, subtree: true });
	}

	if (showcaseIframe) {
		showcaseIframe.addEventListener("load", () => {
			waitForShowcaseReady(loadToken);
		});

		// Handle the case where the initial iframe already finished loading before
		// main.js executed.
		try {
			if (isShowcaseDocumentRendered(showcaseIframe.contentDocument)) {
				revealShowcase(loadToken);
			} else if (showcaseIframe.contentDocument?.readyState === "complete") {
				waitForShowcaseReady(loadToken);
			}
		} catch {
			revealShowcase(loadToken);
		}
	}

	for (const tab of showcaseTabs) {
		tab.addEventListener("click", () => {
			if (tab.getAttribute("aria-selected") === "true") return;
			for (const t of showcaseTabs) t.setAttribute("aria-selected", "false");
			tab.setAttribute("aria-selected", "true");
			const src = tab.dataset.src || "./docs/welcome.html";
			const label = tab.dataset.url || "obsidianator / docs";
			if (showcaseUrl) showcaseUrl.textContent = label;
			if (showcasePopout) showcasePopout.setAttribute("href", src);
			if (showcaseIframe) {
				loadToken += 1;
				const token = loadToken;
				clearPendingReveal();
				if (showcaseStage) showcaseStage.classList.add("is-loading");
				requestAnimationFrame(() => {
					if (token !== loadToken) return;
					showcaseIframe.setAttribute("src", src);
				});
			}
		});
	}

	// ── Interactive CLI workflow switcher ─────────────────────────────────────
	const WORKFLOWS = {
		serve: {
			title: "In-memory preview with live reload",
			desc: "Browse any vault in your browser without writing a single file to disk. Edits made in Obsidian trigger a debounced re-parse and refresh connected tabs over Server-Sent Events.",
			points: [
				"Binds strictly to 127.0.0.1 with DNS-rebinding Host validation",
				"Serves embedded SPA assets and /vault-data.json from memory",
				"Supports --include and --published-only to preview scoped exports",
			],
			docHref: "./docs/cli-reference-serve-command.html",
			docLabel: "Read the full serve reference",
			label: "Terminal - serve",
			code: "obsidianator serve ./my-vault --watch --port 3000",
			output: [
				"Parsing vault: ./my-vault",
				"Found 42 notes - 9 folders - 18 tags - 96 edges - 7 attachments (parsed in 14ms)",
				"Watching vault: ./my-vault",
				"Serving at http://localhost:3000 (with live reload)",
			].join("\n"),
		},
		publish: {
			title: "Publishing-grade static site with SEO & RSS",
			desc: "Export only notes marked publish: true in frontmatter alongside pre-rendered HTML note pages, OpenGraph tags, sitemap.xml, robots.txt, and an RSS feed.",
			points: [
				"Prunes unpublished links, backlinks, attachments, and canvas cards",
				"Generates flat <note-id>.html pages with crawlable internal links",
				"Deploys cleanly to Vercel, GitHub Pages, Netlify, or any static host",
			],
			docHref: "./docs/guides-publishing-and-seo.html",
			docLabel: "Read the publishing & SEO guide",
			label: "Terminal - publish",
			code: [
				"obsidianator export ./my-vault --output ./dist \\",
				"  --published-only \\",
				"  --base-url https://notes.example.com \\",
				"  --feed",
			].join("\n"),
			output: [
				"Parsing vault: ./my-vault",
				"Publishing only notes with publish: true frontmatter",
				"Found 28 notes - 6 folders - 14 tags - 63 edges - 5 attachments (parsed in 12ms)",
				"Exporting to: ./dist",
				"Export complete in 29ms.",
			].join("\n"),
		},
		chunked: {
			title: "Fast initial load for large vaults",
			desc: "Split vault-data.json into a compact metadata index plus per-note content files under notes/ and a lazily fetched search-index.json.",
			points: [
				"Sidebar, force graph, canvases, and title search load immediately",
				"Active note and its linked neighbors hydrate on demand in parallel",
				"Full-text search index loads only when a visitor opens ⌘K search",
			],
			docHref: "./docs/cli-reference-export-command.html",
			docLabel: "Read the export command reference",
			label: "Terminal - chunked export",
			code: "obsidianator export ./large-vault --output ./dist --chunked",
			output: [
				"Parsing vault: ./large-vault",
				"Found 1,840 notes - 94 folders - 210 tags - 5,412 edges - 312 attachments (parsed in 310ms)",
				"Exporting to: ./dist",
				"Export complete in 480ms. (index + notes/*.json + search-index.json)",
			].join("\n"),
		},
		encrypt: {
			title: "Client-side password-protected sharing",
			desc: "Encrypt your entire vault JSON with PBKDF2-SHA256 (600,000 iterations) and AES-256-GCM so visitors unlock and decrypt it purely in the browser via Web Crypto.",
			points: [
				"Pass OBSIDIANATOR_PASSWORD via env var to keep secrets out of ps",
				"Zero backend auth servers - host private notes on any static CDN",
				"Automatically disables plaintext SEO pages, sitemap, and RSS feeds",
			],
			docHref: "./docs/guides-password-protection.html",
			docLabel: "Read the password protection guide",
			label: "Terminal - encrypted export",
			code: [
				'OBSIDIANATOR_PASSWORD="correct horse battery staple" \\',
				"  obsidianator export ./private-vault --output ./dist",
			].join("\n"),
			output: [
				"Parsing vault: ./private-vault",
				"Found 64 notes - 8 folders - 12 tags - 108 edges - 0 attachments (parsed in 16ms)",
				"Exporting to: ./dist",
				"Export complete in 145ms. (vault-data.json encrypted with AES-256-GCM)",
			].join("\n"),
		},
	};

	const wfTabs = document.querySelectorAll(".workflow-tab");
	const wfTitle = document.getElementById("wf-title");
	const wfDesc = document.getElementById("wf-desc");
	const wfPoints = document.getElementById("wf-points");
	const wfDocLink = document.getElementById("wf-doc-link");
	const wfDocLabel = document.getElementById("wf-doc-label");
	const wfLabel = document.getElementById("wf-label");
	const wfCode = document.getElementById("wf-code");
	const wfOutput = document.getElementById("wf-output");
	const wfCopy = document.getElementById("wf-copy");
	let activeCode = WORKFLOWS.serve.code;

	function selectWorkflow(key) {
		const wf = WORKFLOWS[key];
		if (!wf) return;
		activeCode = wf.code;
		if (wfTitle) wfTitle.textContent = wf.title;
		if (wfDesc) wfDesc.textContent = wf.desc;
		if (wfPoints) {
			wfPoints.textContent = "";
			for (const pt of wf.points) {
				const li = document.createElement("li");
				li.textContent = pt;
				wfPoints.appendChild(li);
			}
		}
		if (wfDocLink) wfDocLink.setAttribute("href", wf.docHref);
		if (wfDocLabel) wfDocLabel.textContent = wf.docLabel;
		if (wfLabel) wfLabel.textContent = wf.label;
		if (wfCode) wfCode.textContent = wf.code;
		if (wfOutput) wfOutput.textContent = wf.output;
	}

	for (const tab of wfTabs) {
		tab.addEventListener("click", () => {
			for (const t of wfTabs) t.setAttribute("aria-selected", "false");
			tab.setAttribute("aria-selected", "true");
			selectWorkflow(tab.dataset.workflow);
		});
	}

	if (wfCopy) {
		wfCopy.addEventListener("click", () => {
			copyWithFeedback(wfCopy, activeCode);
		});
	}
})();
