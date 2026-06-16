// ============================================
// src/services/pdfService.js
// Génération de factures PDF format classique avec jsPDF
// ============================================
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { createInvoiceQrPayload, createQrMatrix } from './qrService';

/**
 * Génère un PDF au format Excel-like professionnel pour une facture
 * @param {Object} facture - Données complètes de la facture
 * @param {Object} client - Données du client
 * @param {Array} lignes - Lignes de la facture avec articles
 * @param {Object} entreprise - Données de l'entreprise (inclut logo)
 */
export const genererPDF = (
  facture,
  client,
  lignes,
  entreprise = {}
) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const MARGIN = 10;
  const NOIR = [0, 0, 0];
  const GRIS_CLAIR = [240, 240, 240];
  const GRIS_FONCE = [100, 100, 100];
  const BLEU = [25, 118, 210];
  const devise = facture.devise || entreprise.devise || 'MAD';
  const money = (value, decimals = 2) => `${(Number(value) || 0).toFixed(decimals)} ${devise}`;

  // ---- Helpers ----
  const text = (txt, x, y, options = {}) => {
    doc.setTextColor(...(options.color || NOIR));
    doc.setFontSize(options.size || 10);
    doc.setFont('helvetica', options.bold ? 'bold' : 'normal');
    doc.text(String(txt), x, y, { align: options.align || 'left' });
  };

  const drawCell = (x, y, w, h, fill = false, border = true) => {
    if (fill) {
      doc.setFillColor(...GRIS_CLAIR);
      doc.rect(x, y, w, h, 'F');
    }
    if (border) {
      doc.setDrawColor(...GRIS_FONCE);
      doc.setLineWidth(0.2);
      doc.rect(x, y, w, h);
    }
  };

  const drawLine = (x1, y1, x2, y2) => {
    doc.setDrawColor(...GRIS_FONCE);
    doc.setLineWidth(0.2);
    doc.line(x1, y1, x2, y2);
  };

  const drawQrCode = (payload, x, y, size) => {
    try {
      const matrix = createQrMatrix(payload);
      const quietModules = 4;
      const moduleSize = size / (matrix.length + quietModules * 2);
      doc.setFillColor(255, 255, 255);
      doc.rect(x, y, size, size, 'F');
      doc.setFillColor(0, 0, 0);
      matrix.forEach((row, rowIndex) => {
        row.forEach((dark, colIndex) => {
          if (dark) {
            doc.rect(
              x + (colIndex + quietModules) * moduleSize,
              y + (rowIndex + quietModules) * moduleSize,
              moduleSize,
              moduleSize,
              'F'
            );
          }
        });
      });
    } catch (error) {
      console.warn('Erreur generation QR:', error);
    }
  };

  let currentY = MARGIN;

  // ---- EN-TÊTE AVEC LOGO ----
  // Rectangle d'en-tête
  drawCell(MARGIN, currentY, pageW - 2 * MARGIN, 25, true);

  // Logo (si présent)
  if (entreprise.logo) {
    try {
      doc.addImage(entreprise.logo, 'PNG', MARGIN + 2, currentY + 2, 20, 20);
    } catch (e) {
      console.warn('Erreur ajout logo:', e);
    }
  }

  // Infos entreprise
  const logoOffset = entreprise.logo ? 25 : 0;
  text(entreprise.nom || 'BRALION', MARGIN + logoOffset + 2, currentY + 6, {
    size: 16,
    bold: true,
    color: BLEU
  });
  text(entreprise.adresse || '133 ANGLE AVENUE 2 MARS RUE ASSARAFI', MARGIN + logoOffset + 2, currentY + 12, {
    size: 9,
    color: GRIS_FONCE
  });
  text(`ICE: ${entreprise.ice || '201595168900065'}`, MARGIN + logoOffset + 2, currentY + 17, {
    size: 9,
    color: GRIS_FONCE
  });

  // Numéro et date facture à droite
  text('FACTURE', pageW - MARGIN - 35, currentY + 6, { size: 12, bold: true, color: BLEU });
  text(`N°: ${facture.numero || ''}`, pageW - MARGIN - 35, currentY + 12, { size: 9 });
  text(`Date: ${facture.date_creation ? format(new Date(facture.date_creation), 'dd/MM/yyyy') : ''}`, pageW - MARGIN - 35, currentY + 17, { size: 9 });

  currentY += 30;

  // ---- INFOS CLIENT (style Excel) ----
  drawCell(MARGIN, currentY, pageW - 2 * MARGIN, 20, false);
  text('FACTURÉ À:', MARGIN + 2, currentY + 4, { size: 10, bold: true, color: BLEU });

  // Lignes pour les infos client
  drawLine(MARGIN, currentY + 6, pageW - MARGIN, currentY + 6);
  drawLine(MARGIN, currentY + 12, pageW - MARGIN, currentY + 12);
  drawLine(MARGIN, currentY + 18, pageW - MARGIN, currentY + 18);

  text(client.nom || '', MARGIN + 2, currentY + 10, { size: 11, bold: true });
  text(client.adresse || '', MARGIN + 2, currentY + 16, { size: 9 });
  text(`Tél: ${client.tel || ''} | Email: ${client.email || ''}`, MARGIN + 2, currentY + 22, { size: 8, color: GRIS_FONCE });

  currentY += 25;

  // ---- TABLEAU DES ARTICLES (style Excel) ----
  // En-tête du tableau
  const tableStartY = currentY;
  const colWidths = {
    n: 10,
    designation: 70,
    unite: 15,
    quantite: 20,
    pu: 25,
    pt: 30,
  };

  // Ligne d'en-tête
  drawCell(MARGIN, currentY, colWidths.n, 8, true);
  drawCell(MARGIN + colWidths.n, currentY, colWidths.designation, 8, true);
  drawCell(MARGIN + colWidths.n + colWidths.designation, currentY, colWidths.unite, 8, true);
  drawCell(MARGIN + colWidths.n + colWidths.designation + colWidths.unite, currentY, colWidths.quantite, 8, true);
  drawCell(MARGIN + colWidths.n + colWidths.designation + colWidths.unite + colWidths.quantite, currentY, colWidths.pu, 8, true);
  drawCell(pageW - MARGIN - colWidths.pt, currentY, colWidths.pt, 8, true);

  text('N°', MARGIN + colWidths.n/2, currentY + 5, { size: 8, bold: true, align: 'center' });
  text('DÉSIGNATION', MARGIN + colWidths.n + 2, currentY + 5, { size: 8, bold: true });
  text('UNITE', MARGIN + colWidths.n + colWidths.designation + 2, currentY + 5, { size: 8, bold: true });
  text('QTÉ', MARGIN + colWidths.n + colWidths.designation + colWidths.unite + colWidths.quantite/2, currentY + 5, { size: 8, bold: true, align: 'center' });
  text('P.U. HT', MARGIN + colWidths.n + colWidths.designation + colWidths.unite + colWidths.quantite + colWidths.pu/2, currentY + 5, { size: 8, bold: true, align: 'center' });
  text('P.T. HT', pageW - MARGIN - colWidths.pt/2, currentY + 5, { size: 8, bold: true, align: 'center' });

  currentY += 8;

  // Lignes de données
  lignes.forEach((ligne, index) => {
    const sousTotal = (ligne.quantite || 1) * (ligne.prix_unitaire || 0);
    const remiseLigne = ligne.remise || 0;
    const totalLigne = sousTotal - (sousTotal * remiseLigne) / 100;

    // Cellules de données
    drawCell(MARGIN, currentY, colWidths.n, 6);
    drawCell(MARGIN + colWidths.n, currentY, colWidths.designation, 6);
    drawCell(MARGIN + colWidths.n + colWidths.designation, currentY, colWidths.unite, 6);
    drawCell(MARGIN + colWidths.n + colWidths.designation + colWidths.unite, currentY, colWidths.quantite, 6);
    drawCell(MARGIN + colWidths.n + colWidths.designation + colWidths.unite + colWidths.quantite, currentY, colWidths.pu, 6);
    drawCell(pageW - MARGIN - colWidths.pt, currentY, colWidths.pt, 6);

    // Contenu des cellules
    text((index + 1).toString(), MARGIN + colWidths.n/2, currentY + 4, { size: 8, align: 'center' });
    text(ligne.designation || '', MARGIN + colWidths.n + 1, currentY + 4, { size: 8 });
    text('m²', MARGIN + colWidths.n + colWidths.designation + colWidths.unite/2, currentY + 4, { size: 8, align: 'center' });
    text((ligne.quantite || 0).toString(), MARGIN + colWidths.n + colWidths.designation + colWidths.unite + colWidths.quantite/2, currentY + 4, { size: 8, align: 'center' });
    text(`${(ligne.prix_unitaire || 0).toFixed(2)}`, MARGIN + colWidths.n + colWidths.designation + colWidths.unite + colWidths.quantite + colWidths.pu - 2, currentY + 4, { size: 8, align: 'right' });
    text(`${totalLigne.toFixed(2)}`, pageW - MARGIN - 2, currentY + 4, { size: 8, align: 'right' });

    currentY += 6;
  });

  // Lignes vides (min 3 lignes)
  for (let i = lignes.length; i < 3; i++) {
    drawCell(MARGIN, currentY, colWidths.n, 6);
    drawCell(MARGIN + colWidths.n, currentY, colWidths.designation, 6);
    drawCell(MARGIN + colWidths.n + colWidths.designation, currentY, colWidths.unite, 6);
    drawCell(MARGIN + colWidths.n + colWidths.designation + colWidths.unite, currentY, colWidths.quantite, 6);
    drawCell(MARGIN + colWidths.n + colWidths.designation + colWidths.unite + colWidths.quantite, currentY, colWidths.pu, 6);
    drawCell(pageW - MARGIN - colWidths.pt, currentY, colWidths.pt, 6);
    currentY += 6;
  }

  // Ligne de séparation
  drawLine(MARGIN, currentY, pageW - MARGIN, currentY);
  currentY += 3;

  currentY += 7;

  // Lignes de détail
  lignes.forEach((ligne, index) => {
    const sousTotal = (ligne.quantite || 1) * (ligne.prix_unitaire || 0);
    const remiseLigne = ligne.remise || 0;
    const totalLigne = sousTotal - (sousTotal * remiseLigne) / 100;

    doc.rect(MARGIN, currentY, pageW - 2 * MARGIN, 5);

    text((index + 1).toString(), MARGIN + 1, currentY + 3.5, { size: 8 });
    text(ligne.designation || '', MARGIN + colWidths.n + 2, currentY + 3.5, { size: 8 });
    text('m²', MARGIN + colWidths.n + colWidths.designation + 2, currentY + 3.5, { size: 8 });
    text((ligne.quantite || 0).toString(), MARGIN + colWidths.n + colWidths.designation + colWidths.unite + 2, currentY + 3.5, { size: 8 });
    text(`${(ligne.prix_unitaire || 0).toFixed(4)}`, pageW - MARGIN - colWidths.pt + 2, currentY + 3.5, { size: 8, align: 'right' });
    text(`${totalLigne.toLocaleString('fr-MA')}`, pageW - MARGIN - 2, currentY + 3.5, { size: 8, align: 'right' });

    currentY += 5;
  });

  // Lignes vides (min 3 lignes)
  for (let i = lignes.length; i < 3; i++) {
    doc.rect(MARGIN, currentY, pageW - 2 * MARGIN, 5);
    currentY += 5;
  }

  // Ligne finale du tableau
  doc.rect(MARGIN, currentY, pageW - 2 * MARGIN, 5);
  currentY += 6;

  // ---- TOTAUX (style Excel) ----
  const totauxX = pageW - MARGIN - 80;
  const totauxWidth = 75;

  // Ligne Total HT
  drawCell(totauxX, currentY, 45, 6);
  drawCell(totauxX + 45, currentY, totauxWidth - 45, 6);
  text('Total HT', totauxX + 2, currentY + 4, { size: 9, bold: true });
  text(money(facture.total_ht), totauxX + totauxWidth - 2, currentY + 4, { size: 9, align: 'right' });

  currentY += 6;

  // Ligne Remise
  drawCell(totauxX, currentY, 45, 6);
  drawCell(totauxX + 45, currentY, totauxWidth - 45, 6);
  text('Remise', totauxX + 2, currentY + 4, { size: 9 });
  text(money(facture.montant_remise), totauxX + totauxWidth - 2, currentY + 4, { size: 9, align: 'right' });

  currentY += 6;

  // Ligne Total HT après remise
  drawCell(totauxX, currentY, 45, 6, true);
  drawCell(totauxX + 45, currentY, totauxWidth - 45, 6, true);
  text('Total HT net', totauxX + 2, currentY + 4, { size: 9, bold: true });
  const totalHT = (facture.total_ht || 0) - (facture.montant_remise || 0);
  text(money(totalHT), totauxX + totauxWidth - 2, currentY + 4, { size: 9, bold: true, align: 'right' });

  currentY += 6;

  // Ligne TVA
  drawCell(totauxX, currentY, 45, 6);
  drawCell(totauxX + 45, currentY, totauxWidth - 45, 6);
  text(`TVA ${facture.taux_tva_label || `${facture.taux_tva || 20}%`}`, totauxX + 2, currentY + 4, { size: 9 });
  text(money(facture.montant_tva), totauxX + totauxWidth - 2, currentY + 4, { size: 9, align: 'right' });

  currentY += 8;

  // Ligne TOTAL TTC (en gras avec fond)
  drawCell(totauxX, currentY, 45, 8, true);
  drawCell(totauxX + 45, currentY, totauxWidth - 45, 8, true);
  text('TOTAL TTC', totauxX + 2, currentY + 5, { size: 12, bold: true, color: BLEU });
  text(money(facture.total_ttc), totauxX + totauxWidth - 2, currentY + 5, { size: 12, bold: true, color: BLEU, align: 'right' });

  currentY += 15;

  // ---- NOTES ET CONDITIONS ----
  if (facture.notes) {
    drawCell(MARGIN, currentY, pageW - 2 * MARGIN, 15);
    text('Notes et conditions:', MARGIN + 2, currentY + 4, { size: 9, bold: true });
    const notesLines = doc.splitTextToSize(facture.notes, pageW - 2 * MARGIN - 4);
    notesLines.forEach((line, index) => {
      text(line, MARGIN + 2, currentY + 8 + (index * 3), { size: 8 });
    });
    currentY += 18;
  }

  // ---- QR CODE + SIGNATURE ----
  const signatureY = currentY;
  const qrPayload = createInvoiceQrPayload(facture, client, devise);
  drawCell(MARGIN, signatureY, 32, 32);
  drawQrCode(qrPayload, MARGIN + 2, signatureY + 2, 24);
  text('QR facture', MARGIN + 16, signatureY + 29, { size: 7, color: GRIS_FONCE, align: 'center' });

  drawCell(pageW - MARGIN - 60, signatureY, 55, 20);
  text('Signature', pageW - MARGIN - 58, signatureY + 4, { size: 9, bold: true });

  if (facture.signature) {
    try {
      doc.addImage(facture.signature, 'PNG', pageW - MARGIN - 58, signatureY + 5, 50, 12);
    } catch (e) {
      console.warn('Erreur ajout signature:', e);
    }
  }

  // ---- FOOTER PROFESSIONNEL ----
  currentY = pageH - 20;
  drawLine(MARGIN, currentY, pageW - MARGIN, currentY);
  currentY += 3;

  const footerText = `${entreprise.nom || 'BRALION'} — ${entreprise.adresse || '133 ANGLE AVENUE 2 MARS RUE ASSARAFI'} — ICE: ${entreprise.ice || '201595168900065'}`;
  const telEmail = `Tél: ${entreprise.tel || ''} — Email: ${entreprise.email || ''}`;

  text(footerText, pageW / 2, currentY, { size: 7, color: GRIS_FONCE, align: 'center' });
  text(telEmail, pageW / 2, currentY + 3, { size: 7, color: GRIS_FONCE, align: 'center' });
  text('Facture générée automatiquement par FactureAI', pageW / 2, currentY + 6, { size: 6, color: GRIS_FONCE, align: 'center' });

  // ---- TÉLÉCHARGEMENT ----
  doc.save(`Facture_${facture.numero || 'APERCU'}_${client.nom || 'Client'}.pdf`);
};

export default genererPDF;
