import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Goal } from '../services/goals';
import { getCurrencySymbol, convertAmount } from '../context/CurrencyContext';
import type { CurrencyCode } from '../types';
import { parseDateLocal } from './dateParser';
import { todayLocal } from './dateParser';

export const generateGoalExcel = async (
    goals: Goal[],
    baseCurrencySymbol: string = 'S/.',
    userCurrency: CurrencyCode = 'PEN',
    rates: Record<string, number> = {}
) => {
    // Dynamic import to reduce initial bundle size
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Metas de Ahorro');

    // --- Estilos ---
    const primaryColor = 'FF059669'; // Emerald 600
    const secondaryColor = 'FFECFDF5'; // Emerald 50
    const textColor = 'FFFFFFFF';
    const darkTextColor = 'FF064E3B'; // Emerald 950

    // --- Header de Marca ---
    worksheet.mergeCells('A1:F2');
    const brandCell = worksheet.getCell('A1');
    brandCell.value = 'ControlaT - Reporte de Metas de Ahorro';
    brandCell.font = { name: 'Arial Black', size: 16, color: { argb: textColor } };
    brandCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryColor } };
    brandCell.alignment = { vertical: 'middle', horizontal: 'center' };

    // --- Información de Generación ---
    worksheet.mergeCells('A3:F3');
    worksheet.getCell('A3').value = `Generado el: ${format(new Date(), "d 'de' MMMM yyyy, HH:mm", { locale: es })}`;
    worksheet.getCell('A3').font = { italic: true, size: 10 };
    worksheet.getCell('A3').alignment = { horizontal: 'right' };

    // --- Cálculos de Resumen (convertAmount para multimoneda) ---
    const totalSavedBase = goals.reduce((acc, g) => {
        const goalCur = (g.currency || 'PEN') as CurrencyCode;
        return acc + convertAmount(g.current_amount, goalCur, userCurrency, rates as Record<CurrencyCode, number>);
    }, 0);
    const totalSavedRounded = Math.round(totalSavedBase * 100) / 100;

    const totalTargetBase = goals.reduce((acc, g) => {
        const goalCur = (g.currency || 'PEN') as CurrencyCode;
        return acc + convertAmount(g.target_amount, goalCur, userCurrency, rates as Record<CurrencyCode, number>);
    }, 0);
    const totalTargetRounded = Math.round(totalTargetBase * 100) / 100;

    const totalProgress = totalTargetRounded > 0 ? (totalSavedRounded / totalTargetRounded) : 0;

    // --- Fila de Resumen ---
    worksheet.addRow([]); // Espacio
    const kpiRow = worksheet.addRow(['RESUMEN GLOBAL', '', '', `Total Ahorrado: ${baseCurrencySymbol} ${totalSavedRounded.toLocaleString()}`, `Objetivo: ${baseCurrencySymbol} ${totalTargetRounded.toLocaleString()}`, `Progreso: ${(totalProgress * 100).toFixed(1)}%`]);
    kpiRow.font = { bold: true, size: 11, color: { argb: darkTextColor } };
    worksheet.mergeCells(`A${kpiRow.number}:C${kpiRow.number}`);

    // Aplicar estilo suave al resumen
    for (let i = 1; i <= 6; i++) {
        kpiRow.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: secondaryColor } };
        kpiRow.getCell(i).border = { bottom: { style: 'medium', color: { argb: primaryColor } } };
    }

    worksheet.addRow([]); // Espacio

    // --- Tabla de Datos ---
    const headerRow = worksheet.addRow(['Meta', 'Objetivo', 'Ahorrado', 'Moneda', '% Progreso', 'Fecha Límite']);
    headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: textColor } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryColor } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
        };
    });

    // Agregar filas de metas
    goals.forEach((g) => {
        const progress = g.target_amount > 0 ? (g.current_amount / g.target_amount) : 0;
        const symbol = getCurrencySymbol(g.currency as CurrencyCode || 'PEN');
        const deadline = g.deadline ? parseDateLocal(g.deadline) : null;

        const row = worksheet.addRow([
            g.name,
            g.target_amount,
            g.current_amount,
            g.currency || 'PEN',
            progress,
            deadline ? format(deadline, 'dd/MM/yyyy') : 'Sin fecha'
        ]);

        // Formatos de número
        row.getCell(2).numFmt = `"${symbol} " #,##0.00`;
        row.getCell(3).numFmt = `"${symbol} " #,##0.00`;
        row.getCell(5).numFmt = '0.0%';

        // Alineación
        row.getCell(4).alignment = { horizontal: 'center' };
        row.getCell(5).alignment = { horizontal: 'right' };
        row.getCell(6).alignment = { horizontal: 'center' };

        // Estilo condicional para metas completadas
        if (progress >= 1) {
            row.eachCell((cell) => {
                cell.font = { color: { argb: 'FF065F46' }, bold: true }; // Emerald 800
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }; // Emerald 100
            });
        }

        // Bordes finos para todas las celdas de la tabla
        row.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
                left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
                bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
                right: { style: 'thin', color: { argb: 'FFE5E7EB' } }
            };
        });
    });

    // --- Ajuste de Columnas ---
    worksheet.getColumn(1).width = 35; // Meta
    worksheet.getColumn(2).width = 20; // Objetivo
    worksheet.getColumn(3).width = 20; // Ahorrado
    worksheet.getColumn(4).width = 12; // Moneda
    worksheet.getColumn(5).width = 15; // Progreso
    worksheet.getColumn(6).width = 18; // Fecha

    // --- Generación del Archivo ---
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `Metas_Ahorro_${todayLocal()}.xlsx`;
    anchor.click();
    window.URL.revokeObjectURL(url);
};
