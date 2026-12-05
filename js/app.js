/* ==========================================================================
   Famous Artists Atlas — Interactive Gallery, Timeline, Lightbox & Quiz
   ========================================================================== */
(function () {
  'use strict';

  const DATA = window.FAMOUS_ARTISTS_DATA || [];
  const TIMELINE_ERAS = window.ART_HISTORY_TIMELINE || [];
  const ERA_CATEGORIES = [
    { id: 'all', label: 'すべての時代' },
    { id: 'ルネサンス', label: 'ルネサンス' },
    { id: 'バロック', label: 'バロック' },
    { id: '日本美術', label: '日本美術・浮世絵' },
    { id: 'ロマン主義', label: 'ロマン主義' },
    { id: '印象派', label: '印象派' },
    { id: 'ポスト印象派', label: 'ポスト印象派' },
    { id: '象徴主義・アール・ヌーヴォー', label: '象徴主義・アール・ヌーヴォー' },
    { id: '表現主義・抽象・彫刻', label: '表現主義・抽象・彫刻' },
    { id: '近現代アート', label: '近現代アート（保護中）' },
  ];

  const state = {
    query: '',
    era: 'all',
    region: 'all',
    license: 'all',
    sort: 'chronological',
    view: 'artists', // 'artists' | 'works'
    showcaseIndex: 0,
    showcaseTimer: null,
    lightboxItems: [],
    lightboxIndex: 0,
    quizQuestions: [],
    quizIndex: 0,
    quizScore: 0,
    quizAnswered: false,
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getArtistById(id) {
    return DATA.find((a) => a.id === id) || null;
  }

  function getAllVisualWorks() {
    const list = [];
    DATA.forEach((artist) => {
      if (!artist.isPublicDomain) return;
      (artist.artworks || []).forEach((w) => {
        if (w.image) {
          list.push(Object.assign({}, w, {
            artistId: artist.id,
            artistNameJa: artist.nameJa,
            artistNameEn: artist.nameEn,
            eraGroup: artist.eraGroup,
            regionGroup: artist.regionGroup,
          }));
        }
      });
    });
    return list;
  }

  /* ========================================================================
     Theme Toggle (Daylight Museum / Night Gallery)
     ======================================================================== */
  function initTheme() {
    const root = document.documentElement;
    const btn = document.getElementById('theme-toggle-btn');
    const moon = document.getElementById('theme-icon-moon');
    const sun = document.getElementById('theme-icon-sun');

    function applyTheme(theme) {
      if (theme === 'dark') {
        root.setAttribute('data-theme', 'dark');
        if (moon) moon.hidden = true;
        if (sun) sun.hidden = false;
      } else {
        root.removeAttribute('data-theme');
        if (moon) moon.hidden = false;
        if (sun) sun.hidden = true;
      }
    }

    let saved = 'light';
    try {
      saved = localStorage.getItem('fa_theme_v1') || 'light';
    } catch (_) {}
    applyTheme(saved);

    if (btn) {
      btn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        try {
          localStorage.setItem('fa_theme_v1', next);
        } catch (_) {}
      });
    }
  }

  /* ========================================================================
     Hero Stats & Masterpiece Showcase
     ======================================================================== */
  function initStats() {
    const totalArtists = DATA.length;
    let totalWorks = 0;
    let pdWorks = 0;
    DATA.forEach((a) => {
      const works = a.artworks || [];
      totalWorks += works.length;
      if (a.isPublicDomain) {
        pdWorks += works.filter((w) => Boolean(w.image)).length;
      }
    });
    const elA = document.getElementById('stat-artists-count');
    const elW = document.getElementById('stat-works-count');
    const elP = document.getElementById('stat-pd-works-count');
    if (elA) elA.textContent = String(totalArtists);
    if (elW) elW.textContent = String(totalWorks);
    if (elP) elP.textContent = String(pdWorks);
  }

  function initHeroShowcase() {
    const featuredIds = [
      'starry-night',
      'great-wave',
      'girl-with-pearl-earring',
      'water-lilies',
      'klimt-kiss',
      'mona-lisa',
      'red-white-plum',
    ];
    const allWorks = getAllVisualWorks();
    const showcase = featuredIds
      .map((id) => allWorks.find((w) => w.id === id))
      .filter(Boolean);

    if (!showcase.length) return;

    const imgEl = document.getElementById('hero-showcase-img');
    const titleEl = document.getElementById('hero-showcase-title');
    const metaEl = document.getElementById('hero-showcase-meta');
    const dotsEl = document.getElementById('hero-showcase-dots');
    const openBtn = document.getElementById('hero-showcase-open');
    const prevBtn = document.getElementById('hero-prev-btn');
    const nextBtn = document.getElementById('hero-next-btn');

    function renderSlide(idx) {
      state.showcaseIndex = (idx + showcase.length) % showcase.length;
      const item = showcase[state.showcaseIndex];
      if (imgEl) {
        imgEl.src = item.image;
        imgEl.alt = `${item.artistNameJa}《${item.titleJa}》`;
      }
      if (titleEl) titleEl.textContent = item.titleJa;
      if (metaEl) {
        metaEl.textContent = `${item.artistNameJa}（${item.year}）· ${item.license || 'Public Domain'}`;
      }
      if (dotsEl) {
        dotsEl.querySelectorAll('.showcase-dot').forEach((d, i) => {
          d.classList.toggle('is-active', i === state.showcaseIndex);
          d.setAttribute('aria-selected', i === state.showcaseIndex ? 'true' : 'false');
        });
      }
    }

    function restartAuto() {
      if (state.showcaseTimer) clearInterval(state.showcaseTimer);
      state.showcaseTimer = setInterval(() => {
        renderSlide(state.showcaseIndex + 1);
      }, 6500);
    }

    if (dotsEl) {
      dotsEl.innerHTML = showcase
        .map(
          (item, i) =>
            `<button type="button" class="showcase-dot${i === 0 ? ' is-active' : ''}" role="tab" aria-label="${escapeHtml(item.titleJa)}" data-slide="${i}"></button>`
        )
        .join('');
      dotsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.showcase-dot');
        if (!btn) return;
        renderSlide(Number(btn.dataset.slide));
        restartAuto();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        renderSlide(state.showcaseIndex - 1);
        restartAuto();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        renderSlide(state.showcaseIndex + 1);
        restartAuto();
      });
    }
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        openLightbox(showcase, state.showcaseIndex);
      });
    }

    renderSlide(0);
    restartAuto();
  }

  /* ========================================================================
     Gallery Controls & Rendering (Artists Grid / Masterpiece Wall)
     ======================================================================== */
  function getFilteredArtists() {
    const q = state.query.trim().toLowerCase();
    const list = DATA.filter((artist) => {
      if (state.era !== 'all' && artist.eraGroup !== state.era) return false;
      if (state.region !== 'all' && artist.regionGroup !== state.region) return false;
      if (state.license === 'pd' && !artist.isPublicDomain) return false;
      if (state.license === 'cr' && artist.isPublicDomain) return false;
      if (q) {
        const workText = (artist.artworks || [])
          .map((w) => `${w.titleJa} ${w.titleEn} ${w.museum || ''}`)
          .join(' ');
        const hay = `${artist.nameJa} ${artist.kana} ${artist.nameEn} ${artist.country} ${artist.era} ${artist.eraGroup} ${artist.summary} ${(artist.styleTags || []).join(' ')} ${workText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sort === 'name') {
        return a.kana.localeCompare(b.kana, 'ja');
      }
      if (state.sort === 'works') {
        return (b.artworks || []).length - (a.artworks || []).length || a.birthYear - b.birthYear;
      }
      return a.birthYear - b.birthYear;
    });

    return list;
  }

  function renderGallery() {
    const container = document.getElementById('gallery-container');
    const summaryEl = document.getElementById('results-summary');
    if (!container) return;

    const artists = getFilteredArtists();

    if (state.view === 'artists') {
      if (summaryEl) {
        summaryEl.innerHTML = `表示中: <strong>${artists.length}</strong> 名の芸術家（全 ${DATA.length} 名中）`;
      }
      if (!artists.length) {
        container.innerHTML = `
          <div class="empty-state">
            <p>条件に一致する芸術家が見つかりませんでした。検索語やフィルタ条件を緩めてお試しください。</p>
            <button type="button" class="btn btn-secondary" id="reset-filters-btn">フィルタをリセット</button>
          </div>
        `;
        const resetBtn = document.getElementById('reset-filters-btn');
        if (resetBtn) resetBtn.addEventListener('click', resetFilters);
        return;
      }

      container.innerHTML = `<div class="artists-grid">${artists
        .map((artist) => {
          const works = artist.artworks || [];
          const primaryWork = works[0];
          const years = artist.deathYear
            ? `${artist.birthYear}–${artist.deathYear}`
            : `${artist.birthYear}–`;

          let mediaHtml = '';
          if (artist.isPublicDomain && primaryWork && primaryWork.image) {
            mediaHtml = `
              <img
                class="card-media-img"
                src="${escapeHtml(primaryWork.image)}"
                alt="${escapeHtml(artist.nameJa)}《${escapeHtml(primaryWork.titleJa)}》"
                loading="lazy"
                decoding="async"
              />
              <span class="license-badge is-pd">作品画像あり · PD/CC</span>
              <span class="artwork-count-pill">${works.length} 作品</span>
            `;
          } else {
            const palette = artist.palette || ['#2c3e50', '#9a3828', '#c8a267', '#1c1917'];
            mediaHtml = `
              <div class="palette-cover" style="background: linear-gradient(135deg, ${escapeHtml(palette[0])}, ${escapeHtml(palette[3] || '#1c1917')});">
                <div class="palette-swatches" aria-hidden="true">
                  ${palette.map((c) => `<span class="palette-swatch" style="background:${escapeHtml(c)}"></span>`).join('')}
                </div>
                <div class="palette-cover-caption">
                  <span class="palette-cover-en">${escapeHtml(artist.nameEn)}</span>
                  <span class="palette-cover-note">著作権保護期間中 · 色彩分析＆公式美術館リンク</span>
                </div>
              </div>
              <span class="license-badge is-cr">© 保護中 · 公式リンク</span>
              <span class="artwork-count-pill">${works.length} 作品解説</span>
            `;
          }

          return `
            <button type="button" class="artist-card" data-artist-id="${escapeHtml(artist.id)}" id="artist-card-${escapeHtml(artist.id)}">
              <div class="card-media">
                <div class="card-media-inner">${mediaHtml}</div>
              </div>
              <div class="card-body">
                <div class="card-era-row">
                  <span>${escapeHtml(artist.era)} · ${escapeHtml(artist.country)}</span>
                  <span class="card-years">${escapeHtml(years)}</span>
                </div>
                <h3 class="card-name-ja">${escapeHtml(artist.nameJa)}</h3>
                <p class="card-name-en">${escapeHtml(artist.nameEn)}</p>
                <p class="card-summary">${escapeHtml(artist.summary)}</p>
                <div class="card-footer">
                  <span class="card-signature-work">代表作: 《${escapeHtml(primaryWork ? primaryWork.titleJa : '')}》</span>
                  <span class="card-open-label">展示室へ →</span>
                </div>
              </div>
            </button>
          `;
        })
        .join('')}</div>`;
    } else {
      // Masterpiece Wall Mode (all PD/CC works from currently filtered artists)
      const works = [];
      artists.forEach((artist) => {
        if (!artist.isPublicDomain) return;
        (artist.artworks || []).forEach((w) => {
          if (w.image) {
            works.push(Object.assign({}, w, {
              artistId: artist.id,
              artistNameJa: artist.nameJa,
              artistNameEn: artist.nameEn,
            }));
          }
        });
      });

      if (summaryEl) {
        summaryEl.innerHTML = `表示中: <strong>${works.length}</strong> 点のパブリックドメイン／CC名画（クリックで拡大鑑賞）`;
      }

      if (!works.length) {
        container.innerHTML = `
          <div class="empty-state">
            <p>現在の絞り込み条件に該当する画像直接鑑賞作品（パブリックドメイン／CC）がありません。近現代アートは著作権保護のため「芸術家一覧」から解説と公式リンクをご覧ください。</p>
            <button type="button" class="btn btn-secondary" id="switch-artists-view-btn">芸術家一覧へ切替</button>
          </div>
        `;
        const sw = document.getElementById('switch-artists-view-btn');
        if (sw) {
          sw.addEventListener('click', () => setViewMode('artists'));
        }
        return;
      }

      container.innerHTML = `<div class="works-wall">${works
        .map(
          (w, idx) => `
          <article class="wall-item">
            <button type="button" class="wall-img-btn" data-wall-index="${idx}" aria-label="${escapeHtml(w.titleJa)}を拡大鑑賞">
              <img src="${escapeHtml(w.image)}" alt="${escapeHtml(w.artistNameJa)}《${escapeHtml(w.titleJa)}》" loading="lazy" decoding="async" />
            </button>
            <div class="wall-caption">
              <h3 class="wall-title">${escapeHtml(w.titleJa)}</h3>
              <p class="wall-meta">${escapeHtml(w.artistNameJa)}（${escapeHtml(w.year)}）· ${escapeHtml(w.museum)}</p>
              <div class="wall-actions">
                <span>${escapeHtml(w.license || 'Public Domain')}</span>
                <button type="button" class="text-link-btn" data-artist-id="${escapeHtml(w.artistId)}">展示室を見る</button>
              </div>
            </div>
          </article>
        `
        )
        .join('')}</div>`;

      // Bind wall clicks
      container.querySelectorAll('.wall-img-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          openLightbox(works, Number(btn.dataset.wallIndex));
        });
      });
    }
  }

  function setViewMode(mode) {
    state.view = mode;
    const aBtn = document.getElementById('view-artists-btn');
    const wBtn = document.getElementById('view-works-btn');
    if (aBtn) aBtn.classList.toggle('is-active', mode === 'artists');
    if (wBtn) wBtn.classList.toggle('is-active', mode === 'works');
    renderGallery();
  }

  function resetFilters() {
    state.query = '';
    state.era = 'all';
    state.region = 'all';
    state.license = 'all';
    state.sort = 'chronological';

    const sIn = document.getElementById('search-input');
    const rSel = document.getElementById('region-filter');
    const lSel = document.getElementById('license-filter');
    const sortSel = document.getElementById('sort-select');
    if (sIn) sIn.value = '';
    if (rSel) rSel.value = 'all';
    if (lSel) lSel.value = 'all';
    if (sortSel) sortSel.value = 'chronological';

    document.querySelectorAll('.era-tab').forEach((t) => {
      t.classList.toggle('is-active', t.dataset.era === 'all');
    });
    renderGallery();
  }

  function initControls() {
    const eraTabsEl = document.getElementById('era-tabs');
    if (eraTabsEl) {
      eraTabsEl.innerHTML = ERA_CATEGORIES.map(
        (cat) =>
          `<button type="button" class="era-tab${cat.id === 'all' ? ' is-active' : ''}" role="tab" data-era="${escapeHtml(cat.id)}">${escapeHtml(cat.label)}</button>`
      ).join('');
      eraTabsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.era-tab');
        if (!btn) return;
        state.era = btn.dataset.era;
        eraTabsEl.querySelectorAll('.era-tab').forEach((b) => {
          b.classList.toggle('is-active', b === btn);
        });
        renderGallery();
      });
    }

    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        state.query = searchInput.value;
        renderGallery();
      });
    }

    const regionFilter = document.getElementById('region-filter');
    if (regionFilter) {
      regionFilter.addEventListener('change', () => {
        state.region = regionFilter.value;
        renderGallery();
      });
    }

    const licenseFilter = document.getElementById('license-filter');
    if (licenseFilter) {
      licenseFilter.addEventListener('change', () => {
        state.license = licenseFilter.value;
        renderGallery();
      });
    }

    const sortSelect = document.getElementById('sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        state.sort = sortSelect.value;
        renderGallery();
      });
    }

    const viewArtistsBtn = document.getElementById('view-artists-btn');
    const viewWorksBtn = document.getElementById('view-works-btn');
    if (viewArtistsBtn) viewArtistsBtn.addEventListener('click', () => setViewMode('artists'));
    if (viewWorksBtn) viewWorksBtn.addEventListener('click', () => setViewMode('works'));

    const galleryContainer = document.getElementById('gallery-container');
    if (galleryContainer) {
      galleryContainer.addEventListener('click', (e) => {
        const trigger = e.target.closest('[data-artist-id]');
        if (trigger) {
          openArtistModal(trigger.dataset.artistId);
        }
      });
    }
  }

  /* ========================================================================
     Artist Exhibition Modal (Detail Room)
     ======================================================================== */
  function openArtistModal(artistId) {
    const artist = getArtistById(artistId);
    if (!artist) return;

    const backdrop = document.getElementById('artist-modal');
    const kickerEl = document.getElementById('modal-artist-kicker');
    const titleEl = document.getElementById('modal-artist-title');
    const subEl = document.getElementById('modal-artist-subtitle');
    const bodyEl = document.getElementById('modal-body');
    if (!backdrop || !bodyEl) return;

    const years = artist.deathYear
      ? `${artist.birthYear}年 – ${artist.deathYear}年`
      : `${artist.birthYear}年 – 存命`;

    if (kickerEl) kickerEl.textContent = `${artist.era} · ${artist.country} · ${artist.isPublicDomain ? 'パブリックドメイン収録' : '著作権保護期間中（公式リンク案内）'}`;
    if (titleEl) titleEl.textContent = artist.nameJa;
    if (subEl) subEl.textContent = `${artist.nameEn} (${years})`;

    const works = artist.artworks || [];
    let worksHtml = '';

    if (artist.isPublicDomain) {
      worksHtml = `<div class="modal-artworks-list">${works
        .map((w, idx) => {
          const licText = w.license || 'Public Domain';
          const photoCredit = w.photoCredit ? ` · 撮影/提供: ${escapeHtml(w.photoCredit)}` : '';
          return `
            <article class="artwork-exhibit">
              <div class="artwork-exhibit-frame" data-modal-work-idx="${idx}" role="button" tabindex="0" aria-label="${escapeHtml(w.titleJa)}を全画面拡大鑑賞">
                <img src="${escapeHtml(w.image)}" alt="${escapeHtml(artist.nameJa)}《${escapeHtml(w.titleJa)}》" loading="lazy" decoding="async" />
              </div>
              <div class="artwork-exhibit-info">
                <h4>《${escapeHtml(w.titleJa)}》</h4>
                <p class="artwork-exhibit-en">${escapeHtml(w.titleEn)}</p>
                <p class="artwork-specs">
                  <strong>制作年:</strong> ${escapeHtml(w.year)}<br />
                  <strong>技法:</strong> ${escapeHtml(w.medium)}<br />
                  <strong>所蔵:</strong> ${escapeHtml(w.museum)}
                </p>
                <p class="artwork-highlight">${escapeHtml(w.highlight)}</p>
                <div class="artwork-credit">
                  <span>ライセンス: <strong>${escapeHtml(licText)}</strong>${photoCredit}</span>
                  ${
                    w.commonsUrl
                      ? `<a href="${escapeHtml(w.commonsUrl)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons 出典 ↗</a>`
                      : ''
                  }
                </div>
              </div>
            </article>
          `;
        })
        .join('')}</div>`;
    } else {
      const palette = artist.palette || ['#2c3e50', '#9a3828', '#c8a267', '#1c1917'];
      worksHtml = `
        <div class="cr-notice-box">
          <strong>著作権保護に関するご案内：</strong>${escapeHtml(artist.copyrightNote || 'この芸術家の作品は著作権保護期間中であるため、本サイトでは作品画像の複製・掲載を行っていません。以下の代表作解説および公式美術館・財団ページから正規に作品をご鑑賞ください。')}
        </div>
        <div class="modal-artworks-list">${works
          .map(
            (w) => `
            <article class="cr-work-card">
              <div class="cr-palette-bar" aria-hidden="true">
                ${(w.palette || palette).map((c) => `<span style="background:${escapeHtml(c)}"></span>`).join('')}
              </div>
              <h4 style="font-family:var(--font-serif);font-size:18px;margin:0 0 3px;">《${escapeHtml(w.titleJa)}》</h4>
              <p class="artwork-exhibit-en">${escapeHtml(w.titleEn)}</p>
              <p class="artwork-specs">
                <strong>制作年:</strong> ${escapeHtml(w.year)} ｜ <strong>技法:</strong> ${escapeHtml(w.medium)} ｜ <strong>所蔵:</strong> ${escapeHtml(w.museum)}
              </p>
              <p class="artwork-highlight">${escapeHtml(w.highlight)}</p>
              ${
                w.officialUrl
                  ? `<a class="btn btn-secondary" href="${escapeHtml(w.officialUrl)}" target="_blank" rel="noopener noreferrer" style="padding:8px 14px;font-size:13px;">公式美術館・財団で作品を鑑賞する ↗</a>`
                  : ''
              }
            </article>
          `
          )
          .join('')}</div>
      `;
    }

    const relatedHtml = (artist.related || [])
      .map((rid) => getArtistById(rid))
      .filter(Boolean)
      .map(
        (rel) =>
          `<button type="button" class="timeline-chip" data-open-artist="${escapeHtml(rel.id)}">${escapeHtml(rel.nameJa)}（${escapeHtml(rel.era)}）</button>`
      )
      .join('');

    bodyEl.innerHTML = `
      ${artist.quote ? `<blockquote class="artist-quote">「${escapeHtml(artist.quote)}」</blockquote>` : ''}
      <div class="modal-meta-strip">
        <div class="meta-box">
          <span class="meta-box-label">生没年</span>
          <span class="meta-box-val">${escapeHtml(years)}</span>
        </div>
        <div class="meta-box">
          <span class="meta-box-label">出身・主な拠点</span>
          <span class="meta-box-val">${escapeHtml(artist.country)}（${escapeHtml(artist.activePlace)}）</span>
        </div>
        <div class="meta-box">
          <span class="meta-box-label">時代・流派</span>
          <span class="meta-box-val">${escapeHtml(artist.era)}</span>
        </div>
        <div class="meta-box">
          <span class="meta-box-label">著作権区分</span>
          <span class="meta-box-val">${artist.isPublicDomain ? 'パブリックドメイン確認済' : '保護期間中（公式リンク）'}</span>
        </div>
      </div>

      <h3 class="modal-section-title">生涯と芸術史上の意義</h3>
      <p class="modal-bio">${escapeHtml(artist.biography)}</p>

      <div class="style-tags">
        ${(artist.styleTags || []).map((t) => `<span class="style-tag"># ${escapeHtml(t)}</span>`).join('')}
      </div>

      <h3 class="modal-section-title">代表作ギャラリー（${works.length}点）</h3>
      ${worksHtml}

      ${
        relatedHtml
          ? `<h3 class="modal-section-title">影響関係・あわせて鑑賞したい芸術家</h3>
             <div class="related-artists-row">${relatedHtml}</div>`
          : ''
      }
    `;

    // Bind lightbox open for PD works inside modal
    if (artist.isPublicDomain) {
      const lbWorks = works
        .filter((w) => w.image)
        .map((w) => Object.assign({}, w, { artistNameJa: artist.nameJa, artistId: artist.id }));

      bodyEl.querySelectorAll('[data-modal-work-idx]').forEach((frame) => {
        const handler = () => {
          const idx = Number(frame.dataset.modalWorkIdx);
          openLightbox(lbWorks, idx);
        };
        frame.addEventListener('click', handler);
        frame.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            handler();
          }
        });
      });
    }

    // Bind related artist jump
    bodyEl.querySelectorAll('[data-open-artist]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openArtistModal(btn.dataset.openArtist);
        bodyEl.scrollTop = 0;
      });
    });

    backdrop.hidden = false;
    requestAnimationFrame(() => backdrop.classList.add('is-open'));
    document.body.style.overflow = 'hidden';
    try {
      history.replaceState(null, '', `#artist=${encodeURIComponent(artist.id)}`);
    } catch (_) {}
  }

  function closeArtistModal() {
    const backdrop = document.getElementById('artist-modal');
    if (!backdrop || backdrop.hidden) return;
    backdrop.classList.remove('is-open');
    setTimeout(() => {
      backdrop.hidden = true;
    }, 220);
    const lb = document.getElementById('artwork-lightbox');
    if (!lb || lb.hidden) {
      document.body.style.overflow = '';
    }
    try {
      if (location.hash.startsWith('#artist=')) {
        history.replaceState(null, '', location.pathname + location.search);
      }
    } catch (_) {}
  }

  function initModalEvents() {
    const backdrop = document.getElementById('artist-modal');
    const closeBtn = document.getElementById('modal-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeArtistModal);
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeArtistModal();
      });
    }
  }

  /* ========================================================================
     Fullscreen Artwork Lightbox
     ======================================================================== */
  function renderLightbox() {
    const item = state.lightboxItems[state.lightboxIndex];
    if (!item) return;
    const titleEl = document.getElementById('lightbox-title');
    const imgEl = document.getElementById('lightbox-img');
    const capEl = document.getElementById('lightbox-caption');

    if (titleEl) {
      titleEl.textContent = `《${item.titleJa}》 — ${item.artistNameJa}（${state.lightboxIndex + 1} / ${state.lightboxItems.length}）`;
    }
    if (imgEl) {
      imgEl.classList.remove('is-zoomed');
      imgEl.src = item.image;
      imgEl.alt = `${item.artistNameJa}《${item.titleJa}》`;
    }
    if (capEl) {
      const credit = item.photoCredit ? ` · 撮影/提供: ${escapeHtml(item.photoCredit)}` : '';
      capEl.innerHTML = `
        <span>${escapeHtml(item.year)} · ${escapeHtml(item.medium)} · ${escapeHtml(item.museum)}（${escapeHtml(item.license || 'Public Domain')}${credit}）</span>
        ${
          item.commonsUrl
            ? `<a href="${escapeHtml(item.commonsUrl)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons で原典を見る ↗</a>`
            : ''
        }
      `;
    }
  }

  function openLightbox(items, index) {
    if (!items || !items.length) return;
    state.lightboxItems = items;
    state.lightboxIndex = Math.max(0, Math.min(index || 0, items.length - 1));
    const lb = document.getElementById('artwork-lightbox');
    if (!lb) return;
    renderLightbox();
    lb.hidden = false;
    requestAnimationFrame(() => lb.classList.add('is-open'));
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    const lb = document.getElementById('artwork-lightbox');
    if (!lb || lb.hidden) return;
    lb.classList.remove('is-open');
    setTimeout(() => {
      lb.hidden = true;
    }, 180);
    const modal = document.getElementById('artist-modal');
    if (!modal || modal.hidden) {
      document.body.style.overflow = '';
    }
  }

  function initLightboxEvents() {
    const lb = document.getElementById('artwork-lightbox');
    const imgEl = document.getElementById('lightbox-img');
    const closeBtn = document.getElementById('lightbox-close-btn');
    const prevBtn = document.getElementById('lightbox-prev-btn');
    const nextBtn = document.getElementById('lightbox-next-btn');
    const zoomBtn = document.getElementById('lightbox-zoom-btn');

    function step(delta) {
      if (!state.lightboxItems.length) return;
      state.lightboxIndex = (state.lightboxIndex + delta + state.lightboxItems.length) % state.lightboxItems.length;
      renderLightbox();
    }

    function toggleZoom() {
      if (imgEl) imgEl.classList.toggle('is-zoomed');
    }

    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (prevBtn) prevBtn.addEventListener('click', () => step(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => step(1));
    if (zoomBtn) zoomBtn.addEventListener('click', toggleZoom);
    if (imgEl) imgEl.addEventListener('click', toggleZoom);

    document.addEventListener('keydown', (e) => {
      if (lb && !lb.hidden) {
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
        return;
      }
      const modal = document.getElementById('artist-modal');
      if (modal && !modal.hidden && e.key === 'Escape') {
        closeArtistModal();
      }
    });
  }

  /* ========================================================================
     Art History Timeline
     ======================================================================== */
  function initTimeline() {
    const container = document.getElementById('timeline-container');
    if (!container) return;

    container.innerHTML = TIMELINE_ERAS.map((era) => {
      const chips = (era.artistIds || [])
        .map((id) => getArtistById(id))
        .filter(Boolean)
        .map(
          (a) =>
            `<button type="button" class="timeline-chip" data-artist-id="${escapeHtml(a.id)}">${escapeHtml(a.nameJa)}</button>`
        )
        .join('');
      return `
        <article class="timeline-era-card">
          <div class="timeline-span">${escapeHtml(era.span)}</div>
          <h3 class="timeline-era-title">${escapeHtml(era.title)}</h3>
          <p class="timeline-era-desc">${escapeHtml(era.desc)}</p>
          <div class="timeline-artists">${chips}</div>
        </article>
      `;
    }).join('');

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-artist-id]');
      if (btn) openArtistModal(btn.dataset.artistId);
    });
  }

  /* ========================================================================
     Art Connoisseur Quiz (10 Randomized Visual Questions)
     ======================================================================== */
  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildQuizQuestions() {
    const works = shuffle(getAllVisualWorks());
    const pdArtists = DATA.filter((a) => a.isPublicDomain);
    const chosen = works.slice(0, 10);

    return chosen.map((work, idx) => {
      const askTitle = idx % 3 === 2;
      if (!askTitle) {
        const distractors = shuffle(pdArtists.filter((a) => a.id !== work.artistId))
          .slice(0, 3)
          .map((a) => a.nameJa);
        const options = shuffle([work.artistNameJa, ...distractors]);
        return {
          work,
          prompt: `この代表作《${work.titleJa}》（${work.year}）を手がけた芸術家は誰でしょう？`,
          answer: work.artistNameJa,
          options,
        };
      } else {
        const distractors = shuffle(works.filter((w) => w.id !== work.id && w.artistId !== work.artistId))
          .slice(0, 3)
          .map((w) => `《${w.titleJa}》`);
        const answer = `《${work.titleJa}》`;
        const options = shuffle([answer, ...distractors]);
        return {
          work,
          prompt: `${work.artistNameJa}による、この名画のタイトルはどれでしょう？`,
          answer,
          options,
        };
      }
    });
  }

  function renderQuiz() {
    const container = document.getElementById('quiz-container');
    if (!container) return;

    if (state.quizIndex >= state.quizQuestions.length) {
      const score = state.quizScore;
      let rank = 'はじめての美術旅人';
      let msg = '展示室を巡って名画の物語や作風を見比べてみると、さらに鑑賞が楽しくなります！';
      if (score >= 9) {
        rank = '国立美術館チーフ・キュレーター';
        msg = '圧倒的な審美眼です！ルネサンスから浮世絵・印象派・抽象芸術まで完璧に見抜きました。';
      } else if (score >= 7) {
        rank = '美術史コンシェルジュ';
        msg = '素晴らしい知識です！時代背景や筆致の違いをよく捉えています。';
      } else if (score >= 4) {
        rank = 'ギャラリー愛好家';
        msg = '着実に名画の目が養われています。気になる芸術家の展示室もぜひ覗いてみてください。';
      }

      container.innerHTML = `
        <div class="quiz-result-box">
          <p class="quiz-progress">QUIZ COMPLETED</p>
          <div class="quiz-result-rank">${escapeHtml(rank)}</div>
          <p style="font-family:var(--font-mono);font-size:28px;font-weight:700;margin:8px 0;">${score} / ${state.quizQuestions.length} 問正解</p>
          <p style="color:var(--ink-secondary);max-width:52ch;margin:0 auto 24px;">${escapeHtml(msg)}</p>
          <button type="button" class="btn btn-primary" id="quiz-restart-btn">新しい10問に挑戦する</button>
        </div>
      `;
      const restart = document.getElementById('quiz-restart-btn');
      if (restart) restart.addEventListener('click', startQuiz);
      return;
    }

    const q = state.quizQuestions[state.quizIndex];
    container.innerHTML = `
      <div class="quiz-top-bar">
        <span class="quiz-progress">QUESTION ${state.quizIndex + 1} / ${state.quizQuestions.length}</span>
        <span class="quiz-score">現在のスコア: <strong id="quiz-score-val">${state.quizScore}</strong> 点</span>
      </div>
      <div class="quiz-body-grid">
        <div class="quiz-frame">
          <img src="${escapeHtml(q.work.image)}" alt="名画クイズ出題作品" decoding="async" />
        </div>
        <div>
          <h3 class="quiz-question">${escapeHtml(q.prompt)}</h3>
          <div class="quiz-options" id="quiz-options">
            ${q.options
              .map(
                (opt, i) =>
                  `<button type="button" class="quiz-option-btn" data-opt-idx="${i}">${escapeHtml(opt)}</button>`
              )
              .join('')}
          </div>
          <div id="quiz-feedback-slot"></div>
        </div>
      </div>
    `;

    const optsEl = document.getElementById('quiz-options');
    if (optsEl) {
      optsEl.addEventListener('click', (e) => {
        if (state.quizAnswered) return;
        const btn = e.target.closest('.quiz-option-btn');
        if (!btn) return;
        state.quizAnswered = true;
        const picked = q.options[Number(btn.dataset.optIdx)];
        const isCorrect = picked === q.answer;
        if (isCorrect) {
          state.quizScore += 1;
          const scoreValEl = document.getElementById('quiz-score-val');
          if (scoreValEl) scoreValEl.textContent = String(state.quizScore);
        }

        optsEl.querySelectorAll('.quiz-option-btn').forEach((b, i) => {
          b.disabled = true;
          const val = q.options[i];
          if (val === q.answer) b.classList.add('is-correct');
          else if (b === btn && !isCorrect) b.classList.add('is-wrong');
        });

        const slot = document.getElementById('quiz-feedback-slot');
        if (slot) {
          slot.innerHTML = `
            <div class="quiz-feedback">
              <strong>${isCorrect ? '正解！' : `惜しい！ 正解は「${escapeHtml(q.answer)}」です。`}</strong><br />
              ${escapeHtml(q.work.artistNameJa)}《${escapeHtml(q.work.titleJa)}》（${escapeHtml(q.work.year)} / ${escapeHtml(q.work.museum)}）— ${escapeHtml(q.work.highlight)}
            </div>
            <div class="quiz-next-row">
              <button type="button" class="btn btn-secondary" id="quiz-open-artist-btn" style="padding:8px 14px;font-size:13px;">この芸術家の展示室を見る</button>
              <button type="button" class="btn btn-primary" id="quiz-next-btn" style="padding:8px 18px;font-size:13.5px;">${state.quizIndex + 1 === state.quizQuestions.length ? '結果を見る' : '次の問題へ →'}</button>
            </div>
          `;
          const openBtn = document.getElementById('quiz-open-artist-btn');
          if (openBtn) openBtn.addEventListener('click', () => openArtistModal(q.work.artistId));
          const nextBtn = document.getElementById('quiz-next-btn');
          if (nextBtn) {
            nextBtn.addEventListener('click', () => {
              state.quizIndex += 1;
              state.quizAnswered = false;
              renderQuiz();
            });
          }
        }
      });
    }
  }

  function startQuiz() {
    state.quizQuestions = buildQuizQuestions();
    state.quizIndex = 0;
    state.quizScore = 0;
    state.quizAnswered = false;
    renderQuiz();
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  function init() {
    initTheme();
    initStats();
    initHeroShowcase();
    initControls();
    renderGallery();
    initTimeline();
    initModalEvents();
    initLightboxEvents();
    startQuiz();

    // Open artist modal if URL hash specifies one
    if (location.hash && location.hash.startsWith('#artist=')) {
      const id = decodeURIComponent(location.hash.slice('#artist='.length));
      if (getArtistById(id)) {
        openArtistModal(id);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
