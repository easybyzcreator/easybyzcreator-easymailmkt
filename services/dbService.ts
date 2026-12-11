const DB_NAME = 'EasyMailMKT_Storage';
const STORE_NAME = 'app_data';
const STATE_KEY = 'main_state';
const DB_VERSION = 1;

export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const saveAppState = async (state: any): Promise<void> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(state, STATE_KEY);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error("Erro ao salvar no IndexedDB:", error);
  }
};

export const loadAppState = async (): Promise<any | null> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(STATE_KEY);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.error("Erro ao carregar do IndexedDB:", error);
    return null;
  }
};

/**
 * Lê arquivo de imagem ou GIF animado.
 * - GIFs animados são preservados intactos (sem passar por canvas, para manter a animação).
 * - Imagens estáticas muito grandes são redimensionadas suavemente para caber em e-mails e no Firestore.
 */
export const processMediaFile = (file: File): Promise<{ dataUrl: string; warning?: string }> => {
  return new Promise((resolve, reject) => {
    if (file.size > 2.5 * 1024 * 1024) {
      reject(new Error('O arquivo selecionado ultrapassa 2,5MB. Para GIFs ou artes maiores, recomendamos hospedar e colar a URL.'));
      return;
    }

    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    const reader = new FileReader();

    reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
    reader.onloadend = () => {
      const base64 = reader.result as string;

      if (isGif) {
        const warning = file.size > 650 * 1024
          ? 'GIF carregado! Como ele tem mais de 650KB, para sincronizar na nuvem recomendamos usar uma URL externa ou um GIF mais leve.'
          : undefined;
        resolve({ dataUrl: base64, warning });
        return;
      }

      // Se a imagem estática já for leve (< 350KB), mantém original (preserva transparência PNG perfeita)
      if (file.size <= 350 * 1024) {
        resolve({ dataUrl: base64 });
        return;
      }

      // Redimensiona imagem estática grande mantendo transparência em PNG ou comprimindo JPEG
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1000;
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: base64 });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const isPng = file.type === 'image/png';
        const compressed = isPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.84);
        resolve({ dataUrl: compressed });
      };
      img.onerror = () => resolve({ dataUrl: base64 });
      img.src = base64;
    };

    reader.readAsDataURL(file);
  });
};

/**
 * Recorta uma imagem estática para a proporção exata de largura (260px no e-mail, 2x retina = 520px)
 * e altura desejada, mantendo Topo, Centro ou Base — garantindo compatibilidade total com Gmail/Outlook.
 */
export const cropImageToHeight = (
  src: string,
  displayHeightPx: number,
  cropPosition: 'top' | 'center' | 'bottom' = 'center',
  displayWidthPx = 260
): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error('Nenhuma imagem selecionada.'));
      return;
    }
    if (src.startsWith('data:image/gif') || /\.gif(\?|$)/i.test(src)) {
      reject(new Error('GIF animado não pode ser recortado definitivamente sem perder a animação; o ajuste visual de altura já está ativo.'));
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const targetAspect = displayWidthPx / Math.max(60, displayHeightPx);
      const srcAspect = img.width / img.height;

      // Só precisa cortar verticalmente se a imagem for mais alta que o alvo; se for mais larga, mantém proporcional ou ajusta
      let sx = 0;
      let sy = 0;
      let sWidth = img.width;
      let sHeight = img.height;

      if (srcAspect < targetAspect) {
        // Imagem mais alta (retrato): corta topo/base
        sHeight = Math.round(img.width / targetAspect);
        if (cropPosition === 'top') {
          sy = 0;
        } else if (cropPosition === 'bottom') {
          sy = Math.max(0, img.height - sHeight);
        } else {
          sy = Math.max(0, Math.round((img.height - sHeight) / 2));
        }
      } else {
        // Imagem mais larga: corta laterais centralizadas
        sWidth = Math.round(img.height * targetAspect);
        sx = Math.max(0, Math.round((img.width - sWidth) / 2));
      }

      const outW = Math.min(sWidth, displayWidthPx * 2);
      const outH = Math.round(outW / targetAspect);

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Não foi possível iniciar o recorte.'));
        return;
      }

      try {
        ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, outW, outH);
        const isPng = src.startsWith('data:image/png') || /\.png(\?|$)/i.test(src);
        const cropped = isPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.88);
        resolve(cropped);
      } catch {
        reject(new Error('Esse link externo bloqueia recorte direto por segurança do servidor. O ajuste visual de altura continua ativo no preview!'));
      }
    };
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem para recorte (verifique se o link permite acesso).'));
    img.src = src;
  });
};

