import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { ShoppingList } from '../types/shopping';
import { getCurrencySymbol } from '../context/CurrencyContext';
import type { CurrencyCode } from '../types';
import { parseDateLocal } from './dateParser';

export const generateShoppingExcel = async (lists: ShoppingList[]) => {
    // Dynamic import to reduce initial bundle size
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Historial de Compras');

    // --- Estilos ---
    const primaryColor = 'FF059669'; // Emerald 600
    const secondaryColor = 'FFECFDF5'; // Emerald 50
    const textColor = 'FFFFFFFF';
    const darkTextColor = 'FF064E3B'; // Emerald 950

    // --- Header de Marca ---
    worksheet.mergeCells('A1:E2');
    const brandCell = worksheet.getCell('A1');
    brandCell.value = 'ControlaT - Historial de Compras 🛒';
    brandCell.font = { name: 'Arial Black', size: 16, color: { argb: textColor } };
    brandCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryColor } };
    brandCell.alignment = { vertical: 'middle', horizontal: 'center' };

    // --- Información de Generación ---
    worksheet.mergeCells('A3:E3');
    const infoCell = worksheet.getCell('A3');
    infoCell.value = `Reporte generado el: ${format(new Date(), "d 'de' MMMM yyyy, HH:mm", { locale: es })}`;
    infoCell.font = { italic: true, size: 10, color: { argb: darkTextColor } };
    infoCell.alignment = { horizontal: 'right' };

    worksheet.addRow([]); // Espacio

    // --- Tabla de Datos ---
    const headerRow = worksheet.addRow(['Lista', 'Fecha Programada', 'Estado', 'Presupuesto', 'Gasto Real']);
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

    // Agregar filas de listas
    lists.forEach((l) => {
        const symbol = getCurrencySymbol(l.currency as CurrencyCode || 'PEN');
        const date = l.scheduled_date ? parseDateLocal(l.scheduled_date) : new Date(l.created_at);
        const isCompleted = l.status === 'completed';

        const row = worksheet.addRow([
            l.name,
            format(date, 'dd/MM/yyyy'),
            isCompleted ? 'Completado' : 'Pendiente',
            l.total_estimated,
            l.total_real
        ]);

        // Formatos de número con el símbolo de la lista
        row.getCell(4).numFmt = `"${symbol} " #,##0.00`;
        row.getCell(5).numFmt = `"${symbol} " #,##0.00`;

        // Alineación
        row.getCell(2).alignment = { horizontal: 'center' };
        row.getCell(3).alignment = { horizontal: 'center' };
        row.getCell(4).alignment = { horizontal: 'right' };
        row.getCell(5).alignment = { horizontal: 'right' };

        // Estilo para completados
        if (isCompleted) {
            row.eachCell((cell) => {
                cell.font = { color: { argb: 'FF6B7280' } }; // Gray 500
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: secondaryColor } };
            });
        }

        // Resaltado de exceso de presupuesto
        if (l.total_real > l.total_estimated && l.total_estimated > 0) {
            row.getCell(5).font = { color: { argb: 'FFEF4444' }, bold: true }; // Red 500
        }

        // Bordes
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
    worksheet.getColumn(1).width = 35; // Lista
    worksheet.getColumn(2).width = 20; // Fecha
    worksheet.getColumn(3).width = 15; // Estado
    worksheet.getColumn(4).width = 18; // Presupuesto
    worksheet.getColumn(5).width = 18; // Real

    // --- Descarga ---
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `Reporte_Compras_${format(new Date(), 'yyyy-MM-dd')}.xlsx`;
    anchor.click();
    window.URL.revokeObjectURL(url);
};
