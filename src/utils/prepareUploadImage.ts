/**
 * Utilidad client-side para preparar fotografías desde celulares Android (Samsung HEIC/HEIF,
 * cámaras de 50MP/200MP, URIs content://) e iPhone antes de mostrarlas en PolaroidPhotoCropper.
 *
 * Garantiza:
 * 1. Detección automática de HEIC/HEIF por extensión, MIME o bytes mágicos (`ftypheic`, `ftypmif1`, etc.).
 * 2. Conversión transparente HEIC -> JPEG en el navegador usando `heic2any` (carga dinámica).
 * 3. Lectura en memoria (evita pérdidas de permiso de `content://` en Chrome/Samsung Android).
 * 4. Reducción segura si la imagen excede 2400px para no saturar GPU móvil en `<canvas>`.
 */

export interface PreparedUploadImage {
  file: File;
  previewUrl: string;
  wasConvertedFromHeic: boolean;
}

const MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB (cámaras Samsung 50-200MP / iPhone 48MP)
const MAX_PREVIEW_DIM = 2200; // Máximo lado para preview/cropper en memoria móvil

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

async function isHeicByMagicBytes(buffer: ArrayBuffer): Promise<boolean> {
  if (buffer.byteLength < 12) return false;
  const bytes = new Uint8Array(buffer, 0, Math.min(32, buffer.byteLength));
  // ISO Base Media File Format: bytes 4..7 == "ftyp"
  const box = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (box !== 'ftyp') return false;
  const headerAscii = String.fromCharCode(...Array.from(bytes.slice(8)));
  return /(heic|heix|hevc|hevx|mif1|msf1|heim|heis|hevm|hevs)/i.test(headerAscii);
}

function canDecodeBlobInBrowser(blob: Blob): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function downscaleIfNeeded(img: HTMLImageElement, originalBlob: Blob, baseName: string): Promise<File> {
  const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
  // Si ya es liviana y de dimensiones razonables, conservarla como File en memoria
  if (maxSide <= MAX_PREVIEW_DIM && originalBlob.size <= 3 * 1024 * 1024 && originalBlob.type.startsWith('image/')) {
    const ext = originalBlob.type === 'image/png' ? 'png' : originalBlob.type === 'image/webp' ? 'webp' : 'jpg';
    return new File([originalBlob], `${baseName}.${ext}`, { type: originalBlob.type || 'image/jpeg' });
  }

  const scale = maxSide > MAX_PREVIEW_DIM ? MAX_PREVIEW_DIM / maxSide : 1;
  const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new File([originalBlob], `${baseName}.jpg`, { type: originalBlob.type || 'image/jpeg' });
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const jpegBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
  );
  if (!jpegBlob) {
    return new File([originalBlob], `${baseName}.jpg`, { type: originalBlob.type || 'image/jpeg' });
  }

  return new File([jpegBlob], `${baseName}.jpg`, { type: 'image/jpeg' });
}

export async function prepareUploadImage(
  rawFile: File,
  isEn = false
): Promise<{ result?: PreparedUploadImage; error?: string }> {
  if (!rawFile || rawFile.size === 0) {
    return {
      error: isEn
        ? 'The selected file is empty. Please pick another photo.'
        : 'El archivo seleccionado está vacío. Por favor elegí otra foto.',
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

  // Leer bytes completos en memoria para evitar fallos de permisos content:// en Android
  let buffer: ArrayBuffer;
  try {
    buffer = await rawFile.arrayBuffer();
  } catch {
    return {
      error: isEn
        ? 'Could not read the photo from your device. Try choosing it from your local gallery.'
        : 'No pudimos leer la foto desde tu celular. Intentá seleccionarla desde tu galería local.',
    };
  }

  const detectedHeic = isHeicByNameOrType(rawFile) || (await isHeicByMagicBytes(buffer));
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

  // Primero intentar decodificar directo (en Safari/iOS HEIC sí decodifica nativamente)
  let decodedImg = await canDecodeBlobInBrowser(workingBlob);

  // Si no decodificó (típico HEIC en Chrome/Samsung Android), convertir a JPEG en el cliente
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
        decodedImg = await canDecodeBlobInBrowser(workingBlob);
      }
    } catch (convErr) {
      console.error('HEIC conversion failed:', convErr);
      return {
        error: isEn
          ? 'This HEIC photo could not be converted on your device. Try saving/sharing it as JPG or taking a screenshot of it.'
          : 'No pudimos convertir esta foto en formato HEIC en tu celular. Intentá guardarla como JPG o subir una captura de la foto.',
      };
    }
  }

  if (!decodedImg) {
    return {
      error: isEn
        ? 'Your browser could not open this image format (e.g. RAW/HEIC). Please try a JPG or PNG photo.'
        : 'Tu navegador no pudo abrir este formato de foto (ej. RAW o HEIC incompatible). Probá con una foto en formato JPG o PNG.',
    };
  }

  // Reducir si es gigante (ej. Samsung 50MP/200MP) para que el recortador Polaroid sea fluido y rápido
  const normalizedFile = await downscaleIfNeeded(decodedImg, workingBlob, cleanBaseName);
  const previewUrl = URL.createObjectURL(normalizedFile);

  return {
    result: {
      file: normalizedFile,
      previewUrl,
      wasConvertedFromHeic,
    },
  };
}
