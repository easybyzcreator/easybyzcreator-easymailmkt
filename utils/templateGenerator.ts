import { AppState } from '../types';

export const generateEmailHtml = (state: AppState): string => {
  const { brands, activeBrandId, blocks, social, templateBgColor } = state;
  const brand = brands.find(b => b.id === activeBrandId) || brands[0];
  const activeFont = brand.customFont || brand.fontFamily;

  const formatFont = (font: string) => {
    const clean = (font || '').trim();
    if (!clean) return 'Arial, sans-serif';
    if (clean.includes(',') || clean.includes("'") || clean.includes('"')) return clean;
    return `'${clean}', Arial, sans-serif`;
  };

  const renderBlocks = () => {
    return blocks.map(block => {
      const textAlign = block.textAlign || 'left';
      const fontColor = block.fontColor || '#333333';
      const fontSize = block.fontSize || '16';
      const pTop = block.paddingTop ?? 20;
      const pBottom = block.paddingBottom ?? 20;
      const blockFont = formatFont(block.fontFamily || activeFont);

      const blockStyle = `font-family: ${blockFont}; color: ${fontColor}; font-size: ${fontSize}px; text-align: ${textAlign}; line-height: 1.6; margin: 0;`;

      switch (block.type) {
        case 'text':
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; text-align: ${textAlign}; font-family: ${blockFont};">
              ${block.title ? `<h2 style="font-family: ${blockFont}; color: ${brand.primaryColor}; margin: 0 0 10px 0; font-size: 22px; text-align: ${textAlign}; line-height: 1.25;">${block.title}</h2>` : ''}
              <p style="${blockStyle} white-space: pre-wrap;">${block.content || ''}</p>
            </div>
          `;

        case 'image': {
          const isHorizontal = block.aspectRatio === '16:9' || block.aspectRatio === '4:3';
          const imgRadius = block.imageCutout ? '0px' : '12px';
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; text-align: center; font-family: ${blockFont};">
              ${block.url ? `<img src="${block.url}" width="520" alt="${block.altText || ''}" style="width: 100%; max-width: 100%; height: auto; border-radius: ${imgRadius}; display: block; margin: 0 auto; border: 0; ${isHorizontal ? 'aspect-ratio: ' + (block.aspectRatio?.replace(':', ' / ')) + ';' : ''}">` : ''}
              ${block.caption ? `<div style="font-family: ${blockFont}; font-size: 11px; color: #777777; margin-top: 8px; text-align: center;">${block.caption}</div>` : ''}
            </div>
          `;
        }

        case 'button': {
          const btnBg = block.ctaBgColor || block.bgColor || brand.secondaryColor;
          const btnText = block.ctaTextColor || '#ffffff';
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; text-align: ${textAlign}; font-family: ${blockFont};">
              <a href="${block.url || '#'}" target="_blank" style="font-family: ${blockFont}; background-color: ${btnBg}; color: ${btnText}; padding: 15px 32px; text-decoration: none; font-weight: bold; border-radius: 8px; display: inline-block; font-size: ${fontSize}px;">
                ${block.buttonText || 'Clique Aqui'}
              </a>
            </div>
          `;
        }

        case 'list':
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; text-align: ${textAlign}; font-family: ${blockFont};">
              ${block.title ? `<h2 style="font-family: ${blockFont}; color: ${brand.primaryColor}; margin: 0 0 15px 0; font-size: 20px; text-align: ${textAlign};">${block.title}</h2>` : ''}
              <ul style="padding: 0; margin: 0; list-style-type: none; ${blockStyle}">
                ${(block.items || []).map((item, idx) => `
                  <li style="margin-bottom: 10px; text-align: ${textAlign}; font-family: ${blockFont};">
                    <strong style="color: ${brand.primaryColor};">${idx + 1}.</strong> ${item}
                  </li>
                `).join('')}
              </ul>
            </div>
          `;

        case 'quote':
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; font-family: ${blockFont};">
              <div style="text-align: center; border-left: 4px solid ${brand.primaryColor}; background-color: rgba(0,0,0,0.03); padding: 20px; border-radius: 0 12px 12px 0;">
                <p style="font-family: ${blockFont}; font-size: ${fontSize || 18}px; font-style: italic; color: ${fontColor}; margin: 0; line-height: 1.4; text-align: center;">
                  "${block.content || ''}"
                </p>
                ${block.title ? `<p style="font-family: ${blockFont}; margin: 10px 0 0 0; font-weight: bold; font-size: 14px; color: ${brand.primaryColor}; text-align: center;">— ${block.title}</p>` : ''}
              </div>
            </div>
          `;

        case 'imageText': {
          const isLeft = block.imagePosition !== 'right';
          const imgRadius = block.imageCutout ? '0px' : '10px';
          const imgHtml = block.url
            ? `<img src="${block.url}" width="260" alt="${block.altText || ''}" style="width: 100%; max-width: 260px; height: auto; border-radius: ${imgRadius}; display: block; margin: 0 auto; object-fit: cover; border: 0;">`
            : `<div style="width: 100%; max-width: 260px; height: 160px; background: #eeeeee; border: 2px dashed #cccccc; border-radius: 10px; margin: 0 auto; display: flex; align-items: center; justify-content: center; color: #999999; font-size: 10px; font-family: sans-serif;">IMAGEM / GIF</div>`;

          const textHtml = `
            <div style="padding: 10px 15px; text-align: ${textAlign}; box-sizing: border-box; font-family: ${blockFont};">
              ${block.title ? `<h3 style="font-family: ${blockFont}; color: ${brand.primaryColor}; margin: 0 0 8px 0; font-size: 18px; text-align: ${textAlign}; font-weight: bold;">${block.title}</h3>` : ''}
              <p style="${blockStyle} white-space: pre-wrap;">${block.content || ''}</p>
            </div>
          `;

          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; width: 100%;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" dir="${isLeft ? 'ltr' : 'rtl'}" style="border-collapse: collapse; width: 100% !important;">
                <tr>
                  <td width="50%" align="center" valign="middle" class="column" style="width: 50%; padding: 0; display: table-cell;">
                    <div dir="ltr">${imgHtml}</div>
                  </td>
                  <td width="50%" align="center" valign="middle" class="column" style="width: 50%; padding: 0; display: table-cell;">
                    <div dir="ltr">${textHtml}</div>
                  </td>
                </tr>
              </table>
            </div>
          `;
        }

        case 'card': {
          const cardBg = block.bgColor || '#FFE066';
          const cardText = block.fontColor || '#14261C';
          const bStyle = block.borderStyle || 'none';
          const bColor = block.borderColor || '#14261C';
          const borderCss = bStyle === 'none' ? 'none' : `2px ${bStyle} ${bColor}`;
          const radius = block.borderRadius ?? 22;
          const imgPos = block.imagePosition || 'top';
          const imgRadius = block.imageCutout ? '0px' : '14px';

          const badgeHtml = block.badgeText
            ? `<div style="margin-bottom: 14px; text-align: ${textAlign}; font-family: ${blockFont};">
                 <span style="font-family: ${blockFont}; display: inline-block; background-color: ${block.badgeBgColor || '#D9480F'}; color: ${block.badgeTextColor || '#FFFFFF'}; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; padding: 6px 14px; border-radius: 999px;">
                   ${block.badgeText}
                 </span>
               </div>`
            : '';

          const highlightHtml = block.highlightText
            ? `<div style="font-family: ${blockFont}; font-size: 36px; font-weight: 900; line-height: 1.05; letter-spacing: -0.02em; color: ${cardText}; margin: 0 0 10px 0; text-align: ${textAlign};">
                 ${block.highlightText}
               </div>`
            : '';

          const titleHtml = block.title
            ? `<h2 style="font-family: ${blockFont}; font-size: 22px; font-weight: 800; line-height: 1.2; color: ${cardText}; margin: 0 0 10px 0; text-align: ${textAlign};">
                 ${block.title}
               </h2>`
            : '';

          const contentHtml = block.content
            ? `<p style="font-family: ${blockFont}; font-size: ${fontSize}px; line-height: 1.55; color: ${cardText}; margin: 0; text-align: ${textAlign}; white-space: pre-wrap;">${block.content}</p>`
            : '';

          const ctaHtml = block.ctaText
            ? `<div style="margin-top: 18px; text-align: ${textAlign}; font-family: ${blockFont};">
                 <a href="${block.ctaUrl || '#'}" target="_blank" style="font-family: ${blockFont}; display: inline-block; background-color: ${block.ctaBgColor || '#14261C'}; color: ${block.ctaTextColor || '#FFFFFF'}; padding: 12px 24px; border-radius: 999px; text-decoration: none; font-weight: 800; font-size: 13px;">
                   ${block.ctaText}
                 </a>
               </div>`
            : '';

          const cardImgHtml = block.url
            ? `<img src="${block.url}" alt="${block.altText || ''}" style="width: 100%; max-width: ${imgPos === 'left' || imgPos === 'right' ? '220px' : '460px'}; height: auto; border-radius: ${imgRadius}; display: block; margin: 0 auto; border: 0;">`
            : '';

          let innerCardHtml = '';
          if (block.url && (imgPos === 'left' || imgPos === 'right')) {
            const isLeft = imgPos === 'left';
            innerCardHtml = `
              <table border="0" cellpadding="0" cellspacing="0" width="100%" dir="${isLeft ? 'ltr' : 'rtl'}" style="border-collapse: collapse;">
                <tr>
                  <td width="42%" valign="middle" align="center" class="column" style="width: 42%; padding: 6px;">
                    <div dir="ltr">${cardImgHtml}</div>
                  </td>
                  <td width="58%" valign="middle" class="column" style="width: 58%; padding: 8px 12px;">
                    <div dir="ltr">
                      ${badgeHtml}
                      ${highlightHtml}
                      ${titleHtml}
                      ${contentHtml}
                      ${ctaHtml}
                    </div>
                  </td>
                </tr>
              </table>
            `;
          } else {
            innerCardHtml = `
              ${imgPos === 'top' && cardImgHtml ? `<div style="margin-bottom: 18px; text-align: center;">${cardImgHtml}</div>` : ''}
              ${badgeHtml}
              ${highlightHtml}
              ${titleHtml}
              ${contentHtml}
              ${imgPos === 'bottom' && cardImgHtml ? `<div style="margin-top: 18px; text-align: center;">${cardImgHtml}</div>` : ''}
              ${ctaHtml}
            `;
          }

          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse: separate; width: 100%;">
                <tr>
                  <td style="background-color: ${cardBg}; border: ${borderCss}; border-radius: ${radius}px; padding: 26px 24px; font-family: ${blockFont};">
                    ${innerCardHtml}
                  </td>
                </tr>
              </table>
            </div>
          `;
        }

        case 'cardsGrid': {
          const items = (block.gridItems || []).slice(0, block.gridColumns === 2 ? 2 : 3);
          const colCount = items.length || 1;
          const colWidth = Math.floor(100 / colCount);
          const containerBg = block.bgColor || 'transparent';
          const containerRadius = block.borderRadius ?? 22;
          const hasContainerBg = containerBg !== 'transparent';

          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; font-family: ${blockFont};">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: ${containerBg}; border-radius: ${containerRadius}px; border-collapse: separate;">
                <tr>
                  <td style="padding: ${hasContainerBg ? '24px 14px' : '0'}; font-family: ${blockFont};">
                    ${block.title ? `<h2 style="font-family: ${blockFont}; color: ${block.fontColor || '#FFFFFF'}; margin: 0 0 6px 0; font-size: 24px; font-weight: 900; text-align: center;">${block.title}</h2>` : ''}
                    ${block.content ? `<p style="font-family: ${blockFont}; color: ${block.fontColor || '#FFFFFF'}; margin: 0 0 18px 0; font-size: 13px; text-align: center; opacity: 0.9;">${block.content}</p>` : ''}
                    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="border-collapse: collapse;">
                      <tr>
                        ${items.map(item => `
                          <td width="${colWidth}%" valign="top" class="column" style="width: ${colWidth}%; padding: 6px;">
                            <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: ${item.bgColor || '#FF2E1F'}; border-radius: 16px; border-collapse: separate;">
                              <tr>
                                <td align="center" style="padding: 16px 12px; text-align: center; font-family: ${blockFont};">
                                  ${item.imageUrl ? `<img src="${item.imageUrl}" alt="${item.title || ''}" style="width: 100%; max-width: 130px; height: auto; border-radius: 999px; display: block; margin: 0 auto 12px auto; border: 0;">` : ''}
                                  <div style="font-family: ${blockFont}; font-size: 15px; font-weight: 900; line-height: 1.2; color: ${item.textColor || '#FFFFFF'}; margin-bottom: ${item.subtitle ? '4px' : '0'};">
                                    ${item.linkUrl ? `<a href="${item.linkUrl}" target="_blank" style="color: ${item.textColor || '#FFFFFF'}; text-decoration: none; font-family: ${blockFont};">${item.title}</a>` : item.title}
                                  </div>
                                  ${item.subtitle ? `<div style="font-family: ${blockFont}; font-size: 11px; color: ${item.textColor || '#FFFFFF'}; opacity: 0.85;">${item.subtitle}</div>` : ''}
                                </td>
                              </tr>
                            </table>
                          </td>
                        `).join('')}
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </div>
          `;
        }

        default:
          return '';
      }
    }).join('');
  };

  const renderSocial = () => {
    const formatSocialHref = (id: string, raw: string) => {
      const val = raw.trim();
      if (val.startsWith('http://') || val.startsWith('https://')) return val;
      if (id === 'whatsapp') {
        const digits = val.replace(/\D/g, '');
        if (digits.length >= 8 && /^[+\d\s().-]+$/.test(val)) {
          return `https://wa.me/${digits}`;
        }
      }
      return `https://${val}`;
    };

    const activeLinks = [
      { id: 'instagram', url: social.instagram, icon: 'https://img.icons8.com/ios-filled/50/ffffff/instagram-new.png' },
      { id: 'facebook', url: social.facebook, icon: 'https://img.icons8.com/ios-filled/50/ffffff/facebook-new.png' },
      { id: 'tiktok', url: social.tiktok, icon: 'https://img.icons8.com/ios-filled/50/ffffff/tiktok.png' },
      { id: 'whatsapp', url: social.whatsapp || '', icon: 'https://img.icons8.com/ios-filled/50/ffffff/whatsapp--v1.png' },
      { id: 'youtube', url: social.youtube || '', icon: 'https://img.icons8.com/ios-filled/50/ffffff/youtube-play.png' },
      { id: 'linkedin', url: social.linkedin || '', icon: 'https://img.icons8.com/ios-filled/50/ffffff/linkedin.png' },
      { id: 'spotify', url: social.spotify || '', icon: 'https://img.icons8.com/ios-filled/50/ffffff/spotify.png' },
      { id: 'website', url: social.website, icon: 'https://img.icons8.com/ios-filled/50/ffffff/domain.png' }
    ].filter(link => link.url && link.url.trim() !== '');

    if (activeLinks.length === 0) return '';

    return `
      <div style="padding: 30px 0; border-top: 1px solid rgba(0,0,0,0.05); margin-top: 30px; text-align: center;">
        <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
          <tr>
            ${activeLinks.map(link => `
              <td style="padding: 0 6px;">
                <a href="${formatSocialHref(link.id, link.url)}" target="_blank" style="text-decoration: none; display: block;">
                  <div style="background-color: ${brand.primaryColor}; border-radius: 12px; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td align="center" style="padding: 10px;">
                          <img src="${link.icon}" width="24" height="24" alt="${link.id}" style="display: block; border: 0;">
                        </td>
                      </tr>
                    </table>
                  </div>
                </a>
              </td>
            `).join('')}
          </tr>
        </table>
      </div>
    `;
  };

  const isStaticBanner = brand.headerType === 'banner';
  const isGifBanner = brand.headerType === 'bannerGif';
  const isBanner = isStaticBanner || isGifBanner;
  const activeBannerUrl = isGifBanner
    ? (brand.bannerGifUrl || brand.bannerUrl || '')
    : isStaticBanner
    ? (brand.bannerUrl || '')
    : '';
  const logoW = Math.min(480, Math.max(60, brand.logoWidth || 160));
  const brandFontStack = formatFont(activeFont);

  const emailCss = `
    body { margin: 0; padding: 0; font-family: ${brandFontStack}; background-color: ${templateBgColor} !important; }
    .container { width: 100%; max-width: 600px; margin: 0 auto; background-color: ${templateBgColor}; border-radius: 8px; overflow: hidden; }
    .header { padding: ${isBanner ? '0' : '40px 30px'}; text-align: center; }
    .header-content { padding: 40px 30px; }
    .logo { width: ${logoW}px; max-width: 100%; height: auto; margin-bottom: 12px; display: inline-block; }
    .banner { width: 100%; display: block; border: 0; }
    .slogan { font-size: 11px; color: #777777; font-weight: 500; letter-spacing: 0.15em; text-transform: uppercase; }
    .content { padding: 20px 32px; }
    .separator-line {
      width: 50px;
      height: 2px;
      background-color: ${brand.primaryColor};
      margin: 20px auto 0;
      border-radius: 2px;
    }
    .footer { padding: 36px 30px; font-size: 12px; color: #999999; text-align: center; background-color: rgba(0,0,0,0.01); line-height: 1.6; }

    @media only screen and (max-width: 520px) {
      .container { width: 100% !important; margin: 0 !important; border-radius: 0 !important; }
      .content { padding: 16px !important; }
      .column {
        width: 100% !important;
        display: block !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
      }
      .column img {
        max-width: 100% !important;
        height: auto !important;
      }
    }
  `;

  const emailBody = `
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: ${templateBgColor};">
    <tr>
      <td align="center" style="padding: 32px 0;">
        <div class="container">
          <div class="header">
            ${isBanner && activeBannerUrl ?
              `<img src="${activeBannerUrl}" alt="${brand.name}" class="banner">` :
              `<div class="header-content">
                ${brand.logoUrl ? `<img src="${brand.logoUrl}" width="${logoW}" alt="${brand.name}" class="logo" style="width: ${logoW}px; max-width: 100%; height: auto; margin-bottom: 12px;">` : `<h1 style="color: ${brand.primaryColor}; margin:0; font-size: 28px;">${brand.name}</h1>`}
                ${brand.slogan ? `<div class="slogan">${brand.slogan}</div>` : ''}
                <div class="separator-line"></div>
              </div>`
            }
          </div>
          <div class="content">
            ${renderBlocks()}
            ${renderSocial()}
          </div>
          <div class="footer">
            © ${new Date().getFullYear()} ${brand.name}. Todos os direitos reservados.<br>
            Você está recebendo este e-mail por ser cliente VIP.
          </div>
        </div>
      </td>
    </tr>
  </table>
  `;

  const googleFontsLink = `<link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400&family=Merriweather:wght@400;700&family=Montserrat:wght@400;600;700;800&family=Open+Sans:wght@400;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Poppins:wght@400;600;700;800&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet">`;

  return `
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  ${googleFontsLink}
  <style id="email-style">${emailCss}</style>
</head>
<body style="background-color: ${templateBgColor};">
  ${emailBody}
</body>
</html>
  `.trim();
};

export const generatePreviewParts = (state: AppState) => {
  const full = generateEmailHtml(state);
  const styleMatch = full.match(/<style id="email-style">([\s\S]*?)<\/style>/);
  const bodyMatch = full.match(/<body[^>]*>([\s\S]*?)<\/body>/);
  return {
    css: styleMatch ? styleMatch[1] : '',
    bodyHtml: bodyMatch ? bodyMatch[1] : '',
    bgColor: state.templateBgColor
  };
};

export const generatePreviewShellHtml = (state: AppState): string => {
  const { css, bodyHtml, bgColor } = generatePreviewParts(state);
  return `
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400&family=Merriweather:wght@400;700&family=Montserrat:wght@400;600;700;800&family=Open+Sans:wght@400;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Poppins:wght@400;600;700;800&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet">
  <style id="email-style">${css}</style>
  <style>
    [id^="block-"] { cursor: pointer; transition: outline 0.15s ease; border-radius: 8px; }
    [id^="block-"]:hover { outline: 2px dashed rgba(0, 207, 255, 0.55); outline-offset: 4px; }
    [id^="block-"].preview-active-block { outline: 2px solid #00E6A8; outline-offset: 4px; }
  </style>
</head>
<body style="background-color: ${bgColor};">
  <div id="email-preview-root">${bodyHtml}</div>
  <script>
    (function() {
      let activeId = null;
      function applyHighlight(id) {
        activeId = id;
        document.querySelectorAll('.preview-active-block').forEach(el => el.classList.remove('preview-active-block'));
        if (id) {
          const target = document.getElementById('block-' + id);
          if (target) target.classList.add('preview-active-block');
        }
      }

      document.addEventListener('click', function(e) {
        const blockEl = e.target && e.target.closest ? e.target.closest('[id^="block-"]') : null;
        if (blockEl) {
          e.preventDefault();
          const blockId = blockEl.id.replace('block-', '');
          applyHighlight(blockId);
          window.parent.postMessage({ type: 'PREVIEW_BLOCK_CLICKED', id: blockId }, '*');
        }
      });

      window.addEventListener('message', function(event) {
        const data = event.data || {};
        if (data.type === 'UPDATE_PREVIEW') {
          const styleEl = document.getElementById('email-style');
          const rootEl = document.getElementById('email-preview-root');
          if (styleEl && typeof data.css === 'string') styleEl.textContent = data.css;
          if (rootEl && typeof data.bodyHtml === 'string') rootEl.innerHTML = data.bodyHtml;
          if (typeof data.bgColor === 'string') document.body.style.backgroundColor = data.bgColor;
          if (activeId) applyHighlight(activeId);
        } else if (data.type === 'SCROLL_TO_BLOCK') {
          applyHighlight(data.id);
          const el = document.getElementById('block-' + data.id);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      });
    })();
  </script>
</body>
</html>
  `.trim();
};
