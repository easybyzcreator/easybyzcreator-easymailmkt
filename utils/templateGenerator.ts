
import { AppState } from '../types';

export const generateEmailHtml = (state: AppState): string => {
  const { brands, activeBrandId, blocks, social, templateBgColor } = state;
  const brand = brands.find(b => b.id === activeBrandId) || brands[0];
  const activeFont = brand.customFont || brand.fontFamily;

  const renderBlocks = () => {
    return blocks.map(block => {
      const textAlign = block.textAlign || 'left';
      const fontColor = block.fontColor || '#333333';
      const fontSize = block.fontSize || '16';
      const pTop = block.paddingTop ?? 20;
      const pBottom = block.paddingBottom ?? 20;
      
      const blockStyle = `color: ${fontColor}; font-size: ${fontSize}px; text-align: ${textAlign}; line-height: 1.6; margin: 0;`;

      switch (block.type) {
        case 'text':
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; text-align: ${textAlign};">
              ${block.title ? `<h2 style="color: ${brand.primaryColor}; margin-bottom: 10px; font-size: 22px; text-align: ${textAlign};">${block.title}</h2>` : ''}
              <p style="${blockStyle} white-space: pre-wrap;">${block.content}</p>
            </div>
          `;
        case 'image':
          const isHorizontal = block.aspectRatio === '16:9' || block.aspectRatio === '4:3';
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; text-align: center;">
              ${block.url ? `<img src="${block.url}" width="520" alt="${block.altText || ''}" style="width: 100%; max-width: 100%; height: auto; border-radius: 8px; display: block; margin: 0 auto; ${isHorizontal ? 'aspect-ratio: ' + (block.aspectRatio?.replace(':', ' / ')) + ';' : ''}">` : ''}
              ${block.caption ? `<div style="font-size: 11px; color: #777777; margin-top: 8px; text-align: center;">${block.caption}</div>` : ''}
            </div>
          `;
        case 'button':
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; text-align: ${textAlign};">
              <a href="${block.url}" style="background-color: ${brand.secondaryColor}; color: #ffffff; padding: 15px 30px; text-decoration: none; font-weight: bold; border-radius: 5px; display: inline-block;">
                ${block.buttonText}
              </a>
            </div>
          `;
        case 'list':
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; text-align: ${textAlign};">
              ${block.title ? `<h2 style="color: ${brand.primaryColor}; margin-bottom: 15px; font-size: 20px; text-align: ${textAlign};">${block.title}</h2>` : ''}
              <ul style="padding: 0; margin: 0; list-style-type: none; ${blockStyle}">
                ${(block.items || []).map((item, idx) => `
                  <li style="margin-bottom: 10px; text-align: ${textAlign};">
                    <strong style="color: ${brand.primaryColor};">${idx + 1}.</strong> ${item}
                  </li>
                `).join('')}
              </ul>
            </div>
          `;
        case 'quote':
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0;">
              <div style="text-align: center; border-left: 4px solid ${brand.primaryColor}; background-color: rgba(0,0,0,0.03); padding: 20px;">
                <p style="font-size: 18px; font-style: italic; color: inherit; margin: 0; line-height: 1.4; opacity: 0.8; text-align: center;">
                  "${block.content}"
                </p>
                ${block.title ? `<p style="margin-top: 10px; font-weight: bold; font-size: 14px; color: ${brand.primaryColor}; text-align: center;">— ${block.title}</p>` : ''}
              </div>
            </div>
          `;
        case 'imageText':
          const isLeft = block.imagePosition === 'left';
          // Placeholder ou Imagem real
          const imgHtml = block.url 
            ? `<img src="${block.url}" width="260" alt="" style="width: 100%; max-width: 260px; height: auto; border-radius: 8px; display: block; margin: 0 auto; object-fit: cover;">` 
            : `<div style="width: 100%; max-width: 260px; height: 160px; background: #eeeeee; border: 2px dashed #cccccc; border-radius: 8px; margin: 0 auto; display: flex; align-items: center; justify-content: center; color: #999999; font-size: 10px; font-family: sans-serif;">IMAGEM</div>`;
          
          const textHtml = `
            <div style="padding: 10px 15px; text-align: ${textAlign}; box-sizing: border-box;">
              ${block.title ? `<h3 style="color: ${brand.primaryColor}; margin-bottom: 8px; font-size: 18px; text-align: ${textAlign}; margin-top: 0; font-weight: bold;">${block.title}</h3>` : ''}
              <p style="${blockStyle}">${block.content}</p>
            </div>
          `;
          
          return `
            <div id="block-${block.id}" style="padding: ${pTop}px 0 ${pBottom}px 0; width: 100%;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%" dir="${isLeft ? 'ltr' : 'rtl'}" style="border-collapse: collapse; width: 100% !important;">
                <tr>
                  <!-- Coluna 1: Sempre a imagem no código (topo no mobile) -->
                  <td width="50%" align="center" valign="top" class="column" style="width: 50%; padding: 0; display: table-cell;">
                    <div dir="ltr">${imgHtml}</div>
                  </td>
                  <!-- Coluna 2: Texto -->
                  <td width="50%" align="center" valign="top" class="column" style="width: 50%; padding: 0; display: table-cell;">
                    <div dir="ltr">${textHtml}</div>
                  </td>
                </tr>
              </table>
            </div>
          `;
        default:
          return '';
      }
    }).join('');
  };

  const renderSocial = () => {
    const activeLinks = [
      { id: 'instagram', url: social.instagram, icon: 'https://img.icons8.com/ios-filled/50/ffffff/instagram-new.png' },
      { id: 'facebook', url: social.facebook, icon: 'https://img.icons8.com/ios-filled/50/ffffff/facebook-new.png' },
      { id: 'tiktok', url: social.tiktok, icon: 'https://img.icons8.com/ios-filled/50/ffffff/tiktok.png' },
      { id: 'website', url: social.website, icon: 'https://img.icons8.com/ios-filled/50/ffffff/domain.png' }
    ].filter(link => link.url && link.url.trim() !== '');

    if (activeLinks.length === 0) return '';

    return `
      <div style="padding: 30px 0; border-top: 1px solid rgba(0,0,0,0.05); margin-top: 30px; text-align: center;">
        <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
          <tr>
            ${activeLinks.map(link => `
              <td style="padding: 0 6px;">
                <a href="${link.url.startsWith('http') ? link.url : 'https://' + link.url}" target="_blank" style="text-decoration: none; display: block;">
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

  const isBanner = brand.headerType === 'banner';

  return `
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width">
  <style>
    body { margin: 0; padding: 0; font-family: ${activeFont}, Arial, sans-serif; background-color: ${templateBgColor} !important; }
    .container { width: 100%; max-width: 600px; margin: 0 auto; background-color: ${templateBgColor}; border-radius: 8px; overflow: hidden; }
    .header { padding: ${isBanner ? '0' : '40px 30px'}; text-align: center; }
    .header-content { padding: 40px 30px; }
    .logo { max-width: 160px; height: auto; margin-bottom: 12px; }
    .banner { width: 100%; display: block; border: 0; }
    .slogan { font-size: 11px; color: #777777; font-weight: 500; letter-spacing: 0.15em; text-transform: uppercase; }
    .content { padding: 20px 40px; }
    .separator-line { 
      width: 50px; 
      height: 2px; 
      background-color: ${brand.primaryColor}; 
      margin: 20px auto 0; 
      border-radius: 2px;
    }
    .footer { padding: 40px 30px; font-size: 12px; color: #999999; text-align: center; background-color: rgba(0,0,0,0.01); line-height: 1.6; }
    
    /* Regras de Empilhamento apenas para telas pequenas de verdade (Mobile) */
    @media only screen and (max-width: 520px) {
      .container { width: 100% !important; margin: 0 !important; border-radius: 0 !important; }
      .content { padding: 20px !important; }
      .column { 
        width: 100% !important; 
        display: block !important; 
        max-width: 100% !important;
        box-sizing: border-box !important;
      }
      .column img { 
        width: 100% !important; 
        max-width: 100% !important; 
        height: auto !important; 
      }
    }
  </style>
  <script>
    window.addEventListener('message', (event) => {
      if (event.data.type === 'SCROLL_TO_BLOCK') {
        const el = document.getElementById('block-' + event.data.id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    });
  </script>
</head>
<body style="background-color: ${templateBgColor};">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: ${templateBgColor};">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <div class="container">
          <div class="header">
            ${isBanner && brand.bannerUrl ? 
              `<img src="${brand.bannerUrl}" alt="${brand.name}" class="banner">` : 
              `<div class="header-content">
                ${brand.logoUrl ? `<img src="${brand.logoUrl}" alt="${brand.name}" class="logo">` : `<h1 style="color: ${brand.primaryColor}; margin:0; font-size: 28px;">${brand.name}</h1>`}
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
</body>
</html>
  `.trim();
};
