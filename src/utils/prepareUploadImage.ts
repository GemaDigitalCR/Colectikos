/**
 * Utilidad client-side para preparar fotografías desde celulares Android (incluyendo Samsung PWA,
 * Photo Picker content://, cámaras de 50MP/200MP y fotos HEIC/HEIF) e iPhone antes de mostrarlas
 * en PolaroidPhotoCropper.
 *
 * Estrategia resiliente de lectura (específica para bugs de Android 13/14/15 + PWA standalone):
 * 1. Intenta leer bytes con `file.arrayBuffer()`.
 * 2. Fallback: `FileReader.readAsArrayBuffer(file)`.
 * 3. Fallback: `FileReader.readAsDataURL(file)` -> decodificación directa en `<img>`.
 * 4. Fallback: `createImageBitmap(file)` -> dibujo en `<canvas>` -> JPEG en memoria.
 * 5. Fallback: `URL.createObjectURL(file)` -> `<img>` -> dibujo en `<canvas>` -> JPEG en memoria.
 */

export interface PreparedUploadImage {
  file: File;
  previewUrl: string;
  wasConvertedFromHeic: boolean;
}

export interface PrepareUploadImageOutput {
  result?: PreparedUploadImage;
  error?: string;
  isPermissionReadError?: boolean;
  debugInfo?: string;
}

const MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_PREVIEW_DIM = 2200;

function isHeicByNameOrType(file: File): boolean {
  const name = (file.name || '').toLowerCase();
  const type = (file.type || '').toLowerCase();
  return (
    name.endsWith('.heic') ||
    name.endsWith('.heif') ||
    type.includes('heic') ||
    type.includes('heif')
  );
}

function isHeicByMagicBytes(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const bytes = new Uint8Array(buffer, 0, Math.min(32, buffer.byteLength));
  const box = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (box !== 'ftyp') return false;
  const headerAscii = String.fromCharCode(...Array.from(bytes.slice(8)));
  return /(heic|heix|hevc|hevx|mif1|msf1|heim|heis|hevm|hevs)/i.test(headerAscii);
}

function readAsArrayBufferViaFileReader(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('FileReader did not return ArrayBuffer'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader ArrayBuffer error'));
    reader.readAsArrayBuffer(file);
  });
}

function readAsDataUrlViaFileReader(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('FileReader did not return DataURL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader DataURL error'));
    reader.readAsDataURL(file);
  });
}

function decodeImageSrc(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function decodeBlobInBrowser(blob: Blob): Promise<HTMLImageElement | null> {
  const url = URL.createObjectURL(blob);
  try {
    return await decodeImageSrc(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function renderSourceToJpegFile(
  source: HTMLImageElement | ImageBitmap,
  width: number,
  height: number,
  baseName: string
): Promise<File | null> {
  const maxSide = Math.max(width, height);
  const scale = maxSide > MAX_PREVIEW_DIM ? MAX_PREVIEW_DIM / maxSide : 1;
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetW, targetH);

  const jpegBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
  );
  if (!jpegBlob) return null;

  return new File([jpegBlob], `${baseName}.jpg`, { type: 'image/jpeg' });
}

async function downscaleIfNeeded(
  img: HTMLImageElement,
  originalBlob: Blob | null,
  baseName: string
): Promise<File | null> {
  const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
  if (
    originalBlob &&
    maxSide <= MAX_PREVIEW_DIM &&
    originalBlob.size <= 3 * 1024 * 1024 &&
    originalBlob.type.startsWith('image/') &&
    !originalBlob.type.includes('heic') &&
    !originalBlob.type.includes('heif')
  ) {
    const ext =
      originalBlob.type === 'image/png'
        ? 'png'
        : originalBlob.type === 'image/webp'
        ? 'webp'
        : 'jpg';
    return new File([originalBlob], `${baseName}.${ext}`, {
      type: originalBlob.type || 'image/jpeg',
    });
  }

  return renderSourceToJpegFile(img, img.naturalWidth, img.naturalHeight, baseName);
}

/**
 * Intenta leer el archivo con múltiples métodos por si Android PWA bloquea `arrayBuffer()`.
 */
async function tryReadFileBuffer(file: File): Promise<{ buffer: ArrayBuffer | null; errorName: string }> {
  let lastErrorName = '';

  // Método 1: File.arrayBuffer()
  try {
    const buf = await file.arrayBuffer();
    if (buf && buf.byteLength > 0) {
      return { buffer: buf, errorName: '' };
    }
  } catch (e: unknown) {
    lastErrorName = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  }

  // Método 2: FileReader.readAsArrayBuffer()
  try {
    const buf = await readAsArrayBufferViaFileReader(file);
    if (buf && buf.byteLength > 0) {
      return { buffer: buf, errorName: '' };
    }
  } catch (e: unknown) {
    lastErrorName = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  }

  return { buffer: null, errorName: lastErrorName };
}

export async function prepareUploadImage(
  rawFile: File,
  isEn = false
): Promise<PrepareUploadImageOutput> {
  if (!rawFile || rawFile.size === 0) {
    return {
      error: isEn
        ? 'The selected file is empty (0 bytes). If it is stored in Google Photos / Cloud, download it to your device first.'
        : 'El archivo seleccionado está vacío (0 bytes). Si la foto está en Google Fotos o la nube, descargala primero a tu celular.',
      isPermissionReadError: true,
      debugInfo: `empty-file | ${rawFile?.name || 'unnamed'} | ${rawFile?.size ?? 0}B | ${rawFile?.type || 'no-mime'}`,
    };
  }

  if (rawFile.size > MAX_INPUT_BYTES) {
    return {
      error: isEn
        ? 'The image exceeds 25 MB. Please choose a smaller photo.'
        : 'La fotografía pesa más de 25 MB. Por favor elegí una foto más liviana.',
    };
  }

  const cleanBaseName =
    (rawFile.name || 'photo')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_') || 'photo';

  const fileMetaDebug = `${rawFile.name || 'unnamed'} · ${Math.round(rawFile.size / 1024)}KB · ${rawFile.type || 'sin-tipo'}`;

  // 1. Intentar lectura a ArrayBuffer (arrayBuffer + FileReader fallback)
  const { buffer, errorName: bufferError } = await tryReadFileBuffer(rawFile);

  if (buffer) {
    const detectedHeic = isHeicByNameOrType(rawFile) || isHeicByMagicBytes(buffer);
    const looksLikeImage =
      detectedHeic ||
      rawFile.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(rawFile.name || '');

    if (!looksLikeImage) {
      return {
        error: isEn
          ? 'Please select a valid image file (JPG, PNG, WebP, or HEIC).'
          : 'Por favor seleccioná una imagen válida (JPG, PNG, WebP o HEIC).',
      };
    }

    let workingBlob: Blob = new Blob([buffer], {
      type: rawFile.type || (detectedHeic ? 'image/heic' : 'image/jpeg'),
    });
    let wasConvertedFromHeic = false;

    let decodedImg = await decodeBlobInBrowser(workingBlob);

    if (!decodedImg && detectedHeic) {
      try {
        const heic2anyMod = await import('heic2any');
        const heic2any = heic2anyMod.default || heic2anyMod;
        const converted = await heic2any({
          blob: workingBlob,
          toType: 'image/jpeg',
          quality: 0.9,
        });
        const outBlob = Array.isArray(converted) ? converted[0] : converted;
        if (outBlob instanceof Blob) {
          workingBlob = outBlob;
          wasConvertedFromHeic = true;
          decodedImg = await decodeBlobInBrowser(workingBlob);
        }
      } catch (convErr) {
        console.error('HEIC conversion failed:', convErr);
        return {
          error: isEn
            ? 'This HEIC photo could not be converted on your device. Try choosing a JPG photo or screenshot.'
            : 'No pudimos convertir esta foto HEIC en tu celular. Probá eligiendo una foto JPG o una captura.',
          debugInfo: `heic-fail | ${fileMetaDebug}`,
        };
      }
    }

    if (decodedImg) {
      const normalizedFile = await downscaleIfNeeded(decodedImg, workingBlob, cleanBaseName);
      if (normalizedFile) {
        return {
          result: {
            file: normalizedFile,
            previewUrl: URL.createObjectURL(normalizedFile),
            wasConvertedFromHeic,
          },
        };
      }
    }
  }

  // 2. Fallback para Android/PWA cuando arrayBuffer/FileReader(ArrayBuffer) falló:
  //    Probar FileReader.readAsDataURL -> <img> -> <canvas>
  try {
    const dataUrl = await readAsDataUrlViaFileReader(rawFile);
    const img = await decodeImageSrc(dataUrl);
    if (img) {
      const normalizedFile = await downscaleIfNeeded(img, null, cleanBaseName);
      if (normalizedFile) {
        return {
          result: {
            file: normalizedFile,
            previewUrl: URL.createObjectURL(normalizedFile),
            wasConvertedFromHeic: false,
          },
        };
      }
    }
  } catch {
    // Continuar al siguiente fallback
  }

  // 3. Fallback nativo C++ de Chromium: createImageBitmap(rawFile) -> <canvas>
  if (typeof window !== 'undefined' && typeof window.createImageBitmap === 'function') {
    try {
      const bitmap = await window.createImageBitmap(rawFile);
      try {
        const normalizedFile = await renderSourceToJpegFile(
          bitmap,
          bitmap.width,
          bitmap.height,
          cleanBaseName
        );
        if (normalizedFile) {
          return {
            result: {
              file: normalizedFile,
              previewUrl: URL.createObjectURL(normalizedFile),
              wasConvertedFromHeic: false,
            },
          };
        }
      } finally {
        bitmap.close();
      }
    } catch {
      // Continuar al último fallback
    }
  }

  // 4. Último fallback: ObjectURL directo -> <img> -> <canvas>
  try {
    const directUrl = URL.createObjectURL(rawFile);
    try {
      const img = await decodeImageSrc(directUrl);
      if (img) {
        const normalizedFile = await downscaleIfNeeded(img, null, cleanBaseName);
        if (normalizedFile) {
          return {
            result: {
              file: normalizedFile,
              previewUrl: URL.createObjectURL(normalizedFile),
              wasConvertedFromHeic: false,
            },
          };
        }
      }
    } finally {
      URL.revokeObjectURL(directUrl);
    }
  } catch {
    // Todos los métodos de lectura del OS fallaron
  }

  // Si llegamos aquí, el sistema operativo (típico bug de Android PWA / Photo Picker / foto en la nube)
  // bloqueó por completo el acceso de lectura al archivo seleccionado.
  return {
    error: isEn
      ? 'Android blocked reading this photo from the gallery picker. Tap "Choose from Files (Android alternative)" below or open Colectikos in Chrome.'
      : 'Tu celular bloqueó el acceso a esta foto desde el selector de galería. Tocá abajo "Elegir desde Archivos (opción Android)" o abrí Colectikos en Chrome.',
    isPermissionReadError: true,
    debugInfo: `${bufferError || 'unreadable-file'} | ${fileMetaDebug}`,
  };
}
