package lat.contro.app.util

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream

object ImageShareUtil {

    suspend fun shareBitmap(context: Context, bitmap: Bitmap) {
        withContext(Dispatchers.IO) {
            try {
                // 1. Guardar la imagen en el directorio de caché
                val cachePath = File(context.cacheDir, "exports")
                cachePath.mkdirs()
                val file = File(cachePath, "logro_${System.currentTimeMillis()}.png")
                val stream = FileOutputStream(file)
                bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
                stream.close()

                // 2. Obtener la URI utilizando FileProvider
                // Asegúrate de que el "authorities" coincida con tu AndroidManifest.xml
                val authority = "${context.packageName}.fileprovider"
                val uri: Uri = FileProvider.getUriForFile(context, authority, file)

                // 3. Crear el Intent de compartir
                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "image/png"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    // Dar permisos de lectura a las aplicaciones de destino
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }

                // 4. Lanzar el Intent
                context.startActivity(Intent.createChooser(shareIntent, "Comparte tu logro"))
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }
}
