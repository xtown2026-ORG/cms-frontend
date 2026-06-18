import * as XLSX from 'xlsx';

/**
 * Utility to export data to Excel format
 * @param {Array} data - The array of objects to export
 * @param {Array} columns - Array of column definitions { header: string, key: string }
 * @param {string} filename - The name of the file to save (without extension)
 */
export const exportToExcel = (data, columns, filename) => {
    try {
        let worksheetData = data;
        let finalFilename = filename;

        // If columns is a string and filename is undefined, assume signature is (data, filename)
        if (typeof columns === 'string' && filename === undefined) {
            finalFilename = columns;
        } else if (Array.isArray(columns)) {
            // Prepare the data for XLSX
            // Map the data objects based on the columns provided
            worksheetData = data.map((row, index) => {
                const rowData = {};
                columns.forEach(col => {
                    // Handle nested keys or custom formatting if needed
                    let value = row[col.key];
                    
                    // Special handling for common patterns if key is not directly available
                    if (value === undefined || value === null) {
                        // Try to resolve dot-notated keys (e.g., 'user.username')
                        if (col.key.includes('.')) {
                            value = col.key.split('.').reduce((obj, key) => obj?.[key], row);
                        }
                    }

                    rowData[col.header] = value !== undefined ? value : '';
                });
                return rowData;
            });
        }

        // Create a new workbook and worksheet
        const worksheet = XLSX.utils.json_to_sheet(worksheetData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");

        // Generate and download the file
        XLSX.writeFile(workbook, `${finalFilename || 'export'}.xlsx`);
    } catch (error) {
        console.error("Excel Export Failed:", error);
    }
};
