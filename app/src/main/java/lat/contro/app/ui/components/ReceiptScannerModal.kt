package lat.contro.app.ui.components

import androidx.compose.runtime.Composable
import lat.contro.app.utils.ParsedReceipt

@Deprecated("Escáner OCR local removido a favor de atajos express y formulario veloz")
@Composable
fun ReceiptScannerModal(
    isVisible: Boolean,
    onDismiss: () -> Unit,
    onReceiptScanned: (ParsedReceipt) -> Unit
) {
    // No-op
}
