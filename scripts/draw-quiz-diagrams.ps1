Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot "..\seed-assets\quiz"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$navy = [System.Drawing.Color]::FromArgb(27, 48, 79)
$teal = [System.Drawing.Color]::FromArgb(23, 117, 111)
$page = [System.Drawing.Color]::FromArgb(246, 248, 251)
$fill = [System.Drawing.Color]::FromArgb(210, 228, 236)
$orange = [System.Drawing.Color]::FromArgb(217, 119, 6)
$muted = [System.Drawing.Color]::FromArgb(90, 108, 130)

function New-Canvas {
  $bmp = New-Object System.Drawing.Bitmap 800, 500
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit
  $g.Clear($page)
  return @{ Bmp = $bmp; G = $g }
}

function Save-Canvas($canvas, $name) {
  $path = Join-Path $outDir $name
  $canvas.G.Dispose()
  $canvas.Bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.Bmp.Dispose()
}

function Draw-Title($g, $text) {
  $font = New-Object System.Drawing.Font "Tahoma", 20, ([System.Drawing.FontStyle]::Bold)
  $brush = New-Object System.Drawing.SolidBrush $navy
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.FormatFlags = [System.Drawing.StringFormatFlags]::DirectionRightToLeft
  $g.DrawString($text, $font, $brush, (New-Object System.Drawing.RectangleF 20, 18, 760, 40), $sf)
  $font.Dispose(); $brush.Dispose(); $sf.Dispose()
}

function Draw-Caption($g, $text) {
  $font = New-Object System.Drawing.Font "Tahoma", 14
  $brush = New-Object System.Drawing.SolidBrush $muted
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.FormatFlags = [System.Drawing.StringFormatFlags]::DirectionRightToLeft
  $g.DrawString($text, $font, $brush, (New-Object System.Drawing.RectangleF 20, 450, 760, 32), $sf)
  $font.Dispose(); $brush.Dispose(); $sf.Dispose()
}

function Pen-Navy([float]$w = 4) { New-Object System.Drawing.Pen $navy, $w }
function Pen-Teal([float]$w = 4) { New-Object System.Drawing.Pen $teal, $w }
function Pen-Orange([float]$w = 3) {
  $p = New-Object System.Drawing.Pen $orange, $w
  $p.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
  return $p
}

function Iso([double]$x, [double]$y, [double]$z) {
  $sx = 400 + ($x - $z) * 34
  $sy = 300 + ($x + $z) * 18 - $y * 34
  return ,@($sx, $sy)
}

function Draw-Poly($g, $pts, $brush, $pen) {
  $points = @()
  foreach ($p in $pts) { $points += New-Object System.Drawing.PointF $p[0], $p[1] }
  if ($brush) { $g.FillPolygon($brush, $points) }
  if ($pen) { $g.DrawPolygon($pen, $points) }
}

# Parallel lines
$c = New-Canvas
Draw-Title $c.G "مستقيمان متوازيان"
$pen = Pen-Navy 5
$c.G.DrawLine($pen, 180, 180, 620, 180)
$c.G.DrawLine($pen, 180, 300, 620, 300)
$pen.Dispose()
Draw-Caption $c.G "لا يلتقيان ويقعان في مستوى واحد"
Save-Canvas $c "quiz-parallel-lines.png"

# Intersecting lines
$c = New-Canvas
Draw-Title $c.G "مستقيمان متقاطعان"
$pen = Pen-Navy 5
$c.G.DrawLine($pen, 180, 160, 620, 360)
$c.G.DrawLine($pen, 180, 360, 620, 160)
$brush = New-Object System.Drawing.SolidBrush $teal
$c.G.FillEllipse($brush, 388, 248, 24, 24)
$pen.Dispose(); $brush.Dispose()
Draw-Caption $c.G "يلتقيان في نقطة واحدة"
Save-Canvas $c "quiz-intersecting-lines.png"

# Skew lines
$c = New-Canvas
Draw-Title $c.G "مستقيمان متخالفان"
$pen = Pen-Navy 5
$pen2 = Pen-Teal 5
$c.G.DrawLine($pen, 160, 340, 520, 160)
$c.G.DrawLine($pen2, 280, 140, 660, 300)
$pen.Dispose(); $pen2.Dispose()
Draw-Caption $c.G "ليسا في مستوى واحد ولا يلتقيان"
Save-Canvas $c "quiz-skew-lines.png"

# Perpendicular lines
$c = New-Canvas
Draw-Title $c.G "مستقيمان متعامدان"
$pen = Pen-Navy 5
$c.G.DrawLine($pen, 180, 260, 620, 260)
$c.G.DrawLine($pen, 400, 120, 400, 400)
$c.G.DrawRectangle($pen, 400, 260, 28, 28)
$pen.Dispose()
Draw-Caption $c.G "يصنعان زاوية قائمة"
Save-Canvas $c "quiz-perpendicular-lines.png"

# Parallel planes
$c = New-Canvas
Draw-Title $c.G "مستويان متوازيان"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 3
Draw-Poly $c.G @((Iso -3 2 -2), (Iso 3 2 -2), (Iso 3 2 2), (Iso -3 2 2)) $brush $pen
Draw-Poly $c.G @((Iso -3 -1 -2), (Iso 3 -1 -2), (Iso 3 -1 2), (Iso -3 -1 2)) $brush $pen
$brush.Dispose(); $pen.Dispose()
Draw-Caption $c.G "لا يلتقيان"
Save-Canvas $c "quiz-parallel-planes.png"

# Intersecting planes
$c = New-Canvas
Draw-Title $c.G "مستويان متقاطعان"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 3
Draw-Poly $c.G @((Iso -3 -1.5 -2), (Iso 3 -1.5 -2), (Iso 3 1.8 2), (Iso -3 1.8 2)) $brush $pen
$brush2 = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(180, 196, 224, 214))
Draw-Poly $c.G @((Iso -2 -1.6 2.2), (Iso 2.4 -1.6 -2.2), (Iso 2.4 1.8 -2.2), (Iso -2 1.8 2.2)) $brush2 $pen
$edge = Pen-Teal 5
$a = Iso -2.4 0.2 0; $b = Iso 2.4 0.2 0
$c.G.DrawLine($edge, $a[0], $a[1], $b[0], $b[1])
$brush.Dispose(); $brush2.Dispose(); $pen.Dispose(); $edge.Dispose()
Draw-Caption $c.G "يلتقيان في مستقيم"
Save-Canvas $c "quiz-intersecting-planes.png"

# Dihedral
$c = New-Canvas
Draw-Title $c.G "الزاوية الزوجية"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 3
Draw-Poly $c.G @((Iso -3 -1.4 0), (Iso 3 -1.4 0), (Iso 3 1.8 0), (Iso -3 1.8 0)) $brush $pen
$brush2 = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(180, 196, 224, 214))
Draw-Poly $c.G @((Iso -3 -1.4 0), (Iso 3 -1.4 0), (Iso 3 0.6 2.4), (Iso -3 0.6 2.4)) $brush2 $pen
$edge = Pen-Teal 5
$a = Iso -3 -1.4 0; $b = Iso 3 -1.4 0
$c.G.DrawLine($edge, $a[0], $a[1], $b[0], $b[1])
$brush.Dispose(); $brush2.Dispose(); $pen.Dispose(); $edge.Dispose()
Draw-Caption $c.G "الزاوية بين مستويين متقاطعين"
Save-Canvas $c "quiz-dihedral.png"

# Line in plane
$c = New-Canvas
Draw-Title $c.G "مستقيم واقع في مستوى"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 3
Draw-Poly $c.G @((Iso -3 -1 -2), (Iso 3 -1 -2), (Iso 3 -1 2), (Iso -3 -1 2)) $brush $pen
$line = Pen-Teal 5
$a = Iso -2.2 -1 -1.2; $b = Iso 2.2 -1 1.2
$c.G.DrawLine($line, $a[0], $a[1], $b[0], $b[1])
$brush.Dispose(); $pen.Dispose(); $line.Dispose()
Draw-Caption $c.G "كل نقط المستقيم في المستوى"
Save-Canvas $c "quiz-line-in-plane.png"

# Line parallel to plane
$c = New-Canvas
Draw-Title $c.G "مستقيم مواز لمستوى"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 3
Draw-Poly $c.G @((Iso -3 -1.4 -2), (Iso 3 -1.4 -2), (Iso 3 -1.4 2), (Iso -3 -1.4 2)) $brush $pen
$line = Pen-Teal 5
$a = Iso -2.4 1.2 -1; $b = Iso 2.4 1.2 1
$c.G.DrawLine($line, $a[0], $a[1], $b[0], $b[1])
$brush.Dispose(); $pen.Dispose(); $line.Dispose()
Draw-Caption $c.G "لا يشترك مع المستوى في أي نقطة"
Save-Canvas $c "quiz-line-parallel-plane.png"

# Line cuts plane
$c = New-Canvas
Draw-Title $c.G "مستقيم قاطع لمستوى"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 3
Draw-Poly $c.G @((Iso -3 -0.6 -2), (Iso 3 -0.6 -2), (Iso 3 -0.6 2), (Iso -3 -0.6 2)) $brush $pen
$line = Pen-Teal 5
$a = Iso -1.6 2 -1.4; $b = Iso 1.6 -2.2 1.4
$c.G.DrawLine($line, $a[0], $a[1], $b[0], $b[1])
$dot = New-Object System.Drawing.SolidBrush $orange
$p = Iso 0 -0.6 0
$c.G.FillEllipse($dot, $p[0] - 8, $p[1] - 8, 16, 16)
$brush.Dispose(); $pen.Dispose(); $line.Dispose(); $dot.Dispose()
Draw-Caption $c.G "يشترك مع المستوى في نقطة واحدة"
Save-Canvas $c "quiz-line-cuts-plane.png"

# Cube skew edges
$c = New-Canvas
Draw-Title $c.G "أحرف متخالفة في المكعب"
$pen = Pen-Navy 3
$s = 2.2
$pts = @{
  a = Iso -$s -$s -$s; b = Iso $s -$s -$s; c = Iso $s -$s $s; d = Iso -$s -$s $s
  e = Iso -$s $s -$s; f = Iso $s $s -$s; g = Iso $s $s $s; h = Iso -$s $s $s
}
function L($g, $pen, $p, $q) { $g.DrawLine($pen, $p[0], $p[1], $q[0], $q[1]) }
L $c.G $pen $pts.a $pts.b; L $c.G $pen $pts.b $pts.c; L $c.G $pen $pts.c $pts.d; L $c.G $pen $pts.d $pts.a
L $c.G $pen $pts.e $pts.f; L $c.G $pen $pts.f $pts.g; L $c.G $pen $pts.g $pts.h; L $c.G $pen $pts.h $pts.e
L $c.G $pen $pts.a $pts.e; L $c.G $pen $pts.b $pts.f; L $c.G $pen $pts.c $pts.g; L $c.G $pen $pts.d $pts.h
$hi = Pen-Teal 6
L $c.G $hi $pts.a $pts.b
$hi2 = Pen-Orange 6
L $c.G $hi2 $pts.h $pts.g
$pen.Dispose(); $hi.Dispose(); $hi2.Dispose()
Draw-Caption $c.G "حرفان ليسا في وجه واحد وغير متوازيين"
Save-Canvas $c "quiz-cube-skew.png"

# Square base
$c = New-Canvas
Draw-Title $c.G "قاعدة مربعة"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 4
$c.G.FillRectangle($brush, 280, 140, 240, 240)
$c.G.DrawRectangle($pen, 280, 140, 240, 240)
$brush.Dispose(); $pen.Dispose()
Draw-Caption $c.G "قاعدة الهرم الرباعي المنتظم مربع"
Save-Canvas $c "quiz-square-base.png"

# Triangle base
$c = New-Canvas
Draw-Title $c.G "قاعدة مثلثة متساوية الأضلاع"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 4
Draw-Poly $c.G @(@(400, 130), @(560, 380), @(240, 380)) $brush $pen
$brush.Dispose(); $pen.Dispose()
Draw-Caption $c.G "قاعدة الهرم الثلاثي المنتظم مثلث متساوي الأضلاع"
Save-Canvas $c "quiz-triangle-base.png"

# Circle base
$c = New-Canvas
Draw-Title $c.G "قاعدة دائرية"
$brush = New-Object System.Drawing.SolidBrush $fill
$pen = Pen-Navy 4
$c.G.FillEllipse($brush, 270, 130, 260, 260)
$c.G.DrawEllipse($pen, 270, 130, 260, 260)
$brush.Dispose(); $pen.Dispose()
Draw-Caption $c.G "قاعدة المخروط الدائري القائم دائرة"
Save-Canvas $c "quiz-circle-base.png"

function Draw-SquarePyramid($g, $labeled) {
  $brush = New-Object System.Drawing.SolidBrush $fill
  $pen = Pen-Navy 3
  $base = @((Iso -2 -1.6 -2), (Iso 2 -1.6 -2), (Iso 2 -1.6 2), (Iso -2 -1.6 2))
  $apex = Iso 0 2.4 0
  Draw-Poly $g @($base[0], $base[1], $apex) $brush $pen
  Draw-Poly $g @($base[1], $base[2], $apex) $brush $pen
  Draw-Poly $g $base $null $pen
  if ($labeled) {
    $h = Pen-Orange 3
    $center = Iso 0 -1.6 0
    $g.DrawLine($h, $apex[0], $apex[1], $center[0], $center[1])
    $h.Dispose()
  }
  $brush.Dispose(); $pen.Dispose()
}

function Draw-TriPyramid($g) {
  $brush = New-Object System.Drawing.SolidBrush $fill
  $pen = Pen-Navy 3
  $base = @((Iso 0 -1.6 -2.2), (Iso 2.1 -1.6 1.4), (Iso -2.1 -1.6 1.4))
  $apex = Iso 0 2.3 0
  Draw-Poly $g @($base[0], $base[1], $apex) $brush $pen
  Draw-Poly $g @($base[1], $base[2], $apex) $brush $pen
  Draw-Poly $g $base $null $pen
  $brush.Dispose(); $pen.Dispose()
}

function Draw-SquarePrism($g, $labeled) {
  $brush = New-Object System.Drawing.SolidBrush $fill
  $pen = Pen-Navy 3
  $b = @((Iso -2 -1.8 -2), (Iso 2 -1.8 -2), (Iso 2 -1.8 2), (Iso -2 -1.8 2))
  $t = @((Iso -2 1.8 -2), (Iso 2 1.8 -2), (Iso 2 1.8 2), (Iso -2 1.8 2))
  Draw-Poly $g @($b[1], $b[2], $t[2], $t[1]) $brush $pen
  Draw-Poly $g @($b[2], $b[3], $t[3], $t[2]) $brush $pen
  Draw-Poly $g $t $brush $pen
  if ($labeled) {
    $h = Pen-Orange 3
    $g.DrawLine($h, $b[0][0], $b[0][1], $t[0][0], $t[0][1])
    $h.Dispose()
  }
  $brush.Dispose(); $pen.Dispose()
}

function Draw-TriPrism($g) {
  $brush = New-Object System.Drawing.SolidBrush $fill
  $pen = Pen-Navy 3
  $b = @((Iso 0 -1.8 -2.2), (Iso 2.1 -1.8 1.4), (Iso -2.1 -1.8 1.4))
  $t = @((Iso 0 1.8 -2.2), (Iso 2.1 1.8 1.4), (Iso -2.1 1.8 1.4))
  Draw-Poly $g @($b[1], $b[2], $t[2], $t[1]) $brush $pen
  Draw-Poly $g @($b[0], $b[1], $t[1], $t[0]) $brush $pen
  Draw-Poly $g $t $brush $pen
  $brush.Dispose(); $pen.Dispose()
}

function Draw-Cone($g, $labeled) {
  $brush = New-Object System.Drawing.SolidBrush $fill
  $pen = Pen-Navy 3
  $apex = Iso 0 2.5 0
  $left = Iso -2.1 -1.7 0
  $right = Iso 2.1 -1.7 0
  $g.FillEllipse($brush, 250, 300, 300, 90)
  $g.DrawEllipse($pen, 250, 300, 300, 90)
  $g.DrawLine($pen, $apex[0], $apex[1], 250, 345)
  $g.DrawLine($pen, $apex[0], $apex[1], 550, 345)
  if ($labeled) {
    $h = Pen-Orange 3
    $center = @(400, 345)
    $g.DrawLine($h, $apex[0], $apex[1], $center[0], $center[1])
    $r = Pen-Teal 3
    $g.DrawLine($r, $center[0], $center[1], 550, 345)
    $h.Dispose(); $r.Dispose()
  }
  $brush.Dispose(); $pen.Dispose()
}

$c = New-Canvas; Draw-Title $c.G "هرم رباعي منتظم"; Draw-SquarePyramid $c.G $false; Draw-Caption $c.G "قاعدته مربع وأوجهه الجانبية مثلثات"; Save-Canvas $c "quiz-square-pyramid.png"
$c = New-Canvas; Draw-Title $c.G "هرم رباعي: الارتفاع"; Draw-SquarePyramid $c.G $true; Draw-Caption $c.G "الارتفاع عمود من الرأس إلى مركز القاعدة"; Save-Canvas $c "quiz-pyramid-labeled.png"
$c = New-Canvas; Draw-Title $c.G "هرم ثلاثي منتظم"; Draw-TriPyramid $c.G; Draw-Caption $c.G "قاعدته مثلث متساوي الأضلاع"; Save-Canvas $c "quiz-triangular-pyramid.png"
$c = New-Canvas; Draw-Title $c.G "منشور رباعي قائم"; Draw-SquarePrism $c.G $false; Draw-Caption $c.G "قاعدتان متوازيتان متطابقتان"; Save-Canvas $c "quiz-square-prism.png"
$c = New-Canvas; Draw-Title $c.G "منشور رباعي: الارتفاع"; Draw-SquarePrism $c.G $true; Draw-Caption $c.G "الارتفاع عمود بين مستويي القاعدتين"; Save-Canvas $c "quiz-prism-labeled.png"
$c = New-Canvas; Draw-Title $c.G "منشور ثلاثي قائم"; Draw-TriPrism $c.G; Draw-Caption $c.G "قاعدتان مثلثتان متوازيتان"; Save-Canvas $c "quiz-triangular-prism.png"
$c = New-Canvas; Draw-Title $c.G "مخروط دائري قائم"; Draw-Cone $c.G $false; Draw-Caption $c.G "قاعدته دائرة ورأسه فوق مركز القاعدة"; Save-Canvas $c "quiz-cone.png"
$c = New-Canvas; Draw-Title $c.G "المخروط: الارتفاع ونصف القطر"; Draw-Cone $c.G $true; Draw-Caption $c.G "الارتفاع ونصف القطر والراسم"; Save-Canvas $c "quiz-cone-labeled.png"

Get-ChildItem $outDir -Filter *.png | Select-Object Name, Length
