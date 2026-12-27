import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Business, Invoice } from '../types/models';
import { formatDateShort, formatPlainAmount } from './formatters';

function hexToRgb(hex?: string): [number, number, number] {
  const clean = (hex || '#14243A').replace('#', '');
  if (clean.length !== 6) return [20, 36, 58];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return [20, 36, 58];
  return [r, g, b];
}

export function downloadInvoicePdf(invoice: Invoice, business: Business): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const [r, g, b] = hexToRgb(business.invoiceColor || '#14243A');
  const margin = 44;

  // Accent top bar
  doc.setFillColor(r, g, b);
  doc.rect(0, 0, pageWidth, 8, 'F');

  let topY = 48;
  // Optional logo
  if (business.logoDataUrl && business.logoDataUrl.startsWith('data:image/')) {
    try {
      const fmt = business.logoDataUrl.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(business.logoDataUrl, fmt, margin, topY - 12, 44, 44);
    } catch {
      // Ignore invalid logo rendering
    }
  }

  const businessX = business.logoDataUrl ? margin + 56 : margin;
  doc.setTextColor(20, 36, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(business.name || 'BillMate AI Business', businessX, topY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  const bizLines = [
    business.address,
    business.state,
    business.gstin ? `GSTIN: ${business.gstin}` : '',
    [business.email, business.phone].filter(Boolean).join(' · '),
  ].filter(Boolean) as string[];
  bizLines.forEach((line, idx) => {
    doc.text(line, businessX, topY + 16 + idx * 13);
  });

  // Right side: TAX INVOICE label
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(r, g, b);
  doc.text('TAX INVOICE', pageWidth - margin, topY, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(23, 36, 55);
  doc.text(`Invoice #: ${invoice.invoiceNumber}`, pageWidth - margin, topY + 20, { align: 'right' });
  doc.text(`Issued: ${formatDateShort(invoice.issueDate)}`, pageWidth - margin, topY + 35, { align: 'right' });
  doc.text(`Due: ${formatDateShort(invoice.dueDate)}`, pageWidth - margin, topY + 50, { align: 'right' });
  doc.text(`Status: ${invoice.status.replace('_', ' ').toUpperCase()}`, pageWidth - margin, topY + 65, { align: 'right' });

  const dividerY = 148;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, dividerY, pageWidth - margin, dividerY);

  // Bill To block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(113, 128, 150);
  doc.text('BILL TO', margin, dividerY + 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(23, 36, 55);
  doc.text(invoice.customerName, margin, dividerY + 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const custLines = [
    invoice.customerAddress,
    invoice.customerState,
    invoice.customerGstin ? `GSTIN: ${invoice.customerGstin}` : '',
    [invoice.customerEmail, invoice.customerPhone].filter(Boolean).join(' · '),
  ].filter(Boolean) as string[];
  custLines.forEach((line, idx) => {
    doc.text(line, margin, dividerY + 53 + idx * 13);
  });

  // Table
  const tableStartY = dividerY + 68 + Math.max(custLines.length, 2) * 13;
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: margin, right: margin },
    head: [['Description', 'Qty', 'Unit Price (INR)', 'Disc %', 'GST %', 'Amount (INR)']],
    body: invoice.items.map((item) => [
      item.description,
      String(item.quantity),
      formatPlainAmount(item.unitPricePaise),
      item.discountPercent ? `${item.discountPercent}%` : '—',
      invoice.taxMode === 'none' ? '0%' : `${item.taxRatePercent}%`,
      formatPlainAmount(item.lineTotalPaise),
    ]),
    headStyles: {
      fillColor: [r, g, b],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [23, 36, 55],
    },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || tableStartY + 120) + 20;
  const totalsX = pageWidth - margin - 210;

  const drawTotalRow = (label: string, val: string, y: number, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11.5 : 9.5);
    doc.setTextColor(bold ? r : 71, bold ? g : 85, bold ? b : 105);
    doc.text(label, totalsX, y);
    doc.text(val, pageWidth - margin, y, { align: 'right' });
  };

  let curY = finalY;
  drawTotalRow('Subtotal', `INR ${formatPlainAmount(invoice.subtotalPaise)}`, curY);
  curY += 16;
  if (invoice.discountPaise > 0) {
    drawTotalRow('Discount', `- INR ${formatPlainAmount(invoice.discountPaise)}`, curY);
    curY += 16;
  }
  if (invoice.taxMode === 'intra') {
    drawTotalRow('CGST', `INR ${formatPlainAmount(invoice.cgstPaise)}`, curY);
    curY += 16;
    drawTotalRow('SGST', `INR ${formatPlainAmount(invoice.sgstPaise)}`, curY);
    curY += 16;
  } else if (invoice.taxMode === 'inter') {
    drawTotalRow('IGST', `INR ${formatPlainAmount(invoice.igstPaise)}`, curY);
    curY += 16;
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(totalsX, curY - 6, pageWidth - margin, curY - 6);
  curY += 10;
  drawTotalRow('Grand Total', `INR ${formatPlainAmount(invoice.grandTotalPaise)}`, curY, true);
  curY += 18;
  drawTotalRow('Amount Paid', `INR ${formatPlainAmount(invoice.amountPaidPaise)}`, curY);
  curY += 16;
  drawTotalRow('Balance Due', `INR ${formatPlainAmount(invoice.balanceDuePaise)}`, curY, true);

  // Notes & bank details on left
  let noteY = finalY;
  if (invoice.bankDetails || business.bankName || business.upiId) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(113, 128, 150);
    doc.text('PAYMENT DETAILS', margin, noteY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const details = invoice.bankDetails || [
      business.bankName ? `Bank: ${business.bankName}` : '',
      business.accountNumber ? `A/C: ${business.accountNumber}` : '',
      business.ifscCode ? `IFSC: ${business.ifscCode}` : '',
      business.upiId ? `UPI: ${business.upiId}` : '',
    ].filter(Boolean).join('\n');
    const wrapped = doc.splitTextToSize(details, 260);
    doc.text(wrapped, margin, noteY + 14);
    noteY += 22 + wrapped.length * 11;
  }

  if (invoice.notes || invoice.paymentTerms) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(113, 128, 150);
    doc.text('NOTES & TERMS', margin, noteY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const text = [invoice.notes, invoice.paymentTerms].filter(Boolean).join('\n');
    const wrapped = doc.splitTextToSize(text, 260);
    doc.text(wrapped, margin, noteY + 14);
  }

  // Footer
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    business.invoiceFooter || 'Generated with BillMate AI — Invoices. Payments. Business under control.',
    pageWidth / 2,
    pageHeight - 28,
    { align: 'center' }
  );

  doc.save(`${invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export function downloadReportPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFillColor(20, 36, 58);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20, 36, 58);
  doc.text(title, 40, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, 40, 66);

  autoTable(doc, {
    startY: 88,
    margin: { left: 40, right: 40 },
    head: [headers],
    body: rows.map((r) => r.map(String)),
    headStyles: { fillColor: [20, 36, 58], fontSize: 9 },
    bodyStyles: { fontSize: 9 },
  });

  doc.save(filename);
}
