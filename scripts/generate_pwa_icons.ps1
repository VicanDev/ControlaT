<#
.SYNOPSIS
    Genera los iconos oficiales de PWA y Apple Touch Icon a partir del icono oficial de Google Play Store.
#>
[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseApprovedVerbs', '')]
param()

Add-Type -AssemblyName System.Drawing

function Resize-ImageFile {
    param(
        [string]$SourcePath,
        [string]$TargetPath,
        [int]$Width,
        [int]$Height
    )
    $srcImg = [System.Drawing.Bitmap]::FromFile($SourcePath)
    $destImg = New-Object System.Drawing.Bitmap($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($destImg)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.Clear([System.Drawing.Color]::FromArgb(255, 3, 4, 7))
    $g.DrawImage($srcImg, 0, 0, $Width, $Height)
    $g.Dispose()
    $srcImg.Dispose()
    
    $dir = [System.IO.Path]::GetDirectoryName($TargetPath)
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
    }
    
    if (Test-Path $TargetPath) {
        Remove-Item $TargetPath -Force
    }
    $destImg.Save($TargetPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $destImg.Dispose()
    Write-Host "Generado con exito: $TargetPath ($Width x $Height)"
}

$root = $PSScriptRoot | Split-Path -Parent
$src = Join-Path $root 'playstore_icon_512x512.png'
$publicDir = Join-Path $root 'public'

if (-not (Test-Path $src)) {
    Write-Error "No se encontro el icono fuente en $src"
    exit 1
}

Write-Host "Generando iconos de PWA desde el icono de Play Store ($src)..."

Resize-ImageFile -SourcePath $src -TargetPath (Join-Path $publicDir 'pwa-512x512.png') -Width 512 -Height 512
Resize-ImageFile -SourcePath $src -TargetPath (Join-Path $publicDir 'pwa-192x192.png') -Width 192 -Height 192
Resize-ImageFile -SourcePath $src -TargetPath (Join-Path $publicDir 'apple-touch-icon.png') -Width 180 -Height 180
Resize-ImageFile -SourcePath $src -TargetPath (Join-Path $publicDir 'icons\icon-512.png') -Width 512 -Height 512
Resize-ImageFile -SourcePath $src -TargetPath (Join-Path $publicDir 'icons\icon-192.png') -Width 192 -Height 192

Write-Host "Todos los iconos de PWA fueron actualizados exitosamente."
