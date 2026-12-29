/* pages/about.js — About + Gallery + Videos + Contact, а також сторінка всіх відео (#videos)
   Секції рендеряться лише коли потрапляють у viewport (IntersectionObserver) */
(function () {
  const { useState, useEffect, useRef, useContext, useCallback } = React;
  const html = window.html;
  const Ctx  = window.useApp;

  /* ── Lazy section wrapper ──
     Показує placeholder поки секція поза viewport,
     рендерить контент коли наближається (rootMargin 150px) */
  function LazySection({ children, minHeight = '400px' }) {
    const ref = useRef();
    const [visible, setVisible] = useState(false);

    useEffect(() => {
      const el = ref.current;
      if (!el) return;
      if (!('IntersectionObserver' in window)) { setVisible(true); return; }
      const obs = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
        { rootMargin: '150px' }
      );
      obs.observe(el);
      return () => obs.disconnect();
    }, []);

    return html`<div ref=${ref}>${visible
      ? children
      : html`<div class="lazy-placeholder" style=${{ minHeight }}>⏳</div>`}
    </div>`;
  }

  /* ── About section (above fold — завжди рендериться) ── */
  function AboutSection({ t }) {
    return html`
      <div class="page-section" id="about">
        <div class="section-inner">
          <div class="about-wrap">
            <div class="about-photo-wrap">
              <div class="about-img">
                <img src="holovna/5253685811759224559_121.jpg"
                     alt="Діти Божі"
                     loading="lazy"
                     onError=${e => { e.target.style.display='none'; }}/>
              </div>
              <div class="about-badge">${t.about_badge}</div>
            </div>
            <div class="about-text">
              <span class="section-tag">${t.about_tag}</span>
              <h2 class="section-title" dangerouslySetInnerHTML=${{ __html: t.about_title }}></h2>
              <div class="section-line"></div>
              <p>${t.about_p1}</p>
              <p>${t.about_p2}</p>
              <div class="about-stats">
                <div class="stat-box"><div class="stat-num">5+</div><div class="stat-lbl">${t.stat_members}</div></div>
                <div class="stat-box"><div class="stat-num">50+</div><div class="stat-lbl">${t.stat_concerts}</div></div>
                <div class="stat-box"><div class="stat-num">2020</div><div class="stat-lbl">${t.stat_year}</div></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  /* ── Gallery section (preview на about-сторінці) ── */
  function GallerySection({ t }) {
    const { navigate } = Ctx();
    const [previews, setPreviews] = useState([]);   // перші 4 фото
    const [total,    setTotal]    = useState(0);

    useEffect(() => {
      window.loadGallery().then(list => {
        setTotal(list.length);
        // Беремо кожне 13-те фото (індекси 0,13,26,39,...) — макс 9 штук
        const picked = [];
        for (let i = 0; i < list.length && picked.length < 9; i += 13) {
          picked.push(list[i]);
        }
        setPreviews(picked);
      });
    }, []);

    return html`
      <div class="page-section gallery-section" id="gallery">
        <div class="section-inner">
          <span class="section-tag">${t.gallery_tag}</span>
          <h2 class="section-title" dangerouslySetInnerHTML=${{ __html: t.gallery_title }}></h2>
          <div class="section-line"></div>

          <div class="gallery-grid">
            ${previews.length > 0
              ? previews.map((f, i) => html`
                  <div class="gallery-item" key=${i}>
                    <img src=${f} alt="" loading="lazy"
                         style=${{ width:'100%', height:'100%', objectFit:'cover', display:'block' }}
                         onError=${e => e.target.parentElement.style.display='none'}/>

                  </div>`)
              : [1,2,3,4,5,6,7,8,9].map(i => html`
                  <div class="gallery-item" key=${'ph'+i}>
                    <div class="gallery-ph">📸</div>
                  </div>`)}
          </div>

          <div style=${{ textAlign:'center', marginTop:'1.5rem' }}>
            <button class="gallery-view-btn" onClick=${() => navigate('gallery')}>
              ${t.gallery_view_all}
              ${total > 0 ? html`<span class="gallery-view-count">${total}</span>` : null}
            </button>
          </div>
        </div>
      </div>`;
  }

  /* ── Videos ── */
  // відео, закріплені на сторінці «Про нас»
  const FEATURED_VIDEOS = [
    { id: 'y5oPcHOqN6E', titleKey: 'v1' },
    { id: 'C9i75QNCPNA', titleKey: 'v2' },
    { id: 'bc6AkzOF3Aw', titleKey: 'v3' },
  ];

  function VideoCard({ id, title, thumb, url, channelName, channelUrl, publishedAt, playing, onPlay, t, lang }) {
    return html`
      <div class="video-card">
        <div class="video-player">
          ${playing
            ? html`<iframe
                src=${'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0'}
                title=${title}
                frameBorder="0"
                allow="autoplay; encrypted-media; fullscreen"
                allowFullScreen
                class="video-iframe"
              />`
            : html`<button class="video-thumb" type="button" aria-label=${title} onClick=${onPlay}>
                <img src=${thumb} alt="" class="video-thumb-img" loading="lazy"/>
                <div class="video-play-overlay">
                  <div class="video-play-btn">
                    <svg viewBox="0 0 24 24" width="36" height="36">
                      <path fill="white" d="M8 5v14l11-7z"/>
                    </svg>
                  </div>
                </div>
              </button>`}
        </div>
        <div class="video-info">
          <div class="video-caption">
            <div class="video-title">${title}</div>
            ${channelName && html`<div class="video-meta">
              <a href=${channelUrl} target="_blank" rel="noopener noreferrer">${channelName}</a>
              <time dateTime=${publishedAt}>${new Date(publishedAt).toLocaleDateString(lang)}</time>
            </div>`}
          </div>
          <a class="video-yt-link" href=${url || 'https://www.youtube.com/watch?v=' + id} target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" width="15" height="15" style=${{ flexShrink: 0 }}>
              <path fill="currentColor" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
            </svg>
            ${t.yt_watch}
          </a>
        </div>
      </div>`;
  }

  function VideoGrid({ videos, t, lang }) {
    const [playing, setPlaying] = useState(null);
    return html`
      <div class="videos-grid">
        ${videos.map(v => html`
          <${VideoCard} key=${v.id} ...${v} t=${t} lang=${lang} playing=${playing === v.id} onPlay=${() => setPlaying(v.id)}/>`)}
      </div>`;
  }

  const featuredVideos = t => FEATURED_VIDEOS.map(v => ({
    id: v.id, title: t[v.titleKey], thumb: 'https://img.youtube.com/vi/' + v.id + '/maxresdefault.jpg',
  }));

  /* ── Videos section (preview на about-сторінці) ── */
  function VideosSection({ t }) {
    const { navigate } = Ctx();
    return html`
      <div class="page-section videos-section" id="videos">
        <div class="section-inner">
          <span class="section-tag">${t.videos_tag}</span>
          <h2 class="section-title" dangerouslySetInnerHTML=${{ __html: t.videos_title }}></h2>
          <div class="section-line"></div>
          <${VideoGrid} videos=${featuredVideos(t)} t=${t}/>
          <div class="video-cta">
            <a href="https://www.youtube.com/@child-of_God-t7o" target="_blank">${t.yt_btn}</a>
            <button class="gallery-view-btn" onClick=${() => navigate('videos')}>${t.videos_all}</button>
          </div>
        </div>
      </div>`;
  }

  /* ── Videos Page (#videos) — закріплені відео та всі YouTube-посилання з постів ── */
  function VideosPage() {
    const { t, lang, navigate } = Ctx();
    const [posts, setPosts] = useState(null);
    const [imported, setImported] = useState([]);

    useEffect(() => {
      let alive = true;
      window.loadPosts().then(p => { if (alive) setPosts(p); });
      const controller = new AbortController();
      fetch('/api/youtube-gallery', { signal: controller.signal })
        .then(response => response.ok ? response.json() : null)
        .then(data => { if (alive && Array.isArray(data?.videos)) setImported(data.videos); })
        .catch(() => {});
      return () => { alive = false; controller.abort(); };
    }, []);

    const fromPosts = (posts || []).flatMap(p => window.postMedia(p)
      .map(window.mediaInfo)
      .filter(m => m && m.kind === 'youtube')
      .map(m => {
        const text = p[{ uk: 'textUk', en: 'textEn', ru: 'textRu' }[lang]] || p.textUk || p.text || '';
        const postTime = Number(p.id);
        return { id: m.id, thumb: m.thumb, title: (text.length > 80 ? text.slice(0, 80) + '…' : text) || p.date,
          sortTime: postTime >= 1e12 && postTime < 1e14 ? postTime : 0 };
      }));
    // те саме відео показуємо один раз; закріплені зберігають власну назву
    const featured = featuredVideos(t);
    const videosById = new Map(imported.map(v => [v.id, { ...v, sortTime: Date.parse(v.publishedAt) }]));
    const seen = new Set();
    for (const video of [...featured, ...fromPosts]) {
      if (seen.has(video.id)) continue;
      seen.add(video.id);
      const rss = videosById.get(video.id);
      videosById.set(video.id, rss ? { ...rss, title: video.title || rss.title } : video);
    }
    const videos = [...videosById.values()].sort((a, b) => (b.sortTime || 0) - (a.sortTime || 0));

    return html`
      <div class="page-section videos-section">
        <div class="section-inner">
          <a class="post-back" href="#about" onClick=${e => { e.preventDefault(); navigate('about'); }}>${t.videos_back}</a>
          <br/>
          <span class="section-tag">${t.videos_tag}</span>
          <h1 class="section-title" dangerouslySetInnerHTML=${{ __html: t.videos_title }}></h1>
          <div class="section-line"></div>
          ${posts || imported.length ? html`<${VideoGrid} videos=${videos} t=${t} lang=${lang}/>` : html`<div class="page-loader">⏳</div>`}
          <div class="video-cta">
            <a href="https://www.youtube.com/@child-of_God-t7o" target="_blank">${t.yt_btn}</a>
          </div>
        </div>
      </div>`;
  }

  /* ── Contact icons (спільні для кнопок) ── */
  const ICONS = {
    email: html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="white" d="M20 4H4C2.9 4 2 4.9 2 6v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>`,
    tg: html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="white" d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>`,
    wa: html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="white" d="M20.52 3.48A11.93 11.93 0 0 0 12 0C5.373 0 0 5.373 0 12c0 2.114.553 4.099 1.518 5.822L0 24l6.351-1.652A11.93 11.93 0 0 0 12 24c6.627 0 12-5.373 12-12 0-3.19-1.24-6.187-3.48-8.52zM12 21.75c-1.955 0-3.86-.52-5.516-1.505l-.395-.233-3.767.98 1.006-3.672-.257-.407A9.72 9.72 0 0 1 2.25 12C2.25 6.615 6.615 2.25 12 2.25S21.75 6.615 21.75 12 17.385 21.75 12 21.75zm5.4-7.32c-.297-.148-1.758-.867-2.03-.966-.272-.099-.47-.148-.669.148-.198.297-.767.966-.94 1.164-.173.198-.347.223-.644.075-.297-.148-1.253-.462-2.386-1.472-.882-.787-1.478-1.76-1.65-2.058-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.148-.173.198-.297.297-.495.099-.198.05-.372-.025-.52-.075-.148-.669-1.612-.916-2.208-.242-.58-.487-.502-.669-.512l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.148.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.29.173-1.413-.074-.124-.272-.198-.57-.347z"/></svg>`,
    ig: html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="white" d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zm0 10.162a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>`,
  };

  /* Кнопка Email відкриває новий лист у Gmail з уже вписаним адресатом. На телефонах веб-Gmail
     ігнорує ці параметри, тому там лишаємо mailto: — він відкриває застосунок пошти (зазвичай Gmail).
     Телефон визначаємо за браузером, а не за сенсорним екраном: ноутбуки з тачскріном — це комп'ютер. */
  const IS_PHONE = navigator.userAgentData
    ? navigator.userAgentData.mobile
    : /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  function emailHref(name, email) {
    if (IS_PHONE) return 'mailto:' + email;
    return 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(name + ' <' + email + '>');
  }

  function PersonPhoto({ person }) {
    return person.photo
      ? html`<div class="contact-person-photo"><img src=${person.photo} alt=${person.name} width="120" height="120" loading="lazy"/></div>`
      : html`<div class="contact-person-photo placeholder">👤</div>`;
  }

  function ContactLinks({ links }) {
    return html`
      <div class="contact-btns">
        ${links.map(l => html`
          <a class=${'contact-btn ' + l.cls} href=${l.href} target=${l.href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener" key=${l.key}>
            ${l.icon}
            <span>${l.label}</span>
          </a>`)}
      </div>`;
  }

  /* На телефоні картка контакту відкривається у вікні поверх сторінки: фото, ім'я, роль, опис і кнопки.
     Через портал у body — щоб position: fixed не залежав від анімацій секцій. */
  function ContactPopup({ person, onClose }) {
    useEffect(() => {
      const onKey = e => e.key === 'Escape' && onClose();
      document.addEventListener('keydown', onKey);
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.removeEventListener('keydown', onKey);
        document.body.style.overflow = prevOverflow;
      };
    }, []);

    return ReactDOM.createPortal(html`
      <div class="contact-popup-overlay" onClick=${e => e.target === e.currentTarget && onClose()}>
        <div class="contact-popup" role="dialog" aria-modal="true" aria-label=${person.name}>
          <button class="contact-popup-close" onClick=${onClose}>✕</button>
          <${PersonPhoto} person=${person}/>
          <div class="contact-person-name">${person.name}</div>
          <div class="contact-person-role">${person.role}</div>
          <p class="contact-detail-text">${person.text}</p>
          <${ContactLinks} links=${person.links}/>
        </div>
      </div>`, document.body);
  }

  const PHONE_WIDTH = '(max-width: 600px)';

  /* ── Contact section ── */
  function ContactSection({ t }) {
    const [active, setActive] = useState(null); // null | 'dev' | 'admin'
    const [popup, setPopup]   = useState(null); // те саме, але у вікні на телефоні

    function choose(key) {
      if (window.matchMedia(PHONE_WIDTH).matches) setPopup(key);
      else setActive(a => a === key ? null : key);
    }

    const people = {
      dev: {
        name: t.contact_dev_name, role: t.contact_dev_role, text: t.contact_dev_text,
        photo: 'contacts/sasha.webp',
        links: [
          { key: 'email', cls: 'btn-email', icon: ICONS.email, label: t.contact_email, href: emailHref(t.contact_dev_name, 'alexhalus201006@gmail.com') },
          { key: 'tg',    cls: 'btn-tg',    icon: ICONS.tg,    label: t.contact_tg,    href: 'https://t.me/alexkhalus' },
          { key: 'wa',    cls: 'btn-wa',    icon: ICONS.wa,    label: t.contact_wa,    href: 'https://wa.me/13062808898' },
          { key: 'ig',    cls: 'btn-ig',    icon: ICONS.ig,    label: t.contact_ig,    href: 'https://www.instagram.com/oleksandr.khalus/' },
        ],
      },
      admin: {
        name: t.contact_admin_name, role: t.contact_admin_role, text: t.contact_admin_text,
        photo: 'contacts/valentyna.webp',
        links: [
          { key: 'tg',    cls: 'btn-tg',    icon: ICONS.tg,    label: t.contact_tg,    href: 'https://t.me/ValentynaKuz' },
          { key: 'wa',    cls: 'btn-wa',    icon: ICONS.wa,    label: t.contact_wa,    href: 'https://wa.me/16393840539' },
          { key: 'email', cls: 'btn-email', icon: ICONS.email, label: t.contact_email, href: emailHref(t.contact_admin_name, 'vvkuznietsova@gmail.com') },
        ],
      },
    };
    const selected = active ? people[active] : null;

    return html`
      <div class="page-section" id="contact">
        <div class="section-inner">
          <div class="contact-wrap">
            <span class="section-tag">${t.contact_tag}</span>
            <h2 class="section-title" dangerouslySetInnerHTML=${{ __html: t.contact_title }}></h2>
            <div class="section-line" style=${{ marginLeft: 'auto', marginRight: 'auto' }}></div>
            <p class="contact-desc">${t.contact_desc}</p>
            <p class="contact-hint">${t.contact_hint}</p>

            <div class="contact-people">
              ${['dev', 'admin'].map(key => html`
                <div class=${'contact-person-card' + (active === key ? ' is-active' : '')}
                     key=${key}
                     onClick=${() => choose(key)}>
                  <${PersonPhoto} person=${people[key]}/>
                  <div class="contact-person-name">${people[key].name}</div>
                  <div class="contact-person-role">${people[key].role}</div>
                </div>`)}
            </div>

            ${selected && html`
              <div class="contact-detail">
                <p class="contact-detail-text">${selected.text}</p>
                <${ContactLinks} links=${selected.links}/>
              </div>`}

            ${popup && html`<${ContactPopup} person=${people[popup]} onClose=${() => setPopup(null)}/>`}
          </div>
        </div>
      </div>`;
  }

  /* ── About Page ── */
  function AboutPage() {
    const { t } = Ctx();
    return html`
      <div>
        <${AboutSection} t=${t}/>
        <hr class="section-divider"/>
        <${LazySection} minHeight="460px">
          <${GallerySection} t=${t}/>
        <//>
        <hr class="section-divider"/>
        <${LazySection} minHeight="400px">
          <${VideosSection} t=${t}/>
        <//>
        <hr class="section-divider"/>
        <${LazySection} minHeight="350px">
          <${ContactSection} t=${t}/>
        <//>
      </div>`;
  }

  window.Pages = window.Pages || {};
  window.Pages.about = AboutPage;
  window.Pages.videos = VideosPage;
})();
