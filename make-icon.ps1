# Draws the app icon (renderer/icon.png + icon.ico). Run once; already done during setup.
Add-Type -AssemblyName System.Drawing
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.Clear([System.Drawing.Color]::Transparent)
$rect = New-Object System.Drawing.Rectangle 8, 8, 240, 240
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = 56
$path.AddArc($rect.X, $rect.Y, $r, $r, 180, 90)
$path.AddArc($rect.Right - $r, $rect.Y, $r, $r, 270, 90)
$path.AddArc($rect.Right - $r, $rect.Bottom - $r, $r, $r, 0, 90)
$path.AddArc($rect.X, $rect.Bottom - $r, $r, $r, 90, 90)
$path.CloseFigure()
$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(139, 124, 255)), ([System.Drawing.Color]::FromArgb(255, 122, 182)), 45
$g.FillPath($brush, $path)
# Music note
$white = [System.Drawing.Brushes]::White
$g.FillEllipse($white, 62, 150, 62, 48)
$g.FillEllipse($white, 140, 130, 62, 48)
$g.FillRectangle($white, 110, 62, 14, 112)
$g.FillRectangle($white, 188, 44, 14, 112)
$pts = [System.Drawing.Point[]]@((New-Object System.Drawing.Point 110, 62), (New-Object System.Drawing.Point 202, 44), (New-Object System.Drawing.Point 202, 74), (New-Object System.Drawing.Point 110, 92))
$g.FillPolygon($white, $pts)
$g.Dispose()
$png = Join-Path $dir 'renderer\icon.png'
$bmp.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
# ICO wrapping the PNG (supported since Windows Vista)
$bytes = [System.IO.File]::ReadAllBytes($png)
$ms = New-Object System.IO.MemoryStream
$w = New-Object System.IO.BinaryWriter $ms
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]1)
$w.Write([Byte]0); $w.Write([Byte]0); $w.Write([Byte]0); $w.Write([Byte]0)
$w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]$bytes.Length); $w.Write([UInt32]22)
$w.Write($bytes)
[System.IO.File]::WriteAllBytes((Join-Path $dir 'icon.ico'), $ms.ToArray())
