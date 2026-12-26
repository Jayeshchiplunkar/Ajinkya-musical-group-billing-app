import type { BillRecord, GroupProfile } from '../types.ts';
import {
  computeBillTotals,
  formatDateTime,
  formatINR,
  formatShortDate,
  getStatusLabel,
} from './format.ts';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  if (!text) return [];
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawDefaultMedallion(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  // Outer gold bezel
  const goldGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  goldGrad.addColorStop(0, '#F9DF7B');
  goldGrad.addColorStop(0.5, '#D4A017');
  goldGrad.addColorStop(1, '#9C6E08');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad;
  ctx.fill();

  // Dark teal inner band
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
  ctx.fillStyle = '#003847';
  ctx.fill();

  // Dashed gold ring
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#E5B82E';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);

  // Radial peacock-teal face
  const tealGrad = ctx.createRadialGradient(cx, cy - r * 0.08, r * 0.05, cx, cy, r * 0.8);
  tealGrad.addColorStop(0, '#05A4CC');
  tealGrad.addColorStop(0.55, '#006A84');
  tealGrad.addColorStop(1, '#002D38');
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.79, 0, Math.PI * 2);
  ctx.fillStyle = tealGrad;
  ctx.fill();

  // Crimson crown mark
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.38, cy - r * 0.2);
  ctx.quadraticCurveTo(cx - r * 0.27, cy - r * 0.38, cx - r * 0.24, cy - r * 0.41);
  ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.35, cx - r * 0.1, cy - r * 0.2);
  ctx.closePath();
  ctx.fillStyle = '#D62828';
  ctx.fill();

  // Group text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(r * 0.37)}px "Noto Sans Devanagari", sans-serif`;
  ctx.fillStyle = '#F2CF5B';
  ctx.strokeStyle = '#001F28';
  ctx.lineWidth = 3;
  ctx.strokeText('अजिंक्य', cx, cy + r * 0.02);
  ctx.fillText('अजिंक्य', cx, cy + r * 0.02);

  ctx.font = `700 ${Math.round(r * 0.16)}px "Noto Sans Devanagari", sans-serif`;
  ctx.fillStyle = '#F9DF7B';
  ctx.fillText('म्युझिकल ग्रुप', cx, cy + r * 0.28);
  ctx.font = `700 ${Math.round(r * 0.15)}px "Noto Sans Devanagari", sans-serif`;
  ctx.fillStyle = '#E5B82E';
  ctx.fillText('भायखळा', cx, cy + r * 0.46);
  ctx.restore();
}

/**
 * Generates a crisp high-resolution PNG Blob of the complete bill so users on
 * iPhone, Android, and desktop can download or directly share an image on WhatsApp.
 */
export async function generateBillPngBlob(
  bill: BillRecord,
  profile: GroupProfile,
): Promise<Blob> {
  const width = 1080;
  const pad = 48;
  const mr = bill.language === 'mr';
  const totals = computeBillTotals(bill);

  // Use a scratch canvas to measure dynamic height first
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = width;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d')!;

  const leftColW = 590;
  let setupHeight = 56;
  for (const item of bill.items) {
    if (item.kind === 'text') {
      mctx.font = '600 19px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
      const titleLines = wrapText(mctx, item.title || '', leftColW - 36);
      mctx.font = '400 16px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
      const descLines = wrapText(mctx, item.description || '', leftColW - 36);
      setupHeight += 24 + titleLines.length * 24 + descLines.length * 21;
    } else {
      mctx.font = '600 20px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
      const titleLines = wrapText(mctx, item.title || '', leftColW - 44);
      mctx.font = '400 16px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
      const descLines = wrapText(mctx, item.description || '', leftColW - 44);
      setupHeight += 24 + titleLines.length * 26 + descLines.length * 22;
    }
  }

  const rightSummaryHeight = 320 + bill.extraCharges.filter((e) => e.label && e.amount > 0).length * 36;
  const bodyHeight = Math.max(setupHeight, rightSummaryHeight, 360);

  mctx.font = '400 16px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  const noteLines = bill.customNoteText.trim()
    ? wrapText(mctx, bill.customNoteText.trim(), leftColW - 20)
    : [];
  const termsLines = bill.termsText.trim()
    ? wrapText(mctx, bill.termsText.trim(), 600)
    : [];

  const noteHeight = noteLines.length > 0 ? 52 + noteLines.length * 23 : 0;
  const footerHeight = Math.max(150, 76 + termsLines.length * 22);
  const headerH = 188;
  const clientBandH = 136;
  const height = headerH + 14 + clientBandH + 28 + bodyHeight + noteHeight + 28 + footerHeight + 36;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // White crisp sheet background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Outer frame
  ctx.strokeStyle = '#003340';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  // Royal Peacock-Teal Header Band
  const headerGrad = ctx.createLinearGradient(0, 0, width, headerH);
  headerGrad.addColorStop(0, '#002D38');
  headerGrad.addColorStop(0.55, '#004A5E');
  headerGrad.addColorStop(1, '#003340');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(16, 16, width - 32, headerH - 16);

  // Logo
  const logoCx = 104;
  const logoCy = 102;
  const logoR = 60;
  if (profile.logoDataUrl) {
    try {
      const img = await loadImage(profile.logoDataUrl);
      ctx.save();
      ctx.beginPath();
      if (profile.logoShape === 'circle') {
        ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
      } else {
        ctx.roundRect(logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2, profile.logoShape === 'rounded' ? 14 : 2);
      }
      ctx.clip();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
      ctx.drawImage(img, logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2);
      ctx.restore();
      ctx.beginPath();
      if (profile.logoShape === 'circle') {
        ctx.arc(logoCx, logoCy, logoR, 0, Math.PI * 2);
      } else {
        ctx.roundRect(logoCx - logoR, logoCy - logoR, logoR * 2, logoR * 2, profile.logoShape === 'rounded' ? 14 : 2);
      }
      ctx.strokeStyle = '#E5B82E';
      ctx.lineWidth = 3;
      ctx.stroke();
    } catch {
      drawDefaultMedallion(ctx, logoCx, logoCy, logoR);
    }
  } else {
    drawDefaultMedallion(ctx, logoCx, logoCy, logoR);
  }

  // Group Name & Details
  const groupName = mr ? profile.nameMr || profile.nameEn : profile.nameEn || profile.nameMr;
  const tagline = mr ? profile.taglineMr || profile.taglineEn : profile.taglineEn || profile.taglineMr;
  const location = mr ? profile.locationMr || profile.locationEn : profile.locationEn || profile.locationMr;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F2CF5B';
  ctx.font = '700 34px "Outfit", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(groupName, 186, 46, 560);

  ctx.fillStyle = '#E0F1F5';
  ctx.font = '500 17px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(tagline, 186, 94, 560);

  const contactLine = [location, profile.phonePrimary, profile.phoneSecondary].filter(Boolean).join('  ·  ');
  ctx.fillStyle = '#A8D0DC';
  ctx.font = '400 15px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(contactLine, 186, 128, 560);

  // Bill No & Date/Time on right
  ctx.textAlign = 'right';
  ctx.fillStyle = '#F2CF5B';
  ctx.font = '600 14px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(mr ? 'ऑर्डर बिल' : 'EVENT BILL', width - pad, 48);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText(bill.billNumber, width - pad, 76);

  ctx.fillStyle = '#CDE5EC';
  ctx.font = '400 15px "IBM Plex Mono", monospace';
  ctx.fillText(formatDateTime(bill.createdAt), width - pad, 118);

  // Gold Meander Strip
  ctx.fillStyle = '#003340';
  ctx.fillRect(16, headerH, width - 32, 14);
  ctx.strokeStyle = '#E5B82E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 20; x < width - 20; x += 24) {
    ctx.moveTo(x, headerH + 11);
    ctx.lineTo(x + 18, headerH + 11);
    ctx.lineTo(x + 18, headerH + 3);
    ctx.lineTo(x + 8, headerH + 3);
    ctx.lineTo(x + 8, headerH + 8);
    ctx.lineTo(x + 14, headerH + 8);
  }
  ctx.stroke();

  // Client & Event Details Band
  const cyStart = headerH + 14;
  ctx.fillStyle = '#F4F8F9';
  ctx.fillRect(16, cyStart, width - 32, clientBandH);
  ctx.strokeStyle = '#D5E1E5';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, cyStart + clientBandH);
  ctx.lineTo(width - 16, cyStart + clientBandH);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#536D76';
  ctx.font = '600 13px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(mr ? 'ग्राहक तपशील' : 'CLIENT DETAILS', pad, cyStart + 20);

  ctx.fillStyle = '#0B242C';
  ctx.font = '700 22px "Outfit", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(bill.customerName || '—', pad, cyStart + 44, 460);

  ctx.fillStyle = '#334E57';
  ctx.font = '400 16px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(
    [bill.customerPhone, bill.customerAddress].filter(Boolean).join('  ·  ') || '—',
    pad,
    cyStart + 82,
    460,
  );

  // Event side on right
  ctx.fillStyle = '#536D76';
  ctx.font = '600 13px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(mr ? 'कार्यक्रम तपशील' : 'EVENT DETAILS', 550, cyStart + 20);

  ctx.fillStyle = '#0B242C';
  ctx.font = '600 18px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(
    [bill.eventType, bill.duration].filter(Boolean).join('  ·  ') || '—',
    550,
    cyStart + 44,
    480,
  );

  ctx.fillStyle = '#334E57';
  ctx.font = '400 16px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(
    `${formatShortDate(bill.eventDate)}${bill.reportingTime ? `  ·  ${bill.reportingTime}` : ''}`,
    550,
    cyStart + 74,
    480,
  );
  if (bill.venue) {
    ctx.fillText(bill.venue, 550, cyStart + 100, 480);
  }

  // Main 2-Column Body: LEFT = Setup Details | RIGHT = Order Amount
  const bodyY = cyStart + clientBandH + 28;
  const dividerX = pad + leftColW + 22;

  // Vertical hairline divider separating Left Setup and Right Amount
  ctx.strokeStyle = '#D5E1E5';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(dividerX, bodyY);
  ctx.lineTo(dividerX, bodyY + bodyHeight + noteHeight);
  ctx.stroke();

  // LEFT HEADER
  ctx.fillStyle = '#003340';
  ctx.font = '700 16px "Outfit", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(mr ? 'डावी बाजू — सेटअप तपशील' : 'SETUP & EQUIPMENT DETAILS', pad, bodyY);
  ctx.strokeStyle = '#D4A017';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(pad, bodyY + 28);
  ctx.lineTo(pad + leftColW, bodyY + 28);
  ctx.stroke();

  let iy = bodyY + 46;
  let itemNum = 1;
  for (const item of bill.items) {
    if (item.kind === 'text') {
      ctx.fillStyle = '#8F640A';
      ctx.font = '600 17px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
      const titleLines = wrapText(ctx, item.title || (mr ? 'नोंद' : 'Note'), leftColW - 30);
      for (const line of titleLines) {
        ctx.fillText(`• ${line}`, pad + 8, iy);
        iy += 24;
      }
      ctx.fillStyle = '#47616A';
      ctx.font = '400 15px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
      const descLines = wrapText(ctx, item.description || '', leftColW - 36);
      for (const line of descLines) {
        ctx.fillText(line, pad + 22, iy);
        iy += 21;
      }
      iy += 14;
    } else {
      ctx.fillStyle = '#8F640A';
      ctx.font = '600 17px "IBM Plex Mono", monospace';
      ctx.fillText(String(itemNum).padStart(2, '0'), pad, iy + 2);

      ctx.fillStyle = '#0B242C';
      ctx.font = '600 19px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
      const qtySuffix = item.quantity > 1 ? ` (${item.quantity}${item.unit ? ` ${item.unit}` : ''})` : '';
      const titleLines = wrapText(ctx, `${item.title}${qtySuffix}`, leftColW - 44);
      for (const line of titleLines) {
        ctx.fillText(line, pad + 36, iy);
        iy += 25;
      }

      if (item.description) {
        ctx.fillStyle = '#47616A';
        ctx.font = '400 15px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
        const descLines = wrapText(ctx, item.description, leftColW - 44);
        for (const line of descLines) {
          ctx.fillText(line, pad + 36, iy);
          iy += 21;
        }
      }

      iy += 10;
      ctx.strokeStyle = '#E6EEF0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad, iy - 4);
      ctx.lineTo(pad + leftColW, iy - 4);
      ctx.stroke();
      iy += 10;
      itemNum += 1;
    }
  }

  // Custom Note Block under Setup if present
  if (noteLines.length > 0) {
    iy = Math.max(iy + 10, bodyY + bodyHeight);
    ctx.fillStyle = '#FDF9EC';
    ctx.fillRect(pad, iy, leftColW, noteHeight - 10);
    ctx.strokeStyle = '#E5B82E';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, iy, leftColW, noteHeight - 10);

    ctx.fillStyle = '#6E4D08';
    ctx.font = '700 15px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
    ctx.fillText(bill.customNoteHeading || (mr ? 'विशेष सूचना' : 'Note'), pad + 14, iy + 12);

    ctx.fillStyle = '#2B3E45';
    ctx.font = '400 15px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
    let ny = iy + 36;
    for (const line of noteLines) {
      ctx.fillText(line, pad + 14, ny);
      ny += 22;
    }
  }

  // RIGHT COLUMN: ORDER AMOUNT SUMMARY
  const rx = dividerX + 26;
  const rRight = width - pad;
  const rW = rRight - rx;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#003340';
  ctx.font = '700 16px "Outfit", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(mr ? 'उजवी बाजू — ऑर्डर रक्कम' : 'ORDER AMOUNT SUMMARY', rx, bodyY);
  ctx.strokeStyle = '#D4A017';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(rx, bodyY + 28);
  ctx.lineTo(rRight, bodyY + 28);
  ctx.stroke();

  let ry = bodyY + 52;
  const drawSummaryRow = (label: string, value: string, bold = false, color = '#0B242C') => {
    ctx.textAlign = 'left';
    ctx.fillStyle = bold ? color : '#334E57';
    ctx.font = `${bold ? 700 : 500} ${bold ? 18 : 16}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(label, rx, ry, rW - 140);

    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.font = `${bold ? 600 : 500} ${bold ? 20 : 16}px "IBM Plex Mono", monospace`;
    ctx.fillText(value, rRight, ry);
    ry += bold ? 38 : 34;
  };

  if (totals.extrasTotal > 0 || totals.discount > 0) {
    drawSummaryRow(mr ? 'ऑर्डर रक्कम' : 'Package Amount', formatINR(totals.itemsSubtotal));
  }
  for (const extra of bill.extraCharges) {
    if (extra.label && extra.amount > 0) {
      drawSummaryRow(extra.label, formatINR(extra.amount));
    }
  }
  if (totals.discount > 0) {
    drawSummaryRow(mr ? 'सूट (Discount)' : 'Discount', `-${formatINR(totals.discount)}`, false, '#15803D');
  }

  // Grand Total Highlight Box
  ry += 8;
  ctx.fillStyle = '#003340';
  ctx.fillRect(rx, ry, rW, 64);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F2CF5B';
  ctx.font = '600 15px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(mr ? 'एकूण रक्कम' : 'TOTAL AMOUNT', rx + 16, ry + 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 28px "IBM Plex Mono", monospace';
  ctx.fillText(formatINR(totals.grandTotal), rRight - 16, ry + 18);
  ry += 82;

  drawSummaryRow(mr ? 'अ‍ॅडव्हान्स जमा' : 'Advance Paid', formatINR(totals.advancePaid), false, '#15803D');

  ctx.strokeStyle = '#CBD8DC';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rx, ry - 4);
  ctx.lineTo(rRight, ry - 4);
  ctx.stroke();
  ry += 12;

  const balColor = totals.balanceDue === 0 ? '#15803D' : '#B91C1C';
  drawSummaryRow(mr ? 'बाकी रक्कम' : 'Balance Due', formatINR(totals.balanceDue), true, balColor);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#536D76';
  ctx.font = '500 15px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(`${mr ? 'स्थिती' : 'Status'}: ${getStatusLabel(totals.status, bill.language)}`, rx, ry);
  ry += 26;
  ctx.fillText(`${mr ? 'पेमेंट पद्धत' : 'Payment Mode'}: ${bill.paymentMode}`, rx, ry);
  ry += 26;
  if (profile.upiId) {
    ctx.fillStyle = '#00586E';
    ctx.font = '500 15px "IBM Plex Mono", monospace';
    ctx.fillText(`UPI: ${profile.upiId}`, rx, ry, rW);
  }

  // Footer: Terms on left, Authorized Signatory on right
  const fy = bodyY + bodyHeight + noteHeight + 24;
  ctx.strokeStyle = '#D5E1E5';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, fy);
  ctx.lineTo(width - pad, fy);
  ctx.stroke();

  if (termsLines.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#003340';
    ctx.font = '700 14px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
    ctx.fillText(mr ? 'अटी व शर्ती' : 'TERMS & CONDITIONS', pad, fy + 18);
    ctx.fillStyle = '#47616A';
    ctx.font = '400 14px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
    let ty = fy + 42;
    for (const line of termsLines) {
      ctx.fillText(line, pad, ty);
      ty += 21;
    }
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#003340';
  ctx.font = '600 16px "Outfit", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(mr ? 'अधिकृत स्वाक्षरी' : 'Authorized Signatory', width - pad, fy + 80);
  ctx.fillStyle = '#6E4D08';
  ctx.font = '500 15px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(profile.signatoryName || groupName, width - pad, fy + 106);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate bill image.'));
    }, 'image/png');
  });
}
