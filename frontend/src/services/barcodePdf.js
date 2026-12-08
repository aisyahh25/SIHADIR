import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';

export async function generateQrDataUrl(code) {
  return QRCode.toDataURL(code, {
    width: 260,
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff'
    }
  });
}

export async function downloadSingleCardPdf({ name, identifier, label, subtitle, code }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [90, 58] });
  const qrDataUrl = await generateQrDataUrl(code);

  doc.setFillColor(30, 64, 175);
  doc.rect(0, 0, 90, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('KARTU ABSENSI SIHADIR', 45, 5.5, { align: 'center' });
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('SDN CIMACAN 2', 45, 9.5, { align: 'center' });

  doc.addImage(qrDataUrl, 'PNG', 5, 16, 30, 30);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  const wrappedName = doc.splitTextToSize(name, 48);
  doc.text(wrappedName, 39, 22);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`${label}: ${identifier}`, 39, 34);
  if (subtitle) {
    doc.text(subtitle, 39, 39);
  }
  doc.setFontSize(7);
  doc.text(`Kode: ${code}`, 39, 45);

  doc.setDrawColor(203, 213, 225);
  doc.rect(1, 1, 88, 56);

  doc.save(`kartu-${code}.pdf`);
}

export async function downloadClassCardsPdf(classInfo, cards) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const cardWidth = 86;
  const cardHeight = 54;
  const marginX = 14;
  const marginY = 18;
  const gapX = 10;
  const gapY = 8;

  const drawHeader = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`Kartu Absensi Barcode - Kelas ${classInfo.class_name} (SDN Cimacan 2)`, marginX, 11);
  };

  drawHeader();

  for (let i = 0; i < cards.length; i += 1) {
    const idxOnPage = i % 8;
    if (i > 0 && idxOnPage === 0) {
      doc.addPage();
      drawHeader();
    }

    const col = idxOnPage % 2;
    const row = Math.floor(idxOnPage / 2);
    const x = marginX + col * (cardWidth + gapX);
    const y = marginY + row * (cardHeight + gapY);

    const card = cards[i];
    const qrDataUrl = await generateQrDataUrl(card.code);

    doc.setDrawColor(148, 163, 184);
    doc.roundedRect(x, y, cardWidth, cardHeight, 2, 2);

    doc.setFillColor(30, 64, 175);
    doc.rect(x, y, cardWidth, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text('SIHADIR - SDN CIMACAN 2', x + cardWidth / 2, y + 6.5, { align: 'center' });

    doc.addImage(qrDataUrl, 'PNG', x + 4, y + 13, 28, 28);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    const wrappedName = doc.splitTextToSize(card.full_name, 46);
    doc.text(wrappedName, x + 35, y + 19);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`NIS: ${card.nis}`, x + 35, y + 31);
    doc.text(`Kelas: ${card.class_name}`, x + 35, y + 36);
    doc.setFontSize(7);
    doc.text(card.code, x + 35, y + 42);
  }

  doc.save(`kartu-absensi-kelas-${classInfo.class_name}.pdf`);
}
